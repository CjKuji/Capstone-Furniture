"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

/* ── TYPES ── */

export type RequestStepState = {
  width: string;
  depth: string;
  height: string;
  dimensionUnit: "cm" | "in";
  material: string;
  color: string;
  finish: string;
  customOptions: string;
  description: string;
  imageFiles: File[];
};

export type RequestData = {
  description: string;
  imageFiles:  File[];
};

/* ── SHARED FIELD STYLES ── */

const inputCls = `
  w-full rounded-xl border border-[var(--border)] bg-[var(--surface)]
  px-4 py-3 text-[13px] text-[var(--text)]
  placeholder:text-[var(--text-muted)]/70
  focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/25
  transition-colors
`;

const labelCls = "text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]";
const MAX_REFERENCE_IMAGES = 5;
const MAX_REFERENCE_IMAGE_SIZE = 5 * 1024 * 1024;
const SUPPORTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/* ── HELPER ── */

export function isRequestStepValid(state: RequestStepState): boolean {
  if (
    state.imageFiles.length > MAX_REFERENCE_IMAGES ||
    state.imageFiles.some(
      (file) =>
        !SUPPORTED_IMAGE_TYPES.has(file.type) ||
        file.size > MAX_REFERENCE_IMAGE_SIZE
    )
  ) {
    return false;
  }

  const dimensions = [state.width, state.depth, state.height].map((value) => value.trim());
  const hasAnyDimension = dimensions.some(Boolean);
  if (!hasAnyDimension) return true;

  return dimensions.every((value) => {
    const dimension = Number(value);
    return value !== "" && Number.isFinite(dimension) && dimension > 0;
  });
}

export function buildRequestDescription(state: RequestStepState): string {
  const requestedDimensions = [state.width, state.depth, state.height]
    .map((value) => value.trim())
    .every(Boolean)
    ? `Requested dimensions (W × D × H): ${state.width.trim()} × ${state.depth.trim()} × ${state.height.trim()} ${state.dimensionUnit}`
    : "";
  const details = [
    requestedDimensions,
    state.material.trim() && `Material: ${state.material.trim()}`,
    state.color.trim() && `Color: ${state.color.trim()}`,
    state.finish.trim() && `Finish: ${state.finish.trim()}`,
    state.customOptions.trim() && `Other custom options: ${state.customOptions.trim()}`,
    state.description.trim() && `Additional instructions: ${state.description.trim()}`,
  ].filter(Boolean);

  return details.join("\n");
}

/* ── IMAGE PICKER ── */

type ImagePickerProps = {
  files:    File[];
  onChange: (files: File[]) => void;
};

export function RequestImagePreview({ file, className = "" }: { file: File; className?: string }) {
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const frameId = window.requestAnimationFrame(() => setPreviewUrl(url));
    return () => {
      window.cancelAnimationFrame(frameId);
      URL.revokeObjectURL(url);
    };
  }, [file]);

  if (!previewUrl) return null;

  return (
    <Image
      src={previewUrl}
      alt={file.name}
      width={320}
      height={320}
      unoptimized
      className={className}
    />
  );
}

function ImagePicker({ files, onChange }: ImagePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [lightbox, setLightbox] = useState<{ url: string; name: string } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const canAdd = files.length < MAX_REFERENCE_IMAGES;

  useEffect(() => {
    if (!lightbox) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(null);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      URL.revokeObjectURL(lightbox.url);
    };
  }, [lightbox]);

  function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    const validFiles = picked.filter(
      (file) => SUPPORTED_IMAGE_TYPES.has(file.type) && file.size <= MAX_REFERENCE_IMAGE_SIZE
    );
    const rejectedFiles = picked.filter((file) => !validFiles.includes(file));
    const availableSlots = Math.max(0, MAX_REFERENCE_IMAGES - files.length);
    const merged = [...files, ...validFiles.slice(0, availableSlots)];
    const truncatedCount = Math.max(0, validFiles.length - availableSlots);

    if (rejectedFiles.length > 0 || truncatedCount > 0) {
      const errors = [];
      if (rejectedFiles.length > 0) {
        errors.push(`${rejectedFiles.map((file) => file.name).join(", ")} must be JPG, PNG, or WEBP and no larger than 5 MB each.`);
      }
      if (truncatedCount > 0) {
        errors.push(`You can attach up to ${MAX_REFERENCE_IMAGES} reference images.`);
      }
      setUploadError(errors.join(" "));
    } else {
      setUploadError(null);
    }

    onChange(merged);
    e.target.value = "";
  }

  function handleRemove(idx: number) {
    onChange(files.filter((_, i) => i !== idx));
    setUploadError(null);
  }

  function openLightbox(file: File) {
    setLightbox({ url: URL.createObjectURL(file), name: file.name });
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className={labelCls}>
          Reference Images{" "}
          <span className="text-[var(--text-muted)] normal-case tracking-normal font-medium">
            (optional · max {MAX_REFERENCE_IMAGES})
          </span>
        </label>
        {files.length > 0 && (
          <span className="text-[10px] text-[var(--text-muted)]">
            {files.length}/{MAX_REFERENCE_IMAGES}
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        id={inputId}
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        onChange={handleFiles}
      />
      {uploadError && (
        <p role="alert" className="rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-3 py-2 text-[11px] leading-relaxed text-[var(--danger)]">
          {uploadError}
        </p>
      )}

      {/* Thumbnail grid */}
      {files.length > 0 && (
        <div className="grid grid-cols-5 gap-1.5">
          {files.map((file, idx) => {
            return (
              <div
                key={`${file.name}-${file.size}-${file.lastModified}-${idx}`}
                className="relative aspect-square overflow-hidden rounded-xl border border-[var(--border)]"
              >
                <button
                  type="button"
                  onClick={() => openLightbox(file)}
                  aria-label={`Preview ${file.name}`}
                  className="h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]"
                >
                  <RequestImagePreview file={file} className="h-full w-full object-cover" />
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  aria-label={`Remove ${file.name}`}
                  className="
                    absolute right-1 top-1 flex h-8 w-8 items-center justify-center
                    rounded-full bg-[var(--wood-dark)] border border-white/20
                    text-white text-xs transition-all hover:bg-[var(--danger)]
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]
                  "
                >
                  ×
                </button>
              </div>
            );
          })}

          {/* Add more slot */}
          {canAdd && (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              aria-label="Add reference images"
              className="
                aspect-square rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)]
                flex flex-col items-center justify-center gap-1
                text-[var(--text-muted)]
                hover:border-[var(--accent)] hover:bg-[var(--surface-alt)]
                transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]
              "
            >
              <span aria-hidden="true" className="text-lg">+</span>
            </button>
          )}
        </div>
      )}

      {/* Empty state */}
      {files.length === 0 && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          aria-describedby={`${inputId}-help`}
          className="
            w-full rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)]
            py-6 flex flex-col items-center gap-2
            text-[var(--text-muted)]
            hover:border-[var(--accent)] hover:bg-[var(--surface-alt)]
            transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]
          "
        >
          <span className="text-2xl">✦</span>
          <span className="text-[11px] font-black uppercase tracking-[0.12em]">
            Add reference images
          </span>
          <span className="text-[10px] text-[var(--text-muted)]">
            Upload product inspiration, sketches, or finish references.
          </span>
        </button>
      )}
      <p id={`${inputId}-help`} className="text-[10px] leading-relaxed text-[var(--text-muted)]">
        JPG, PNG, or WEBP · up to 5 MB per image · maximum {MAX_REFERENCE_IMAGES} images.
      </p>

      {/* Lightbox */}
      {lightbox && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[rgba(43,29,20,0.72)] backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Reference image: ${lightbox.name}`}
          onClick={() => setLightbox(null)}
        >
          <Image
            src={lightbox.url}
            alt={lightbox.name}
            width={1600}
            height={1200}
            unoptimized
            className="max-w-full max-h-full rounded-2xl object-contain shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          />
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="Close image preview"
            className="
              absolute top-4 right-4
              flex h-9 w-9 items-center justify-center
              rounded-full bg-[var(--wood-dark)] border border-white/20
              text-white/60 text-sm
              hover:text-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]
            "
          >
            ✕
          </button>
        </div>,
        document.body
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   REQUEST STEP — inline panel, no portal, no backdrop
══════════════════════════════════════════════════════════════ */

type RequestStepProps = {
  state:    RequestStepState;
  onChange: (next: RequestStepState) => void;
};

export function RequestStep({ state, onChange }: RequestStepProps) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
          Customization details
        </h3>
        <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
          Every field is optional. Leave these blank to request the selected catalog item as shown.
        </p>
      </div>

      <fieldset className="space-y-3">
        <legend className={`${labelCls} mb-1`}>
          Requested dimensions <span className="normal-case font-medium">(optional)</span>
        </legend>
        <div className="grid grid-cols-3 gap-2">
          {([
            ["width", "Width"],
            ["depth", "Depth"],
            ["height", "Height"],
          ] as const).map(([field, label]) => (
            <div key={field} className="space-y-1">
              <label className={labelCls} htmlFor={`request-${field}`}>{label}</label>
              <input
                id={`request-${field}`}
                className={inputCls}
                type="number"
                min="0.01"
                step="any"
                inputMode="decimal"
                placeholder="—"
                value={state[field]}
                onChange={(e) => onChange({ ...state, [field]: e.target.value })}
              />
            </div>
          ))}
        </div>
        <div className="space-y-1">
          <label className={labelCls} htmlFor="request-dimension-unit">Unit</label>
          <select
            id="request-dimension-unit"
            className={inputCls}
            value={state.dimensionUnit}
            onChange={(e) =>
              onChange({ ...state, dimensionUnit: e.target.value === "in" ? "in" : "cm" })
            }
          >
            <option value="cm">Centimeters (cm)</option>
            <option value="in">Inches (in)</option>
          </select>
        </div>
        {[state.width, state.depth, state.height].some((value) => value.trim()) &&
          !isRequestStepValid(state) && (
            <p className="text-[10px] text-[var(--warning)] px-1">
              Enter all three dimensions as numbers greater than zero.
            </p>
          )}
      </fieldset>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {([
          ["material", "Preferred material", "e.g. solid narra wood"],
          ["color", "Preferred color", "e.g. natural oak"],
          ["finish", "Preferred finish", "e.g. matte varnish"],
        ] as const).map(([field, label, placeholder]) => (
          <div key={field} className="space-y-1.5">
            <label className={labelCls} htmlFor={`request-${field}`}>
              {label} <span className="normal-case font-medium">(optional)</span>
            </label>
            <input
              id={`request-${field}`}
              className={inputCls}
              value={state[field]}
              placeholder={placeholder}
              onChange={(e) => onChange({ ...state, [field]: e.target.value })}
            />
          </div>
        ))}
      </div>

      <div className="space-y-1.5">
        <label className={labelCls} htmlFor="request-options">
          Other custom options <span className="normal-case font-medium">(optional)</span>
        </label>
        <textarea
          id="request-options"
          className={`${inputCls} min-h-[80px] resize-y`}
          placeholder="Describe any other changes you’d like."
          value={state.customOptions}
          onChange={(e) => onChange({ ...state, customOptions: e.target.value })}
        />
      </div>

      <div className="space-y-1.5">
        <label className={labelCls} htmlFor="request-instructions">
          Additional instructions <span className="normal-case font-medium">(optional)</span>
        </label>
        <textarea
          id="request-instructions"
          className={`${inputCls} min-h-[100px] resize-y`}
          placeholder="Anything else our workshop should know?"
          value={state.description}
          onChange={(e) => onChange({ ...state, description: e.target.value })}
        />
      </div>

      {/* Image picker */}
      <ImagePicker
        files={state.imageFiles}
        onChange={(imageFiles) => onChange({ ...state, imageFiles })}
      />

      {/* Hint */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3">
        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
          ✦ &nbsp;Custom dimensions and options are not included in the catalog estimate and may
          increase or decrease the price. We’ll confirm the full quote for your approval before
          checkout.
        </p>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   STANDALONE MODAL
══════════════════════════════════════════════════════════════ */

type SelectedItem = {
  furniture_id: string;
  variant_id:   string | null;
  quantity:     number;
  label:        string;
  unit_price:   number;
};

type RequestModalProps = {
  open:          boolean;
  onClose:       () => void;
  items?:        SelectedItem[];
  onSave:        (data: RequestData) => void;
  initialValue?: RequestData | null;
};

/* Inner component — remounts on each open via key, so useState lazy init always runs fresh */
function RequestModalInner({
  onClose,
  items = [],
  onSave,
  initialValue,
}: Omit<RequestModalProps, "open">) {
  // items defaults handled at call site in outer wrapper
  const [state, setState] = useState<RequestStepState>({
    width: "",
    depth: "",
    height: "",
    dimensionUnit: "cm",
    material: "",
    color: "",
    finish: "",
    customOptions: "",
    description: initialValue?.description ?? "",
    imageFiles:  initialValue?.imageFiles  ?? [],
  });

  function handleSave() {
    if (!isRequestStepValid(state)) return;
    onSave({
      description: buildRequestDescription(state),
      imageFiles:  state.imageFiles,
    });
    onClose();
  }

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[rgba(43,29,20,0.56)] backdrop-blur-sm" onClick={onClose} />

      <div className="
        relative w-full max-w-lg
        rounded-3xl bg-[var(--surface)]
        border border-[var(--border)]
        shadow-[0_32px_80px_rgba(59,40,27,0.22)]
        overflow-hidden
      ">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[var(--border)] px-5 py-4 bg-[var(--surface)]">
          <div className="space-y-0.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">
              Optional
            </p>
            <h2 className="text-sm font-semibold text-[var(--text)]">Custom Request</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close custom request"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] text-sm transition-colors hover:bg-[var(--surface-alt)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[65vh] overflow-y-auto bg-[var(--bg)] scrollbar-thin scrollbar-thumb-[var(--border)]">
          <RequestStep state={state} onChange={setState} />

          {/* Items preview */}
          {items.length > 0 && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)] overflow-hidden">
              <div className="px-4 py-2.5 bg-[var(--surface-alt)]">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Items in This Order
                </p>
              </div>
              {items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between px-4 py-3">
                  <span className="text-[13px] text-[var(--text)] truncate pr-3">{item.label}</span>
                  <span className="text-[12px] font-semibold text-[var(--primary)] flex-shrink-0">
                    ×{item.quantity}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-[var(--border)] bg-[var(--surface)] px-5 py-4">
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 min-h-11 rounded-xl border border-[var(--border)] bg-[var(--surface)] py-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-alt)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={!isRequestStepValid(state)}
              className="flex-[2] min-h-11 rounded-xl bg-[var(--primary)] py-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--primary-foreground)] shadow-[0_4px_12px_rgba(59,40,27,0.14)] transition-all hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
            >
              Save Request ✦
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* Outer shell — only renders inner when open; fresh key resets state each time */
export default function RequestModal({
  open,
  onClose,
  items = [],
  onSave,
  initialValue = null,
}: RequestModalProps) {
  if (!open) return null;
  return (
    <RequestModalInner
      key="modal"
      onClose={onClose}
      items={items}
      onSave={onSave}
      initialValue={initialValue}
    />
  );
}