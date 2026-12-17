"use client";

import type { OrderItem } from "@/types/order";

/* =========================================================
    TYPES
========================================================= */
type Props = {
  items?: OrderItem[] | null;
  customerTheme?: boolean;
};

/* =========================================================
    COMPONENT
========================================================= */
export default function OrderVariantsSection({ items, customerTheme = false }: Props) {
  const safeItems = Array.isArray(items) ? items : [];

  if (!safeItems.length) {
    return <p className={`text-sm italic ${customerTheme ? "text-[var(--text-muted)]" : "text-white/25"}`}>No variants available.</p>;
  }

  /* ================= STYLE CONSTANTS ================= */
  const rowStyle = customerTheme ? `
    w-full flex items-center gap-4 p-3 rounded-xl text-left
    border border-[var(--border)] bg-[var(--surface-alt)]
  `.trim() : `
    w-full flex items-center gap-4 p-3 rounded-xl text-left 
    border border-white/[0.06] bg-white/[0.03]
  `.trim();

  const thumbBase = `
    w-11 h-11 shrink-0 rounded-lg overflow-hidden flex items-center justify-center
  `.trim();

  return (
    <div className="space-y-4">
      {/* SECTION HEADER */}
      <div className="flex items-center gap-3">
        <div className={`w-1 h-4 rounded-full ${customerTheme ? "bg-[var(--accent)]" : ""}`} style={customerTheme ? undefined : { background: "#D4A97A" }} />
        <div>
          <p className={`text-xs font-semibold uppercase tracking-widest ${customerTheme ? "text-[var(--text)]" : "text-white/40"}`}>
            Finishes &amp; Variants
          </p>
          <p className={`text-[10px] uppercase tracking-wider mt-0.5 ${customerTheme ? "text-[var(--text-muted)]" : "text-white/20"}`}>
            Snapshot configuration details
          </p>
        </div>
      </div>

      {/* ITEMS MAP LOOP */}
      <div className="space-y-4">
        {safeItems.map((item, i) => {
          const v = item.variant_snapshot;

          return (
            <div key={item.id} className="space-y-2">
              {/* ITEM METADATA STRIP */}
              <div className={`flex items-center justify-between border-b pb-1.5 ${customerTheme ? "border-[var(--border)]" : "border-white/[0.04]"}`}>
                <span className={`text-[10px] font-semibold uppercase tracking-widest ${customerTheme ? "text-[var(--text-muted)]" : "text-white/30"}`}>
                  Item {i + 1}
                </span>
                <span className={`text-xs font-medium max-w-[70%] truncate ${customerTheme ? "text-[var(--text)]" : "text-white/50"}`}>
                  {item.furniture_snapshot?.name ?? "Unnamed Base Item"}
                </span>
              </div>

              {/* VARIANT DETAILS OR EMPTY FALLBACK CONTAINER */}
              {!v ? (
                <div
                  className={`rounded-xl px-4 py-3.5 text-xs italic text-left ${customerTheme ? "border border-dashed border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]" : "text-white/25"}`}
                  style={customerTheme ? undefined : {
                    background: "rgba(255,255,255,0.01)",
                    border: "1px dashed rgba(255,255,255,0.06)",
                  }}
                >
                  Standard production: No variants or finish adjustments configured.
                </div>
              ) : (
                <div className={rowStyle}>
                  {/* TEXTURE SPECIMEN PLUG */}
                  <div
                    className={`${thumbBase} ${customerTheme ? "border border-[var(--border)] bg-[var(--surface)]" : ""}`}
                    style={customerTheme ? undefined : {
                      background: "rgba(255,255,255,0.05)",
                      border: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    {v.preview_image_url ? (
                      <img
                        src={v.preview_image_url}
                        alt={v.name ?? ""}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className={`text-[9px] font-semibold tracking-widest ${customerTheme ? "text-[var(--text-muted)]" : "text-white/25"}`}>DEF</span>
                    )}
                  </div>

                  {/* LABELS COLUMN */}
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium truncate ${customerTheme ? "text-[var(--text)]" : "text-white"}`}>
                      {v.name ?? "Custom Specification"}
                    </p>
                    <p className={`text-xs mt-0.5 ${customerTheme ? "text-[var(--text-muted)]" : "text-white/30"}`}>
                      {v.price_adjustment
                        ? `+₱${Number(v.price_adjustment).toLocaleString()}`
                        : "No price adjustment"}
                    </p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}