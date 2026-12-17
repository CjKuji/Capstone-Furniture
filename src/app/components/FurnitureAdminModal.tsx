"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { X, Check, ChevronRight, Box, Monitor, Smartphone, RotateCcw } from "lucide-react";
import Furniture3DViewer from "@/app/components/Furniture3DViewer";

import type {
  FurnitureCategory,
  FurnitureFormPayload,
  FurnitureItemAdmin,
} from "@/types/furniture";

import { useFurnitureForm } from "@/hooks/useFurnitureForm";
import { useFurnitureModalController } from "@/hooks/useFurnitureModalController";

import BasicInfoSection from "@/app/components/sections/admin/BasicInfoSection";
import AssetsSection from "@/app/components/sections/admin/AssetsSection";
import VariantsSection from "@/app/components/sections/admin/VariantsSection";

/* ========================================================= */

type Props = {
  isOpen: boolean;
  mode: "create" | "edit";
  item: FurnitureItemAdmin | null;
  onClose: () => void;
  onSave: (id: string | null, data: FurnitureFormPayload) => Promise<void> | void;
  categories: FurnitureCategory[];
};

/* ========================================================= */

export default function FurnitureModalContainer({
  isOpen,
  mode,
  item,
  onClose,
  onSave,
  categories,
}: Props) {
  const form = useFurnitureForm({ mode, item, isOpen });

  const controller = useFurnitureModalController({
    form,
    item,
    isOpen,
    onClose,
    onSave,
    categories,
  });

  const {
    state,
    variants,
    submitting,
    isAnalyzing,
    modelPreviewUrl,
    activeVariantTexture,
    activeVariantId,
    detectedDimensions,
    dimensionSource,
    setBasicInfoField,
    setActiveVariantId,
    setModelFile,
    addImages,
    removeImage,
    setPrimaryImage,
    addVariant,
    updateVariant,
    removeVariant,
    handleClose,
    handleSubmit,
    handleVariantFile,
    getKey,
  } = controller;

  /* ── VALIDATION ERRORS ── */
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const errors = form.errors;

  const errorMessages = [
    errors.name,
    errors.categoryId,
    errors.assets,
    errors.dimensions,
    errors.basePrice,
    errors.productionDays,
    errors.general,
  ].filter(Boolean) as string[];

  const showErrors = Boolean(errors.general) || (submitAttempted && errorMessages.length > 0);
  const detectedModelSize = detectedDimensions ?? (
    (state.modelFile || item?.model_url) &&
    state.widthCm != null &&
    state.depthCm != null &&
    state.heightCm != null
      ? {
          widthCm: state.widthCm,
          depthCm: state.depthCm,
          heightCm: state.heightCm,
        }
      : null
  );

  /* ── MOBILE 3D VIEWER TOGGLE ── */
  const [show3DViewer, setShow3DViewer] = useState(false);

  /* ── SUBMIT WRAPPER ── */
  const onSubmitClick = useCallback(async () => {
    const ok = await handleSubmit();
    if (!ok) setSubmitAttempted(true);
  }, [handleSubmit]);

  /* ── SSR HYDRATION GATE ── */
  const isBrowser = typeof window !== "undefined";

  /* ── ANIMATION STATES ── */
  const [canRenderCanvas, setCanRenderCanvas] = useState(false);
  const [isAnimateIn, setIsAnimateIn] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const frame1Ref = useRef<number | null>(null);
  const frame2Ref = useRef<number | null>(null);

  const clearPending = useCallback(() => {
    if (timerRef.current !== null) { clearTimeout(timerRef.current); timerRef.current = null; }
    if (frame1Ref.current !== null) { cancelAnimationFrame(frame1Ref.current); frame1Ref.current = null; }
    if (frame2Ref.current !== null) { cancelAnimationFrame(frame2Ref.current); frame2Ref.current = null; }
  }, []);

  useEffect(() => () => { clearPending(); }, [clearPending]);

  // Handle Escape Key Close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) handleClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleClose]);

  useEffect(() => {
    clearPending();

    if (!isOpen) {
      setIsAnimateIn(false);
      setCanRenderCanvas(false);
      setSubmitAttempted(false);
      setShow3DViewer(false);
      return;
    }

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    frame1Ref.current = requestAnimationFrame(() => {
      frame2Ref.current = requestAnimationFrame(() => {
        setIsAnimateIn(true);
        timerRef.current = setTimeout(() => setCanRenderCanvas(true), 250);
      });
    });

    return () => {
      clearPending();
      document.body.style.overflow = originalOverflow;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  /* ── SERVER GUARD ── */
  if (!isBrowser) return null;

  /* ── EDIT MODE WITH NO ITEM ── */
  if (!item && mode === "edit") {
    return createPortal(
      <div
        className={`fixed inset-0 z-[99999] flex items-center justify-center p-4 backdrop-blur-md bg-black/80 transition-all duration-300 ${
          isOpen ? "opacity-100 visible" : "opacity-0 invisible pointer-events-none"
        }`}
      >
        <div className="admin-furniture-modal admin-furniture-modal-shell w-full max-w-md rounded-2xl border p-8 text-center shadow-2xl">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center">
            <X className="w-8 h-8 text-red-600" />
          </div>
          <p className="text-sm font-medium text-[var(--admin-modal-muted)]">Furniture item not found.</p>
          <button
            onClick={handleClose}
            className="mt-4 rounded-lg border border-[var(--admin-modal-border)] bg-[var(--admin-modal-subpanel)] px-4 py-2 text-sm text-[var(--admin-modal-text)] transition hover:bg-[var(--admin-modal-border)]"
          >
            Close
          </button>
        </div>
      </div>,
      document.body
    );
  }

  /* ================= MAIN PORTAL ================= */

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className={`admin-furniture-modal fixed inset-0 z-[99999] flex items-center justify-center overflow-hidden p-0 backdrop-blur-sm transition-all duration-300 ease-out sm:p-4 ${
        isOpen ? "opacity-100 visible" : "opacity-0 invisible pointer-events-none"
      }`}
      style={{ backgroundColor: "rgba(38, 53, 45, 0.58)", willChange: "opacity" }}
      onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
    >
      <div
        className={`
          relative w-full flex flex-col
          rounded-none sm:rounded-2xl
          h-[100dvh] sm:h-[calc(100vh-32px)]
          max-w-full sm:max-w-[96%] xl:max-w-[1320px]
          shadow-[0_24px_64px_rgba(38,53,45,0.24)] overflow-hidden
          admin-furniture-modal-shell border-0 sm:border
          transition-all duration-300 ease-out
          ${isAnimateIn ? "scale-100 translate-y-0" : "scale-[0.985] translate-y-3"}
        `}
        style={{ willChange: "transform, opacity" }}
      >
        {/* ── HEADER ── */}
        <div
          className="flex shrink-0 items-center justify-between border-b border-[var(--admin-modal-border)] bg-[var(--admin-modal-surface)] px-4 py-4 sm:px-6"
        >
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold tracking-tight text-[var(--admin-modal-text)]">
              {mode === "edit" ? "Edit Product" : "Add New Product"}
            </h2>
            <p className="mt-1 truncate text-xs text-[var(--admin-modal-muted)]">
              {mode === "edit"
                ? "Update product details, assets, and variants"
                : "Fill in the details to create a new product entry"}
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="ml-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--admin-modal-border)] text-[var(--admin-modal-muted)] transition-colors duration-150 hover:bg-[var(--admin-modal-subpanel)] hover:text-[var(--admin-modal-text)]"
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* ── MOBILE 3D VIEWER TOGGLE BAR ── */}
        <div className="admin-modal-form shrink-0 px-4 py-2.5 lg:hidden">
          <button
            type="button"
            onClick={() => setShow3DViewer(!show3DViewer)}
            disabled={!modelPreviewUrl}
            aria-disabled={!modelPreviewUrl}
            className="flex min-h-11 w-full items-center justify-between rounded-xl border border-[var(--admin-modal-border)] bg-[var(--admin-modal-subpanel)] px-4 py-2.5 text-sm transition disabled:cursor-not-allowed disabled:opacity-55"
          >
            <div className="flex items-center gap-2.5">
              <Monitor className="h-4 w-4 text-[var(--admin-modal-primary)]" />
              <span className="font-medium text-[var(--admin-modal-text)]">3D Preview</span>
              {modelPreviewUrl && (
                <span className="rounded-md border border-[#35613B]/20 bg-[#E4EFE7] px-2 py-0.5 text-[10px] text-[#35613B]">
                  Active
                </span>
              )}
            </div>
            <ChevronRight 
              className={`h-4 w-4 text-[var(--admin-modal-muted)] transition-transform duration-200 ${show3DViewer ? 'rotate-90' : ''}`} 
            />
          </button>
        </div>

        {/* ── SPLIT BODY ── */}
        <div className="admin-furniture-modal-shell flex min-h-0 flex-1 overflow-hidden">
          <div className="w-full h-full flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">

            {/* ── LEFT: 3D VIEWPORT (Sticky/Pinned on Desktop, Collapsible on Mobile) ── */}
            <div             className={`admin-model-viewport
              shrink-0 flex-col border-b lg:h-full lg:w-[40%] lg:border-b-0 lg:border-r lg:border-[var(--admin-modal-border)]
              ${show3DViewer ? 'flex h-[50vh]' : 'hidden h-0'}
              lg:flex
              transition-all duration-300 ease-in-out
            `}>
              <div
                className="px-5 py-3 bg-white/[0.01] flex items-center justify-between shrink-0"
                style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-1.5 h-3.5 rounded-full shrink-0 bg-[#D4A97A]" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/80">
                    3D Interactive Preview
                  </span>
                </div>
                <span className="text-[9px] font-semibold tracking-wider px-2.5 py-0.5 rounded-md shrink-0 bg-white/5 text-white/60 border border-white/10">
                  WebGL Viewport
                </span>
              </div>

              <div className="flex-1 w-full h-full relative overflow-hidden bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-[#110d0a] via-[#050302] to-[#020101]">
                {modelPreviewUrl ? (
                  <div className="absolute inset-0 w-full h-full">
                    {canRenderCanvas ? (
                      <Furniture3DViewer
                        modelUrl={modelPreviewUrl}
                        selectedVariantTextureUrl={activeVariantTexture}
                        allowDimensionPreview={false}
                        dimensions={{
                          width_cm: Number(state.widthCm) > 0 ? Number(state.widthCm) : null,
                          depth_cm: Number(state.depthCm) > 0 ? Number(state.depthCm) : null,
                          height_cm: Number(state.heightCm) > 0 ? Number(state.heightCm) : null,
                        }}
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="flex flex-col items-center gap-3">
                          <div className="w-6 h-6 border-2 border-[#D4A97A] border-t-transparent rounded-full animate-spin" />
                          <div className="text-[10px] text-[#D4A97A] font-bold uppercase tracking-[0.2em]">
                            Loading 3D Workspace...
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-center p-6">
                    <div
                      className="w-16 h-16 rounded-2xl flex items-center justify-center border border-white/[0.06] shadow-inner"
                      style={{ background: "rgba(212,169,122,0.04)" }}
                    >
                      <span className="text-3xl filter drop-shadow-[0_4px_12px_rgba(212,169,122,0.3)] select-none">
                        📦
                      </span>
                    </div>
                    <div className="max-w-xs space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-white/70">
                        No 3D Model Attached
                      </p>
                      <p className="text-[11px] text-white/30 leading-relaxed">
                        Upload a standard digital format (.glb) in the assets section to unlock full real-time interactive positioning.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ── RIGHT: FORMS (Scrolled Container) ── */}
            <div className="admin-modal-form w-full h-auto overflow-y-auto overflow-x-hidden lg:h-full lg:w-[60%]">
              <div className="space-y-5 p-4 sm:p-6 lg:p-7">
                <div className="admin-modal-guide">
                  <p className="mb-3 text-xs font-medium text-[var(--admin-modal-muted)]">
                    Complete each section to build your product listing.
                  </p>
                  <ol aria-label="Form sections" className="grid grid-cols-3 gap-2">
                    {["Details", "Media", "Variants"].map((section, index) => (
                      <li key={section} className="flex min-w-0 items-center gap-2">
                        <span className="admin-modal-guide-number flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--admin-modal-primary)] text-[11px] font-semibold text-white">
                          0{index + 1}
                        </span>
                        <span className="truncate text-[11px] font-semibold text-[var(--admin-modal-text)]">
                          {section}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
                {/* Step 1: Basic Metadata */}
                <section id="admin-product-details" aria-labelledby="admin-product-details-heading" data-step="01" className="admin-modal-step relative w-full rounded-xl border p-4 sm:p-5">
                  <div className="mb-5 flex items-center gap-3 border-b border-[var(--admin-modal-border)] pb-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--admin-modal-primary)] text-white">
                      <span className="admin-modal-step-number text-sm font-semibold">01</span>
                    </div>
                    <div className="flex-1">
                      <h3 id="admin-product-details-heading" className="mb-1 text-base font-semibold text-[var(--admin-modal-text)]">Product details</h3>
                      <p className="text-xs leading-relaxed text-[var(--admin-modal-muted)]">Name, category, price, production time, and dimensions</p>
                    </div>
                  </div>
                  <BasicInfoSection
                    state={{
                      name:        state.name,
                      description: state.description,
                      categoryId:  state.categoryId,
                      basePrice:   state.basePrice,
                      productionDays: state.productionDays,
                      widthCm:     state.widthCm,
                      depthCm:     state.depthCm,
                      heightCm:    state.heightCm,
                      dimensionSource,
                    }}
                    setField={setBasicInfoField}
                    categories={categories}
                    detectedDimensions={detectedModelSize}
                    isAnalyzing={isAnalyzing}
                    productionDaysError={errors.productionDays}
                    embedded
                  />
                </section>

                {/* Step 2: Digital Asset Engine */}
                <section id="admin-product-media" aria-labelledby="admin-product-media-heading" data-step="02" className="admin-modal-step relative w-full rounded-xl border p-4 sm:p-5">
                  <div className="mb-5 flex items-center gap-3 border-b border-[var(--admin-modal-border)] pb-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--admin-modal-primary)]/20 bg-[#E5EDE7] text-[var(--admin-modal-primary)]">
                      <span className="text-sm font-black">02</span>
                    </div>
                    <div className="flex-1">
                      <h3 id="admin-product-media-heading" className="mb-1 text-base font-semibold text-[var(--admin-modal-text)]">Product media</h3>
                      <p className="text-xs leading-relaxed text-[var(--admin-modal-muted)]">Upload a 3D model and product images</p>
                    </div>
                  </div>
                  <AssetsSection
                    state={{
                      modelFile: state.modelFile,
                      images:    state.images,
                    }}
                    setModelFile={setModelFile}
                    addImages={addImages}
                    removeImage={removeImage}
                    setPrimaryImage={setPrimaryImage}
                    isAnalyzing={isAnalyzing}
                    validationReport={state.validationReport}
                    embedded
                  />
                </section>

                {/* Step 3: Global Variables & Materials */}
                <section id="admin-product-variants" aria-labelledby="admin-product-variants-heading" data-step="03" className="admin-modal-step relative w-full rounded-xl border p-4 sm:p-5">
                  <div className="mb-5 flex items-center gap-3 border-b border-[var(--admin-modal-border)] pb-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--admin-modal-primary)]/20 bg-[#E5EDE7] text-[var(--admin-modal-primary)]">
                      <span className="text-sm font-black">03</span>
                    </div>
                    <div className="flex-1">
                      <h3 id="admin-product-variants-heading" className="mb-1 text-base font-semibold text-[var(--admin-modal-text)]">Product variants</h3>
                      <p className="text-xs leading-relaxed text-[var(--admin-modal-muted)]">Colors, materials, and price adjustments</p>
                    </div>
                  </div>
                  <VariantsSection
                    variants={variants}
                    addVariant={addVariant}
                    updateVariant={updateVariant}
                    removeVariant={removeVariant}
                    setActiveVariantId={setActiveVariantId}
                    activeVariantId={activeVariantId}
                    handleVariantFile={handleVariantFile}
                    getKey={getKey}
                    embedded
                  />
                </section>

              </div>
            </div>
          </div>
        </div>

        {/* ── VALIDATION ERROR BANNER ── */}
        <div
          className={`
            shrink-0 overflow-hidden transition-all duration-300 ease-out
            ${showErrors ? "max-h-48 opacity-100" : "max-h-0 opacity-0 pointer-events-none"}
          `}
          style={{ borderTop: showErrors ? "1px solid #E5BDB5" : undefined }}
          aria-live="polite"
          aria-atomic="true"
        >
          <div                     className="flex items-start gap-3 bg-[#F7E8E4] px-4 py-3.5 sm:px-6">
            <span className="mt-0.5 shrink-0 w-5 h-5 rounded-full bg-[#F0D8D2] border border-[#D99D91] flex items-center justify-center text-[#8E3329] text-[10px] font-bold select-none">
              !
            </span>

            <div className="flex-1 min-w-0">
              <p className="mb-1.5 text-xs font-semibold text-[#8E3329]">
                {errorMessages.length === 1
                  ? "Please resolve the issue below before submitting:"
                  : `Please resolve the ${errorMessages.length} issues below before saving:`}
              </p>
              <ul className="space-y-1">
                {errorMessages.map((msg, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-xs leading-relaxed text-[#73352E]"
                  >
                    <span className="mt-1.5 w-1 h-1 rounded-full bg-[#A63E32] shrink-0" />
                    {msg}
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => setSubmitAttempted(false)}
              className="shrink-0 p-1.5 text-[#A63E32] hover:text-[#73352E] transition-colors"
              aria-label="Dismiss errors"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* ── FOOTER ── */}
        <div className="admin-modal-footer flex shrink-0 flex-col-reverse gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <div className="hidden items-center gap-2 text-xs text-[var(--admin-modal-muted)] sm:flex">
            {mode === "edit" ? (
              <>
                <RotateCcw size={12} />
                <span>Editing existing product</span>
              </>
            ) : (
              <>
                <Check size={12} />
                <span>Creating new product entry</span>
              </>
            )}
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="min-h-11 flex-1 rounded-xl border border-[var(--admin-modal-border)] bg-[var(--admin-modal-surface)] px-5 text-sm font-medium text-[var(--admin-modal-muted)] transition-colors duration-150 hover:bg-[var(--admin-modal-subpanel)] hover:text-[var(--admin-modal-text)] sm:flex-none"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={onSubmitClick}
              disabled={submitting || isAnalyzing}
              className="min-h-11 flex-1 rounded-xl bg-[var(--admin-modal-primary)] px-6 text-sm font-medium text-white shadow-sm transition-colors duration-150 hover:bg-[var(--admin-modal-primary-hover)] disabled:pointer-events-none disabled:opacity-50 sm:flex-none"
            >
              {isAnalyzing
                ? "Running Asset Inspections…"
                : submitting
                ? "Updating Catalog Data…"
                : mode === "edit"
                ? "Save Changes"
                : "Create Product"}
            </button>
          </div>
        </div>

      </div>
    </div>,
    document.body
  );
}