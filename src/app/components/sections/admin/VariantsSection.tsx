"use client";

import type { VariantUI } from "@/types/furniture-ui";

/* ========================================================= */

type VariantKeyed = {
  id?: string;
  clientId: string;
};

type Props = {
  variants: VariantUI[];
  addVariant: () => void;
  updateVariant: <K extends keyof VariantUI>(key: string, field: K, value: VariantUI[K]) => void;
  removeVariant: (key: string) => void;
  setActiveVariantId: (id: string | null) => void;
  activeVariantId: string | null;
  handleVariantFile: (key: string, file: File | null) => void;
  getKey: (v: VariantKeyed) => string;
  embedded?: boolean;
};

/* ========================================================= */

const labelClass = "text-xs font-medium text-white/55";

const inputClass = `
  w-full min-h-11 rounded-xl px-3.5 py-2.5 text-sm leading-5 outline-none transition-colors
  bg-white/[0.04] border border-white/10 text-white placeholder:text-white/20
  focus:border-[#D4A97A]/50 focus:bg-white/[0.06]
`.trim();

const fileInputClass = `
  w-full rounded-xl px-3.5 py-2 text-sm outline-none transition
  bg-white/[0.04] border border-white/10 text-white/50
  file:mr-2 file:rounded-lg file:border-0 file:px-2.5 file:py-1
  file:text-xs file:font-medium file:cursor-pointer file:transition
  file:bg-[#D4A97A]/20 file:text-[#D4A97A] hover:file:bg-[#D4A97A]/30
`.trim();

/* ========================================================= */

export default function VariantsSection({
  variants,
  addVariant,
  updateVariant,
  removeVariant,
  setActiveVariantId,
  activeVariantId,
  handleVariantFile,
  getKey,
  embedded = false,
}: Props) {
  const visibleVariants = variants.filter((v) => !v.isDeleted);

  return (
    <div
      className={embedded ? "space-y-5" : "rounded-2xl p-5 space-y-5"}
      style={embedded ? undefined : {
        background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.07)",
      }}
    >
      <div className="flex items-center justify-between">
        {!embedded && (
          <div className="flex items-center gap-3">
            <div className="w-1 h-5 rounded-full" style={{ background: "#D4A97A" }} />
            <div>
              <h3 className="text-sm font-semibold text-white">Variants</h3>
              <p className="text-xs mt-0.5" style={{ color: "rgba(212,169,122,0.5)" }}>
                Material or texture overrides — applied live in the 3D viewer
              </p>
            </div>
          </div>
        )}
        <button
          onClick={addVariant}
          className="flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors"
          style={{
            background: "rgba(212,169,122,0.12)",
            color: "#D4A97A",
            border: "1px solid rgba(212,169,122,0.2)",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = "rgba(212,169,122,0.2)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = "rgba(212,169,122,0.12)";
          }}
        >
          + Add Variant
        </button>
      </div>

      {/* EMPTY STATE */}
      {visibleVariants.length === 0 && (
        <div
          className="rounded-xl py-8 flex flex-col items-center gap-2 text-center"
          style={{
            background: "rgba(255,255,255,0.02)",
            border: "1px dashed rgba(255,255,255,0.08)",
          }}
        >
          <span className="text-2xl opacity-25">🎨</span>
          <p className="text-xs" style={{ color: "rgba(255,255,255,0.2)" }}>
            No variants yet — add one to apply different textures in the 3D preview
          </p>
        </div>
      )}

      {/* LIST */}
      <div className="space-y-3">
        {visibleVariants.map((v) => {
          const key = getKey(v);

          /* Normalize preview URL across API shapes */
          const preview =
            (v as any).previewUrl ||
            (v as any).textureUrl ||
            (v as any).texture_url ||
            null;

          const isActive = activeVariantId === key;

          return (
            <div
              key={key}
              className="relative flex flex-col gap-4 rounded-xl p-4 transition-colors duration-150 sm:flex-row"
              style={{
                background: isActive
                  ? "rgba(212,169,122,0.07)"
                  : "rgba(255,255,255,0.03)",
                border: isActive
                  ? "1px solid rgba(212,169,122,0.35)"
                  : "1px solid rgba(255,255,255,0.07)",
              }}
            >
              {/* TEXTURE PREVIEW */}
              <div
                className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl"
                style={{ border: "1px solid rgba(255,255,255,0.08)", background: "rgba(0,0,0,0.3)" }}
              >
                {preview ? (
                  <img
                    src={preview}
                    className="w-full h-full object-cover"
                    alt={v.name || "Variant"}
                  />
                ) : (
                  <span className="text-[10px] text-center leading-tight px-1" style={{ color: "rgba(255,255,255,0.2)" }}>
                    No<br />Texture
                  </span>
                )}
                {isActive && (
                  <span
                    className="absolute bottom-1 left-1 right-1 rounded-md px-1 py-0.5 text-center text-[9px] font-semibold"
                    style={{
                      background: "var(--admin-modal-primary)",
                      color: "#FFFFFF",
                    }}
                  >
                    ✓ Applied
                  </span>
                )}
              </div>

              {/* FIELDS */}
              <div className="flex-1 space-y-2 min-w-0">

                <input
                  aria-label="Variant name"
                  value={v.name}
                  onChange={(e) => updateVariant(key, "name", e.target.value)}
                  placeholder="Variant name (e.g. Oak, Walnut)"
                  className={inputClass}
                />

                <input
                  type="number"
                  aria-label="Variant price adjustment"
                  value={v.priceAdjustment ?? ""}
                  onChange={(e) =>
                    updateVariant(
                      key,
                      "priceAdjustment",
                      e.target.value === "" ? null : Number(e.target.value)
                    )
                  }
                  placeholder="Price adjustment (e.g. +500)"
                  className={inputClass}
                />

                <input
                  type="file"
                  aria-label="Variant texture file"
                  onChange={(e) => handleVariantFile(key, e.target.files?.[0] ?? null)}
                  className={fileInputClass}
                />

              </div>

              {/* ACTIONS */}
              <div className="flex w-full shrink-0 flex-row gap-2 sm:w-[86px] sm:flex-col">
                <button
                  type="button"
                  onClick={() => setActiveVariantId(key)}
                  disabled={!preview}
                  aria-disabled={!preview}
                  aria-pressed={isActive}
                  className="min-h-9 w-full rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:border-[var(--admin-modal-border)] disabled:bg-[var(--admin-modal-subpanel)] disabled:text-[var(--admin-modal-muted)] disabled:opacity-55"
                  style={preview ? {
                    background: isActive ? "var(--admin-modal-primary)" : "rgba(212,169,122,0.1)",
                    color: isActive ? "#FFFFFF" : "#D4A97A",
                    border: isActive ? "1px solid var(--admin-modal-primary)" : "1px solid rgba(212,169,122,0.2)",
                  } : undefined}
                >
                  Preview
                </button>

                <button
                  type="button"
                  onClick={() => setActiveVariantId(null)}
                  disabled={!isActive}
                  aria-disabled={!isActive}
                  className="min-h-9 w-full rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:border-[var(--admin-modal-border)] disabled:bg-[var(--admin-modal-subpanel)] disabled:text-[var(--admin-modal-muted)] disabled:opacity-55"
                  style={isActive ? {
                    background: "rgba(255,255,255,0.05)",
                    color: "var(--admin-modal-text)",
                    border: "1px solid var(--admin-modal-border)",
                  } : undefined}
                >
                  Clear
                </button>

                {/* REMOVE */}
                <button
                  onClick={() => removeVariant(key)}
                  aria-label={`Remove variant ${v.name || "without a name"}`}
                  className="min-h-9 w-full rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:brightness-110 focus-visible:ring-2 focus-visible:ring-red-500"
                  style={{
                    background: "#A63E32",
                    border: "1px solid #C44E40",
                  }}
                >
                  Remove
                </button>

              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
}