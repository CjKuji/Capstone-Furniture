"use client";

import { useEffect, useId, useRef } from "react";
import { ImagePlus, Loader2, SendHorizonal } from "lucide-react";

type Props = {
  message: string;
  setMessage: (value: string) => void;
  files: File[];
  setFiles: (files: File[]) => void;
  onSend: () => Promise<void>;
  isSending: boolean;
  customerTheme?: boolean;
  adminTheme?: boolean;
};

export default function ChatInput({
  message,
  setMessage,
  files,
  setFiles,
  onSend,
  isSending,
  customerTheme = false,
  adminTheme = false,
}: Props) {
  const themed = customerTheme || adminTheme;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hintId = useId();

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 128)}px`;
  }, [message]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !isSending) {
      e.preventDefault();
      void onSend();
    }
  };

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length > 0) setFiles([...files, ...selected]);
    e.target.value = "";
  };

  const isDisabled = isSending || (!message.trim() && files.length === 0);

  return (
    <div className={`mx-auto w-full max-w-3xl rounded-2xl border p-2.5 shadow-sm ${themed ? "border-[var(--border)] bg-[var(--surface)]" : "border-[#2A1F14] bg-[#0B0704]"}`}>
      <div className="flex items-end gap-2.5">
        <div className="flex-shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSending}
            aria-label="Attach images"
            title="Attach images"
            className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60 ${themed ? "border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)] hover:bg-[var(--surface-caramel)] hover:text-[var(--primary)]" : "border-[#2A1F14] bg-white/[0.03] text-white/50 hover:bg-white/[0.07] hover:text-[#D4A97A]"}`}
          >
            <ImagePlus size={16} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            hidden
            multiple
            accept="image/*"
            aria-label="Choose images to attach"
            onChange={handleFiles}
          />
        </div>

        <div className="flex-1">
          <textarea
            ref={textareaRef}
            data-chat-composer
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            disabled={isSending}
            aria-label="Write a message"
            aria-describedby={hintId}
            placeholder="Write a message…"
            className={`min-h-11 max-h-36 w-full resize-none overflow-y-auto border-0 bg-transparent px-1 py-2.5 text-sm leading-5 outline-none placeholder:text-[var(--text-muted)]/70 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] disabled:cursor-wait ${themed ? "text-[var(--text)]" : "text-white/80 placeholder:text-white/35"}`}
          />
        </div>

        <button
          type="button"
          onClick={() => void onSend()}
          disabled={isDisabled}
          aria-label={isSending ? "Sending message" : "Send message"}
          title={isSending ? "Sending…" : "Send message"}
          className={`flex h-11 min-w-11 items-center justify-center rounded-xl px-3.5 transition-colors ${
            isDisabled
              ? themed ? "cursor-not-allowed bg-[var(--surface-alt)] text-[var(--text-muted)]" : "cursor-not-allowed bg-white/[0.03] text-white/15"
                : themed ? "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm hover:bg-[var(--primary-hover)]" : "bg-gradient-to-r from-[#C49A6C] via-[#D4A97A] to-[#E8C98A] text-[#0E0A06] shadow-[0_2px_8px_rgba(212,169,122,0.25)] hover:brightness-105 hover:shadow-[0_4px_16px_rgba(212,169,122,0.35)]"
          }`}
        >
          {isSending ? <Loader2 className="animate-spin" size={15} /> : <SendHorizonal size={15} />}
        </button>
      </div>

      <div className="mt-1.5 px-1">
        <p id={hintId} aria-live="polite" className={`text-[11px] ${themed ? "text-[var(--text-muted)]" : "text-white/45"}`}>
          {isSending ? "Sending message…" : "Enter to send · Shift + Enter for new line"}
        </p>
      </div>
    </div>
  );
}