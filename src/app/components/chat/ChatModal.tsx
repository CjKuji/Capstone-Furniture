"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, Loader2, MessageSquare, Store, X } from "lucide-react";
import { useChat } from "@/hooks/useChat";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

import ChatMessages from "./ChatMessages";
import ChatInput from "./ChatInput";
import ChatImagePreview from "./ChatImagePreview";

// Base parameters required by both structural types
type BaseProps = {
  open: boolean;
  onClose: () => void;
  currentUserId?: string;
  senderType?: "customer" | "admin";
  customerName?: string;
};

type ChatEntity = {
  id: string;
  order_reference_code?: string | null;
  inquiry_reference_code?: string | null;
  order_status?: string | null;
  status?: string | null;
};

// Discriminated Union types allowing both legacy code and new code to pass verification
type LegacyOrderProps = BaseProps & {
  order: ChatEntity;
  context?: never;
};

type NewPolymorphicProps = BaseProps & {
  context: {
    type: "order" | "inquiry";
    data: ChatEntity;
  };
  order?: never;
};

type Props = LegacyOrderProps | NewPolymorphicProps;

const formatStatusLabel = (status: unknown): string | null => {
  if (typeof status !== "string" || !status.trim()) return null;
  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

export default function ChatModal({
  open,
  onClose,
  order,
  context,
  currentUserId,
  senderType = "customer",
  customerName,
}: Props) {
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const [newMessagesCount, setNewMessagesCount] = useState(0);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const prevScrollHeightRef = useRef(0);
  const previousFirstMessageIdRef = useRef<string | null>(null);
  const previousLastMessageIdRef = useRef<string | null>(null);

  /* ─────────────────────────────────────────────────────────
      POLYMORPHIC CONTEXT RESOLUTION ENGINE
  ───────────────────────────────────────────────────────── */
  const { isOrder, entityData } = useMemo(() => {
    if (context) {
      return {
        isOrder: context.type === "order",
        entityData: context.data,
      };
    }
    const inferIsOrder = !!(order?.order_reference_code || order?.order_status);
    return {
      isOrder: inferIsOrder,
      entityData: order,
    };
  }, [context, order]);

  const orderId = isOrder ? entityData?.id : null;
  const inquiryId = !isOrder ? entityData?.id : null;

  const {
    messages,
    isLoading,
    isSending: isMessageSending,
    isFetchingOlder,
    hasOlderMessages,
    loadOlderMessages,
    send,
    markAsRead,
    conversationId,
  } = useChat({
    orderId,
    inquiryId,
    readerType: senderType,
  });
  useBodyScrollLock(open && Boolean(entityData?.id));

  /* ── 🌟 BULLETPROOF RE-OPEN READ EFFECTOR ── */
  useEffect(() => {
    // If the window isn't currently displayed or the backend context thread isn't ready, halt
    if (!open || !conversationId) return;

    // 🌟 FIXED: Fire this unconditionally on mount/activation. Avoid checking stale cached fields!
    markAsRead();

  }, [open, conversationId, markAsRead]); 

  /* ── CLEANUP ON CLOSE INTERACTION ── */
  const handleClose = useCallback(() => {
    if (conversationId) {
      markAsRead();
    }
    onClose();
  }, [conversationId, markAsRead, onClose]);
  const handleCloseRef = useRef(handleClose);

  const isBusySending = isSending || isMessageSending;

  useEffect(() => {
    handleCloseRef.current = handleClose;
  }, [handleClose]);

  useEffect(() => {
    if (!open || !entityData?.id) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    dialog?.querySelector<HTMLTextAreaElement>("[data-chat-composer]")?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || !dialog) return;

      const focusableElements = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getClientRects().length > 0);
      if (focusableElements.length === 0) {
        event.preventDefault();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      const activeElement = document.activeElement;

      if (event.shiftKey && (activeElement === firstElement || !dialog.contains(activeElement))) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && (activeElement === lastElement || !dialog.contains(activeElement))) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open, entityData?.id]);

  /* ── AUTO-SCROLL LOGIC ── */
  useEffect(() => {
    if (!open) return;
    if (!isNearBottomRef.current) return;
    const t = setTimeout(
      () => bottomRef.current?.scrollIntoView({ behavior: "smooth" }),
      60
    );
    return () => clearTimeout(t);
  }, [messages, open]);

  useEffect(() => {
    if (!open || isLoading) return;
    bottomRef.current?.scrollIntoView({ behavior: "auto" });
  }, [open, isLoading]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const firstMessageId = messages[0]?.id ?? null;
    const lastMessage = messages[messages.length - 1];
    const previousFirstMessageId = previousFirstMessageIdRef.current;
    const previousLastMessageId = previousLastMessageIdRef.current;

    if (
      previousFirstMessageId &&
      firstMessageId &&
      firstMessageId !== previousFirstMessageId &&
      prevScrollHeightRef.current > 0
    ) {
      container.scrollTop += container.scrollHeight - prevScrollHeightRef.current;
      prevScrollHeightRef.current = 0;
    }

    if (
      previousLastMessageId &&
      lastMessage &&
      lastMessage.id !== previousLastMessageId &&
      lastMessage.sender_type !== senderType &&
      !isNearBottomRef.current
    ) {
      setNewMessagesCount((count) => count + 1);
    }

    previousFirstMessageIdRef.current = firstMessageId;
    previousLastMessageIdRef.current = lastMessage?.id ?? null;
  }, [messages, senderType]);

  const handleScroll = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const isNearBottom = distanceFromBottom < 120;
    isNearBottomRef.current = isNearBottom;
    setShowJumpToLatest(!isNearBottom);
    if (isNearBottom) setNewMessagesCount(0);

    if (container.scrollTop < 80 && hasOlderMessages && !isFetchingOlder) {
      prevScrollHeightRef.current = container.scrollHeight;
      loadOlderMessages();
    }
  }, [hasOlderMessages, isFetchingOlder, loadOlderMessages]);

  const jumpToLatest = useCallback(() => {
    isNearBottomRef.current = true;
    setShowJumpToLatest(false);
    setNewMessagesCount(0);
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !open) return;
    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, [open, handleScroll]);

  const handleSend = async () => {
    const text = message.trim();
    const selectedFiles = [...files];
    if ((!text && selectedFiles.length === 0) || isBusySending) return;

    setIsSending(true);
    setSendError(null);
    setMessage("");
    setFiles([]);
    isNearBottomRef.current = true;
    setShowJumpToLatest(false);
    setNewMessagesCount(0);

    let unsentText = "";
    const unsentFiles: File[] = [];

    try {
      if (text) {
        try {
          await send({ message: text, file: null, senderType });
        } catch {
          unsentText = text;
        }
      }

      for (const file of selectedFiles) {
        try {
          await send({ message: undefined, file, senderType });
        } catch {
          unsentFiles.push(file);
        }
      }

      if (unsentText || unsentFiles.length > 0) {
        setMessage(unsentText);
        setFiles(unsentFiles);
        setSendError("Some content could not be sent. Unsent items are still here so you can retry.");
      }
    } finally {
      setIsSending(false);
    }
  };

  if (!open || !entityData?.id) return null;

  const customerTheme = senderType === "customer";
  const adminTheme = senderType === "admin";
  const resolvedCustomerName =
    customerName?.trim() ||
    messages.find((msg) => msg.sender_type === "customer" && msg.sender?.name)?.sender?.name ||
    "Customer";
  const referenceCode = isOrder
    ? entityData.order_reference_code
    : entityData.inquiry_reference_code;
  const referenceLabel = referenceCode || entityData.id.slice(0, 8).toUpperCase();
  const statusLabel = formatStatusLabel(
    isOrder ? entityData.order_status ?? entityData.status : entityData.status
  );
  const customerInitials =
    resolvedCustomerName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part: string) => part[0])
      .join("")
      .toUpperCase() || "C";
  const chatTitle = customerTheme
    ? "Chat with the workshop"
    : adminTheme
      ? resolvedCustomerName
      : "Support conversation";
  const chatSubtitle = customerTheme
    ? `Messages about your ${isOrder ? "order" : "inquiry"}`
    : adminTheme
      ? `${isOrder ? "Order" : "Inquiry"} conversation`
      : "Messages about your request";

  return createPortal(
    <div className={`fixed inset-0 z-[9999] flex items-center justify-center p-0 backdrop-blur-sm sm:p-4 ${customerTheme ? "bg-[rgba(43,29,20,0.64)]" : adminTheme ? "bg-[rgba(22,31,26,0.64)]" : "bg-black/80"}`}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="chat-modal-title"
        aria-describedby="chat-modal-description"
        className={`${customerTheme ? "customer-chat-modal" : adminTheme ? "admin-chat-modal" : ""} relative flex h-dvh max-h-dvh w-full max-w-4xl flex-col overflow-hidden rounded-none border shadow-[0_24px_64px_rgba(38,35,29,0.2)] sm:h-[88vh] sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl ${customerTheme ? "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]" : adminTheme ? "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-[0_24px_64px_rgba(38,53,45,0.2)]" : "border-[#2A1F14] bg-[#0B0704] text-white shadow-[0_24px_64px_rgba(0,0,0,0.65)]"}`}
      >
        <header className={`chat-modal-header flex shrink-0 items-center justify-between gap-3 border-b px-4 py-4 sm:px-7 sm:py-5 ${customerTheme || adminTheme ? "border-[var(--border)] bg-[var(--surface)]" : "border-[#2A1F14] bg-[#0E0B06]/80"}`}>
          <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center border ${adminTheme ? "rounded-full" : "rounded-2xl"} ${customerTheme || adminTheme ? "border-[var(--border)] bg-[var(--surface-alt)] text-[var(--primary)]" : "border-[#D4A97A]/20 bg-[#D4A97A]/10 text-[#D4A97A]"}`}>
              {customerTheme
                ? <Store className="h-5 w-5" aria-hidden="true" />
                : adminTheme
                  ? <span className="text-xs font-bold" aria-hidden="true">{customerInitials}</span>
                  : <MessageSquare className="h-5 w-5" aria-hidden="true" />}
            </div>
            <div className="min-w-0">
              <h2 id="chat-modal-title" className={`truncate text-base font-semibold tracking-tight sm:text-lg ${customerTheme || adminTheme ? "text-[var(--text)]" : "text-white/90"}`}>
                {chatTitle}
              </h2>
              <p id="chat-modal-description" className={`mt-0.5 truncate text-xs ${customerTheme || adminTheme ? "text-[var(--text-muted)]" : "text-white/45"}`}>
                {chatSubtitle}
              </p>
              <div className="mt-2 flex min-w-0 flex-wrap items-center gap-1.5">
                <span className={`min-w-0 max-w-full truncate rounded-md border px-2 py-0.5 text-[10px] font-medium ${customerTheme || adminTheme ? "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]" : "border-[#2A1F14] text-[#D4A97A]/70"}`}>
                  {customerTheme ? "Your " : ""}{isOrder ? "Order" : "Inquiry"} · {referenceLabel}
                </span>
                {statusLabel && (
                  <span
                    aria-label={`${isOrder ? "Order" : "Inquiry"} status: ${statusLabel}`}
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${customerTheme || adminTheme ? "border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)]" : "border-[#2A1F14] text-[#D4A97A]/70"}`}
                  >
                    {statusLabel}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close conversation"
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${customerTheme || adminTheme ? "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]" : "border-[#2A1F14] bg-white/[0.03] text-white/50 hover:bg-white/[0.07] hover:text-white"}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="relative min-h-0 flex-1">
          <main
            ref={scrollContainerRef}
            aria-label="Conversation messages"
            className={`absolute inset-0 overflow-y-auto px-4 py-5 scrollbar-thin scrollbar-track-transparent sm:px-7 sm:py-6 ${customerTheme || adminTheme ? "bg-[var(--bg)] scrollbar-thumb-[var(--border)]" : "scrollbar-thumb-[#2A1F14]"}`}
          >
            <div className="mx-auto w-full max-w-3xl">
              {isFetchingOlder && <div className="flex justify-center py-3"><Loader2 className={`w-4 h-4 animate-spin ${customerTheme || adminTheme ? "text-[var(--primary)]" : "text-[#D4A97A]/40"}`} aria-label="Loading earlier messages" /></div>}
              {hasOlderMessages && (
                <div className="mb-2 flex justify-center py-2">
                  <button
                    type="button"
                    disabled={isFetchingOlder}
                    onClick={() => {
                      prevScrollHeightRef.current = scrollContainerRef.current?.scrollHeight ?? 0;
                      void loadOlderMessages();
                    }}
                    className={`min-h-10 rounded-full border px-4 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-wait disabled:opacity-60 ${customerTheme || adminTheme ? "border-[var(--border)] text-[var(--primary)] hover:border-[var(--accent)] hover:bg-[var(--surface-alt)]" : "border-[#2A1F14] text-[#D4A97A]/60 hover:border-[#D4A97A]/30 hover:text-[#D4A97A]"}`}
                  >
                    {isFetchingOlder ? "Loading earlier messages…" : "Load earlier messages"}
                  </button>
                </div>
              )}
              <ChatMessages messages={messages} isLoading={isLoading} currentUserId={currentUserId} senderType={senderType} customerName={resolvedCustomerName} customerTheme={customerTheme} adminTheme={adminTheme} />
              <div ref={bottomRef} className="h-px w-full" aria-hidden="true" />
            </div>
          </main>
          {showJumpToLatest && (
            <button
              type="button"
              onClick={jumpToLatest}
              aria-label={newMessagesCount > 0 ? `Jump to latest messages, ${newMessagesCount} new` : "Jump to latest message"}
              className={`absolute bottom-4 left-1/2 z-10 inline-flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium shadow-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${customerTheme || adminTheme ? "border-[var(--border)] bg-[var(--surface)] text-[var(--primary)]" : "border-[#2A1F14] bg-[#0B0704] text-[#D4A97A]"}`}
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              {newMessagesCount > 0 ? `New messages (${newMessagesCount})` : "Jump to latest"}
            </button>
          )}
        </div>

        <footer className={`chat-modal-footer flex shrink-0 flex-col gap-3 border-t px-4 py-3 sm:px-7 sm:py-4 ${customerTheme || adminTheme ? "border-[var(--border)] bg-[var(--surface)]" : "border-[#2A1F14] bg-[#0E0B06]/60"}`}>
          {sendError && (
            <p role="alert" className={`rounded-lg border px-3 py-2 text-xs ${customerTheme || adminTheme ? "border-[var(--danger)]/25 bg-[var(--danger-tint)] text-[var(--danger)]" : "border-red-900/50 bg-red-950/30 text-red-200"}`}>
              {sendError}
            </p>
          )}
          <ChatImagePreview files={files} onRemove={(idx) => setFiles((prev) => prev.filter((_, i) => i !== idx))} customerTheme={customerTheme} adminTheme={adminTheme} />
          <ChatInput
            message={message}
            setMessage={setMessage}
            files={files}
            setFiles={setFiles}
            onSend={handleSend}
            isSending={isBusySending}
            customerTheme={customerTheme}
            adminTheme={adminTheme}
          />
        </footer>
      </div>
    </div>,
    document.body
  );
}
