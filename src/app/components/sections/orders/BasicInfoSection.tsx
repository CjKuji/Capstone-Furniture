"use client";

/* ========================================================= */

type OrderItemSnapshot = {
  id?: string;
  furniture_snapshot?: {
    id?: string;
    name?: string;
    description?: string | null;
    category?: string | null;
    model_url?: string | null;
    base_price?: number | null;
    width_cm?: number | null;
    depth_cm?: number | null;
    height_cm?: number | null;
  } | null;
};

type Props = {
  items?: OrderItemSnapshot[];
  customerTheme?: boolean;
};

/* ========================================================= */

export default function OrderBasicInfoSection({ items = [], customerTheme = false }: Props) {
  if (!items.length) {
    return <p className={`text-sm italic ${customerTheme ? "text-[var(--text-muted)]" : "text-white/25"}`}>No furniture snapshots available.</p>;
  }

  return (
    <div className="space-y-6">
      {items.map((item, index) => {
        const s = item.furniture_snapshot;

        if (!s) {
          return (
            <div
              key={item.id ?? index}
              className={`px-4 py-3 rounded-xl text-xs italic ${customerTheme ? "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]" : "text-white/25"}`}
              style={customerTheme ? undefined : {
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.06)",
              }}
            >
              Missing historical snapshot data for Item {index + 1}
            </div>
          );
        }

        const hasDimensions =
          s.width_cm !== null &&
          s.width_cm !== undefined ||
          s.depth_cm !== null &&
          s.depth_cm !== undefined ||
          s.height_cm !== null &&
          s.height_cm !== undefined;

        return (
          <div key={item.id ?? index} className="space-y-4">
            {/* SUB HEADER */}
            <div className="flex items-center gap-3">
              <div className={`w-1 h-4 rounded-full ${customerTheme ? "bg-[var(--accent)]" : ""}`} style={customerTheme ? undefined : { background: "#D4A97A" }} />
              <div>
                <p className={`text-xs font-semibold uppercase tracking-widest ${customerTheme ? "text-[var(--text)]" : "text-white/40"}`}>
                  {s.name ?? "Unnamed Item"}
                </p>
                <p className={`text-[10px] uppercase tracking-wider mt-0.5 ${customerTheme ? "text-[var(--text-muted)]" : "text-white/20"}`}>
                  Snapshot locked at order time
                </p>
              </div>
            </div>

            {/* DESCRIPTION */}
            {s.description ? (
              <p className={`text-sm leading-relaxed ${customerTheme ? "text-[var(--text)]" : "text-white/60"}`}>
                {s.description}
              </p>
            ) : (
              <p className={`text-sm italic ${customerTheme ? "text-[var(--text-muted)]" : "text-white/25"}`}>No description provided.</p>
            )}

            {/* META DATA INFORMATION GRID */}
            <div className="grid grid-cols-2 gap-3">
              <div
                className={`px-4 py-3 rounded-xl ${customerTheme ? "bg-[var(--surface-alt)] border border-[var(--border)]" : ""}`}
                style={customerTheme ? undefined : {
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.06)",
                }}
              >
                <p className={`text-[10px] uppercase tracking-widest mb-1 ${customerTheme ? "text-[var(--text-muted)]" : "text-white/30"}`}>Category</p>
                <p className={`text-sm font-medium capitalize ${customerTheme ? "text-[var(--text)]" : "text-white"}`}>{s.category ?? "Uncategorized"}</p>
              </div>

              <div
                className={`px-4 py-3 rounded-xl ${customerTheme ? "bg-[var(--surface-alt)] border border-[var(--border)]" : ""}`}
                style={customerTheme ? undefined : {
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.06)",
                }}
              >
                <p className={`text-[10px] uppercase tracking-widest mb-1 ${customerTheme ? "text-[var(--text-muted)]" : "text-white/30"}`}>Base Price</p>
                <p className={`text-sm font-semibold ${customerTheme ? "text-[var(--primary)]" : ""}`} style={customerTheme ? undefined : { color: "#D4A97A" }}>
                  {s.base_price != null ? `₱${Number(s.base_price).toLocaleString()}` : "—"}
                </p>
              </div>

            </div>

            {/* STRUCTURAL EXTRA INFO: DIMENSIONS & 3D AVAILABILITY */}
            <div className="grid grid-cols-2 gap-3">
              {hasDimensions && (
                <div
                  className={`px-4 py-3 rounded-xl col-span-1 ${customerTheme ? "bg-[var(--surface-alt)] border border-[var(--border)]" : ""}`}
                  style={customerTheme ? undefined : {
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.06)",
                  }}
                >
                  <p className={`text-[10px] uppercase tracking-widest mb-2 ${customerTheme ? "text-[var(--text-muted)]" : "text-white/30"}`}>
                    Dimensions (cm)
                  </p>
                  <div className={`flex items-center gap-2.5 text-sm ${customerTheme ? "text-[var(--text)]" : "text-white/70"}`}>
                    <span>
                      <span className={`text-xs mr-1 ${customerTheme ? "text-[var(--text-muted)]" : "text-white/30"}`}>W</span>
                      {s.width_cm ?? "—"}
                    </span>
                    <span className={customerTheme ? "text-[var(--text-muted)]" : "text-white/20"}>×</span>
                    <span>
                      <span className={`text-xs mr-1 ${customerTheme ? "text-[var(--text-muted)]" : "text-white/30"}`}>D</span>
                      {s.depth_cm ?? "—"}
                    </span>
                    <span className={customerTheme ? "text-[var(--text-muted)]" : "text-white/20"}>×</span>
                    <span>
                      <span className={`text-xs mr-1 ${customerTheme ? "text-[var(--text-muted)]" : "text-white/30"}`}>H</span>
                      {s.height_cm ?? "—"}
                    </span>
                  </div>
                </div>
              )}

              <div
                className={`px-4 py-3 rounded-xl ${hasDimensions ? "col-span-1" : "col-span-2"} ${customerTheme ? "bg-[var(--surface-alt)] border border-[var(--border)]" : ""}`}
                style={customerTheme ? undefined : {
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.06)",
                }}
              >
                <p className={`text-[10px] uppercase tracking-widest mb-1 ${customerTheme ? "text-[var(--text-muted)]" : "text-white/30"}`}>3D Assets</p>
                <p className={`text-sm font-medium ${customerTheme ? "text-[var(--text)]" : "text-white"}`}>
                  {s.model_url ? "Production Model Ready" : "None Provided"}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}