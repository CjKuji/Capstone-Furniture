"use client";

import ChatImageMessage from "./ChatMessageImages";
import { formatPHTime } from "@/utils/chatDate";
import type { Message } from "@/types/chat";

type Props = {
  msg: Message;
  isMine: boolean;
  senderName: string;
  senderRole: string;
  showSenderName: boolean;
  isGroupedTop: boolean;
  isGroupedBottom: boolean;
  customerTheme?: boolean;
  adminTheme?: boolean;
};

export default function ChatMessageBubble({
  msg,
  isMine,
  senderName,
  senderRole,
  showSenderName,
  isGroupedTop,
  isGroupedBottom,
  customerTheme = false,
  adminTheme = false,
}: Props) {
  const isSystem = msg.sender_type === "system";
  const isAdmin = msg.sender_type === "admin";
  const themed = customerTheme || adminTheme;

  const imageUrls: string[] = msg.image_urls ?? (msg.image_url ? [msg.image_url] : []);

  if (isSystem) {
    return (
      <div className="my-5 flex justify-center">
        <div className={`rounded-full border px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] ${themed ? "border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)]" : "border-[#2A1F14] bg-[#160F08] font-black text-[#7A5C3A]"}`}>
          {msg.message}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex w-full ${isMine ? "justify-end" : "justify-start"} ${isGroupedTop ? "mt-1" : "mt-4"}`}>
      <div className={`flex min-w-0 max-w-[88%] flex-col sm:max-w-[76%] lg:max-w-[70%] ${isMine ? "items-end" : "items-start"}`}>
        {showSenderName && !isMine && (
          <div className="mb-1 flex items-center gap-2 px-1">
            <span className={`text-xs font-medium ${themed ? "text-[var(--text-muted)]" : "text-white/60"}`}>{senderName}</span>
            <span className={`rounded-full px-2 py-0.5 text-[9px] font-medium ${
              isAdmin
                ? themed
                  ? "border border-[var(--border)] bg-[var(--surface-caramel)] text-[var(--primary)]"
                  : "bg-[#D4A97A]/10 text-[#D4A97A] border border-[#D4A97A]/20"
                : themed
                  ? "border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)]"
                  : "bg-white/[0.05] text-white/35 border border-white/10"
            }`}>
              {senderRole}
            </span>
          </div>
        )}

        <div className={`
          relative min-w-0 max-w-full overflow-hidden border px-4 py-3 shadow-sm
          ${themed
            ? isMine
              ? "bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)]"
              : "bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]"
            : isMine
              ? "bg-[#C49A6C] border-[#C49A6C] text-[#0E0A06]"
              : "bg-[#160F08] border-[#2A1F14] text-white/80"}
          ${isGroupedTop ? (isMine ? "rounded-[20px] rounded-tr-md" : "rounded-[20px] rounded-tl-md") : "rounded-[20px]"}
          ${isGroupedBottom ? (isMine ? "rounded-br-md" : "rounded-bl-md") : ""}
        `}>
          {msg.message && (
            <p className={`whitespace-pre-wrap break-words text-sm leading-6 [overflow-wrap:anywhere] ${themed ? "text-inherit" : isMine ? "text-[#0E0A06]" : "text-white/75"}`}>
              {msg.message}
            </p>
          )}

          {imageUrls.length > 0 && (
            <div className={msg.message ? "mt-3" : ""}>
              <ChatImageMessage imageUrls={imageUrls} />
            </div>
          )}

          {!isGroupedBottom && (
            <div className={`mt-2 flex items-center gap-1 text-[10px] tabular-nums ${themed ? isMine ? "justify-end text-[var(--primary-foreground)]/75" : "justify-start text-[var(--text-muted)]" : isMine ? "justify-end text-[#0E0A06]/60" : "justify-start text-white/45"}`}>
              <span>{formatPHTime(msg.created_at)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}