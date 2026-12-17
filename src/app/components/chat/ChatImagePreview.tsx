"use client";

import { useEffect, useState } from "react";
import { Image as ImageIcon, X } from "lucide-react";

type Props = {
  files: File[] | null;
  onRemove: (index: number) => void;
  customerTheme?: boolean;
  adminTheme?: boolean;
};

export default function ChatImagePreview({ files, onRemove, customerTheme = false, adminTheme = false }: Props) {
  const themed = customerTheme || adminTheme;
  const [previews, setPreviews] = useState<string[]>([]);

  useEffect(() => {
    if (!files || files.length === 0) {
      setPreviews([]);
      return;
    }
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  if (!files || files.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 px-1">
        <div className={`flex h-5 w-5 items-center justify-center rounded-full ${themed ? "bg-[var(--surface-caramel)] text-[var(--primary)]" : "bg-[#D4A97A]/15 text-[#D4A97A]"}`}>
          <ImageIcon size={11} />
        </div>
        <p className={`text-[10px] font-bold uppercase tracking-[0.16em] ${themed ? "text-[var(--text-muted)]" : "font-black text-white/30"}`}>
          Attached Images
        </p>
        <span className={`text-[10px] ${themed ? "text-[var(--text-muted)]" : "text-white/20"}`}>({files.length})</span>
      </div>

      <div className={`flex gap-2 overflow-x-auto pb-1 scrollbar-thin ${themed ? "scrollbar-thumb-[var(--border)]" : "scrollbar-thumb-[#2A1F14]"}`}>
        {files.map((file, index) => (
          <div
            key={`${file.name}-${index}`}
            className={`group relative h-[80px] min-w-[80px] flex-shrink-0 overflow-hidden rounded-xl border transition-all ${themed ? "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]" : "border-[#2A1F14] bg-[#0B0704] hover:border-[#D4A97A]/30"}`}
          >
            {previews[index] && (
              <img
                src={previews[index]}
                alt={`Preview ${index}`}
                className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
              />
            )}
            <div className="absolute inset-0 bg-black/0 transition group-hover:bg-black/15" />
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent px-1.5 py-1">
              <p className={`truncate text-[9px] ${themed ? "text-[var(--primary-foreground)]" : "text-white/70"}`}>{file.name}</p>
            </div>
            <button
              type="button"
              onClick={() => onRemove(index)}
              aria-label={`Remove ${file.name}`}
              title={`Remove ${file.name}`}
              className={`absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full backdrop-blur-sm transition-all ${themed ? "bg-[var(--wood-dark)] text-white hover:bg-[var(--primary)]" : "bg-black/70 text-white/80 hover:bg-black/90 hover:text-white"}`}
            >
              <X size={10} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}