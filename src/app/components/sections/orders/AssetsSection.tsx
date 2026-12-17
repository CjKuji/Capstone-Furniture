"use client";

import { Maximize2 } from "lucide-react";

/* ========================================================= */

type OrderItemSnapshot = {
  id: string;
  furniture_snapshot?: {
    name?: string;
    images?: { url: string; isPrimary?: boolean }[];
  } | null;
};

type Props = {
  items?: OrderItemSnapshot[] | null;
  onImageClick?: (images: { url: string; id?: string }[], startIndex: number) => void;
  customerTheme?: boolean;
};

/* ========================================================= */

export default function OrderAssetsSection({ items, onImageClick, customerTheme = false }: Props) {
  const safeItems = Array.isArray(items) ? items : [];

  return (
    <div className="space-y-4">
      {/* SECTION HEADER */}
      <div className="flex items-center gap-3">
        <div className={`w-1 h-4 rounded-full ${customerTheme ? "bg-[var(--accent)]" : ""}`} style={customerTheme ? undefined : { background: "#D4A97A" }} />
        <div>
          <p className={`text-xs font-semibold uppercase tracking-widest ${customerTheme ? "text-[var(--text)]" : "text-white/40"}`}>
            Order Assets
          </p>
          <p className={`text-[10px] uppercase tracking-wider mt-0.5 ${customerTheme ? "text-[var(--text-muted)]" : "text-white/20"}`}>
            Visual snapshots per item
          </p>
        </div>
      </div>

      {/* EMPTY STATE */}
      {safeItems.length === 0 && (
        <p className={`text-sm italic ${customerTheme ? "text-[var(--text-muted)]" : "text-white/25"}`}>No images available.</p>
      )}

      {/* SNAPSHOT LIST */}
      <div className="space-y-3">
        {safeItems.map((item, i) => {
          const images = (item.furniture_snapshot?.images ?? []).filter(
            (img) => !!img?.url
          );

          if (!images.length) return null;

          return (
            <div key={item.id} className="space-y-2.5">
              {/* ITEM COMPONENT SUB-LABEL */}
              <div className={`flex items-center justify-between border-b pb-1.5 ${customerTheme ? "border-[var(--border)]" : "border-white/[0.04]"}`}>
                <span className={`text-[10px] font-semibold uppercase tracking-widest ${customerTheme ? "text-[var(--text-muted)]" : "text-white/30"}`}>
                  Item {i + 1}
                </span>
                <span className={`text-xs font-medium max-w-[70%] truncate ${customerTheme ? "text-[var(--text)]" : "text-white/50"}`}>
                  {item.furniture_snapshot?.name ?? "Unnamed"}
                </span>
              </div>

              {/* IMAGE GRID */}
              <div className="grid grid-cols-3 gap-2">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={(e) => {
                      e.stopPropagation();
                      onImageClick?.(images.map(i => ({ url: i.url, id: undefined })), idx);
                    }}
                    className={`relative group aspect-square rounded-xl overflow-hidden text-left ${customerTheme ? "border border-[var(--border)] bg-[var(--surface-alt)]" : ""}`}
                    style={{
                      ...(customerTheme
                        ? {}
                        : {
                            background: "rgba(255,255,255,0.03)",
                            border: img.isPrimary
                              ? "1.5px solid rgba(212,169,122,0.4)"
                              : "1px solid rgba(255,255,255,0.06)",
                          }),
                    }}
                  >
                    <img
                      src={img.url}
                      alt=""
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />

                    {/* PRIMARY BADGE */}
                    {img.isPrimary && (
                      <div
                        className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9px] font-semibold ${customerTheme ? "border border-[var(--border)] bg-[var(--surface)] text-[var(--primary)]" : ""}`}
                        style={customerTheme ? undefined : {
                          background: "rgba(212,169,122,0.2)",
                          border: "1px solid rgba(212,169,122,0.35)",
                          color: "#D4A97A",
                        }}
                      >
                        Main
                      </div>
                    )}

                    {/* HOVER OVERLAY */}
                    <div
                      className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                      style={{ background: "rgba(212,169,122,0.06)" }}
                    />
                    
                    {/* CLICK INDICATOR */}
                    {onImageClick && (
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <div className={`backdrop-blur-sm px-2 py-1 rounded-lg border ${customerTheme ? "bg-[var(--wood-dark)] border-[var(--border)]" : "bg-black/60 border-white/10"}`}>
                          <Maximize2 className="w-4 h-4 text-white" />
                        </div>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}