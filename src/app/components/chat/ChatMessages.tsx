"use client";

import { useMemo } from "react";
import { getDateLabel } from "@/utils/chatDate";

import ChatMessageBubble from "./ChatMessageBubble";
import type { Message } from "@/types/chat";

type Props = {
  messages: Message[];
  isLoading: boolean;
  currentUserId?: string;
  senderType?: "customer" | "admin";
  customerName?: string;
  customerTheme?: boolean;
  adminTheme?: boolean;
};

export default function ChatMessages({
  messages,
  isLoading,
  currentUserId,
  senderType = "customer",
  customerName,
  customerTheme = false,
  adminTheme = false,
}: Props) {
  const themed = customerTheme || adminTheme;
  const rendered = useMemo(() => {
    if (!messages?.length) return [];

    return messages.map((msg, index, arr) => {
      const prev = arr[index - 1];
      const next = arr[index + 1];

      // FIXED: Fallback to match message sender type if exact ID checking falls short due to mock string assignments
      const isMine = 
        (currentUserId && msg.sender_id === currentUserId) || 
        msg.sender_type === senderType;

      const currentDate = getDateLabel(msg.created_at);
      const prevDate = prev ? getDateLabel(prev.created_at) : null;

      const showDateSeparator = currentDate !== prevDate;

      const prevSameSender =
        prev &&
        prev.sender_id === msg.sender_id &&
        getDateLabel(prev.created_at) === currentDate;

      const nextSameSender =
        next &&
        next.sender_id === msg.sender_id &&
        getDateLabel(next.created_at) === currentDate;

      const senderName = isMine
        ? "You"
        : msg.sender_type === "admin"
          ? customerTheme ? "Workshop" : "Admin"
          : msg.sender_type === "customer"
            ? adminTheme ? msg.sender?.name || customerName || "Customer" : "Customer"
            : "System";
      const senderRole =
        customerTheme && msg.sender_type === "admin" ? "Workshop" : msg.sender_type;

      return {
        msg,
        isMine,
        senderName,
        senderRole,
        showDateSeparator,
        dateLabel: currentDate,
        showSenderName: !prevSameSender,
        isGroupedTop: !!prevSameSender,
        isGroupedBottom: !!nextSameSender,
      };
    });
  }, [messages, currentUserId, senderType, customerName, customerTheme, adminTheme]);

  /* ── LOADING ── */
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex flex-col items-center gap-3">
          <div className={`h-5 w-5 rounded-full border-2 animate-spin ${themed ? "border-[var(--border)] border-t-[var(--primary)]" : "border-[#D4A97A]/30 border-t-[#D4A97A]"}`} />
          <p className={`text-xs font-medium animate-pulse ${themed ? "text-[var(--text-muted)]" : "text-white/45"}`}>
            Loading conversation...
          </p>
        </div>
      </div>
    );
  }

  /* ── EMPTY ── */
  if (!messages.length) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="text-center space-y-2">
          <div className={`mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border ${themed ? "border-[var(--border)] bg-[var(--surface-alt)]" : "border-[#2A1F14] bg-[#160F08]"}`}>
            <span className={`text-lg ${themed ? "text-[var(--primary)]" : "text-[#7A5C3A]"}`}>✦</span>
          </div>
          <p className={`text-sm font-semibold ${themed ? "text-[var(--text)]" : "text-white/60"}`}>
            No messages yet
          </p>
          <p className={`text-xs ${themed ? "text-[var(--text-muted)]" : "text-white/40"}`}>
            Send a message to get started
          </p>
        </div>
      </div>
    );
  }

  /* ── LIST ── */
  return (
    <div className="flex flex-col gap-1">
      {rendered.map((item) => (
        <div key={item.msg.id}>
          {/* DATE CHIP */}
          {item.showDateSeparator && (
            <div className="flex items-center gap-3 py-4">
              <div className={`h-px flex-1 ${themed ? "bg-[var(--border)]" : "bg-[#2A1F14]"}`} />
              <div className={`rounded-full border px-3 py-1 text-[11px] font-medium ${themed ? "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]" : "border-[#2A1F14] bg-[#0B0704] text-[#A28769]"}`}>
                {item.dateLabel}
              </div>
              <div className={`h-px flex-1 ${themed ? "bg-[var(--border)]" : "bg-[#2A1F14]"}`} />
            </div>
          )}

          {/* BUBBLE */}
          <ChatMessageBubble
            msg={item.msg}
            isMine={item.isMine}
            senderName={item.senderName}
            senderRole={item.senderRole}
            showSenderName={item.showSenderName}
            isGroupedTop={item.isGroupedTop}
            isGroupedBottom={item.isGroupedBottom}
            customerTheme={customerTheme}
            adminTheme={adminTheme}
          />
        </div>
      ))}
    </div>
  );
}