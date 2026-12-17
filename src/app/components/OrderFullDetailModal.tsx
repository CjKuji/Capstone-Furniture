"use client";

import { useMemo, memo, useState, useCallback, Suspense, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import type { Order, OrderItem } from "@/types/order";
import type { Conversation } from "@/hooks/useConversationList";
import { Box, ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";

import BasicInfoSection from "@/app/components/sections/orders/BasicInfoSection";
import AssetsSection from "@/app/components/sections/orders/AssetsSection";
import VariantsSection from "@/app/components/sections/orders/VariantsSection";
import Furniture3DViewer from "@/app/components/Furniture3DViewer";
import ImageLightbox from "@/app/components/ImageLightbox";

/* =========================================================
    ITEM COMPONENT
========================================================= */
const OrderItemViewer = memo(
  function OrderItemViewer({
    item,
    index,
    onImageClick,
    customerTheme,
    adminTheme,
  }: {
    item: OrderItem;
    index: number;
    onImageClick: (images: { url: string; id?: string }[], itemName: string) => void;
    customerTheme: boolean;
    adminTheme: boolean;
  }) {
    const snapshot = item.furniture_snapshot;
    const variant = item.variant_snapshot;
    const modelUrl = item.model_snapshot_url;
    const [show3D, setShow3D] = useState(false);

    // Memoize dimensions to prevent infinite re-renders with Suspense
    const dimensions = useMemo(
      () => ({
        width_cm: snapshot?.width_cm,
        depth_cm: snapshot?.depth_cm,
        height_cm: snapshot?.height_cm,
      }),
      [snapshot?.width_cm, snapshot?.depth_cm, snapshot?.height_cm]
    );

    const itemImages = useMemo(() => {
      if (!snapshot?.images || !Array.isArray(snapshot.images)) return [];
      const images: { url: string; id?: string }[] = [];
      for (const img of snapshot.images) {
        if (typeof img === 'string') {
          if (img) images.push({ url: img, id: undefined });
        } else if (typeof img === 'object' && img !== null) {
          const imgObj = img as Record<string, unknown>;
          const url = typeof imgObj.image_url === 'string' ? imgObj.image_url : typeof imgObj.url === 'string' ? imgObj.url : '';
          if (url) {
            images.push({
              url,
              id: typeof imgObj.id === 'string' ? imgObj.id : undefined,
            });
          }
        }
      }
      return images;
    }, [snapshot]);

    if (!snapshot) {
      return (
        <div
          key={item.id}
          className={`rounded-xl p-8 text-xs text-center border border-dashed ${customerTheme ? "border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)]" : "border-white/[0.06] bg-white/[0.01] text-white/25"}`}
        >
          Missing historical snapshot layout available for Item {index + 1}
        </div>
      );
    }

    return (
      <div
        key={item.id}
        className={`rounded-2xl overflow-hidden border shadow-inner ${customerTheme ? "bg-[var(--surface)] border-[var(--border)]" : "bg-[#0D0907]/60 border-white/[0.04]"}`}
      >
        <div
          className={`flex items-center justify-between gap-2 px-3 sm:px-4 py-3 ${customerTheme ? "bg-[var(--surface-alt)] border-b border-[var(--border)]" : "bg-white/[0.02]"}`}
          style={customerTheme ? undefined : { borderBottom: "1px solid rgba(255,255,255,0.04)" }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-1 h-4 rounded-full shrink-0 ${customerTheme ? "bg-[var(--accent)]" : ""}`} style={customerTheme ? undefined : { background: "#D4A97A" }} />
            <h3 className={`text-xs sm:text-sm font-semibold truncate tracking-wide ${customerTheme ? "text-[var(--text)]" : "text-white"}`}>
              {snapshot.name ?? "Unnamed Design"}
              <span className={`font-normal mx-2 text-xs ${customerTheme ? "text-[var(--text-muted)]" : "text-white/20"}`}>×</span>
              <span className={`text-sm font-bold ${customerTheme ? "text-[var(--primary)]" : "text-[#D4A97A]"}`}>{item.quantity}</span>
            </h3>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {customerTheme && modelUrl && (
              <button
                type="button"
                onClick={() => setShow3D((current) => !current)}
                aria-expanded={show3D}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[10px] font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--surface-caramel)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] lg:hidden"
              >
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                {show3D ? "Hide 3D" : "View 3D"}
              </button>
            )}
            <span className={`text-[9px] font-bold uppercase tracking-[0.2em] px-3 py-1 rounded-full border ${customerTheme ? "bg-[var(--surface)] text-[var(--primary)] border-[var(--border)]" : "bg-[#D4A97A]/5 text-[#D4A97A] border-[#D4A97A]/20"}`}>
              Item {index + 1}
            </span>
          </div>
        </div>

        <div className={`grid grid-cols-1 ${customerTheme ? "lg:grid-cols-12 gap-3 p-3 sm:gap-4 sm:p-4" : "lg:grid-cols-12 gap-6 p-5 sm:p-6"} items-start`}>
          <div className={`${customerTheme ? modelUrl ? `${show3D ? "block" : "hidden"} lg:col-span-5 lg:block` : "hidden" : "lg:col-span-5"} w-full min-w-0`}>
            {modelUrl ? (
              <div className={`${adminTheme ? "admin-order-model-viewport" : ""} relative w-full overflow-hidden rounded-xl shadow-sm ${adminTheme ? "h-60 border border-[#D8CCBB] bg-[#050302] sm:h-72 lg:h-72" : customerTheme ? "h-60 border border-[var(--border)] bg-[var(--surface-alt)] sm:h-72 lg:h-72" : "aspect-square border border-white/[0.04] bg-[#050302] shadow-2xl sm:aspect-video lg:aspect-square"}`}>
                <Suspense fallback={
                  <div className={`flex h-full w-full items-center justify-center ${customerTheme ? "bg-[var(--surface-alt)]" : "min-h-[200px] bg-[#050302]"}`}>
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-5 h-5 border-2 border-[#D4A97A] border-t-transparent rounded-full animate-spin" />
                      <span className={`text-[10px] font-medium uppercase tracking-widest ${customerTheme ? "text-[var(--text-muted)]" : "text-white/40"}`}>Loading 3D Model</span>
                    </div>
                  </div>
                }>
                  <Furniture3DViewer
                    key={modelUrl}
                    modelUrl={modelUrl}
                    selectedVariantTextureUrl={variant?.texture_url}
                    dimensions={dimensions}
                  />
                </Suspense>
              </div>
            ) : itemImages.length > 0 ? (
              <button
                type="button"
                aria-label={`View images for ${snapshot.name ?? `Item ${index + 1}`}`}
                className={`group relative block w-full overflow-hidden rounded-xl p-0 text-left aspect-square sm:aspect-video lg:aspect-square cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${customerTheme ? "border border-[var(--border)] bg-[var(--surface-alt)] shadow-sm" : "border border-white/[0.04] bg-[#050302] shadow-2xl"}`}
                onClick={() => onImageClick(itemImages, snapshot.name ?? `Item ${index + 1}`)}
              >
                <img
                  src={itemImages[0].url}
                  alt={snapshot.name ?? "Item image"}
                  className="w-full h-full object-contain p-4 transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <div className={`absolute bottom-3 right-3 backdrop-blur-sm px-2.5 py-1 rounded-lg text-[10px] flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity ${customerTheme ? "bg-[var(--wood-dark)] border border-[var(--border)] text-[var(--on-wood)]" : "bg-black/60 border border-white/10 text-white/70"}`}>
                  <Maximize2 className="w-3 h-3" />
                  {itemImages.length > 1 ? `${itemImages.length} images` : 'View full size'}
                </div>
              </button>
            ) : (
              <div className={`rounded-xl flex items-center justify-center aspect-square sm:aspect-video lg:aspect-square w-full border ${customerTheme ? "bg-[var(--surface-alt)] border-[var(--border)]" : "bg-[#050302] border-white/[0.04]"}`}>
                <p className={`text-[10px] font-bold uppercase tracking-[0.2em] ${customerTheme ? "text-[var(--text-muted)]" : "text-white/20"}`}>
                  No 3D Space Available
                </p>
              </div>
            )}
          </div>

          <div className={`${customerTheme ? modelUrl ? "lg:col-span-7" : "lg:col-span-12" : "lg:col-span-7"} flex flex-col ${customerTheme || adminTheme ? "gap-3" : "gap-6"} w-full min-w-0`}>
            <div className={`w-full rounded-xl ${customerTheme ? "p-3 sm:p-4 bg-[var(--surface-alt)] border border-[var(--border)]" : "bg-white/[0.01] p-4 border border-white/[0.02]"}`}>
              <BasicInfoSection items={[item]} customerTheme={customerTheme} />
            </div>

            <div className={`grid grid-cols-1 md:grid-cols-2 ${customerTheme ? "gap-3" : "gap-5"} w-full`}>
              <div className={`w-full flex flex-col rounded-xl ${customerTheme ? "p-3 sm:p-4 bg-[var(--surface)] border border-[var(--border)]" : "bg-white/[0.01] p-4 border border-white/[0.02]"}`}>
                <AssetsSection 
                  items={[item]} 
                  onImageClick={(imgs, idx) => onImageClick(imgs, snapshot.name ?? `Item ${index + 1}`)}
                  customerTheme={customerTheme}
                />
              </div>
              <div className={`w-full flex flex-col rounded-xl ${customerTheme ? "p-3 sm:p-4 bg-[var(--surface)] border border-[var(--border)]" : "bg-white/[0.01] p-4 border border-white/[0.02]"}`}>
                <VariantsSection items={[item]} customerTheme={customerTheme} />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  },
  // Custom comparison: only skip re-render if item.id and index are the same
  // This prevents unnecessary re-mounts when parent updates from realtime subscriptions
  (prevProps, nextProps) => {
    return (
      prevProps.item.id === nextProps.item.id &&
      prevProps.index === nextProps.index &&
      prevProps.customerTheme === nextProps.customerTheme &&
      prevProps.adminTheme === nextProps.adminTheme
    );
  }
);

/* =========================================================
    TYPES
========================================================= */
type Props = {
  order: Order;
  open: boolean;
  onClose: () => void;
  onViewFull?: () => void;
  conversation?: Conversation;
  customerTheme?: boolean;
  adminTheme?: boolean;
};

type SnapshotLike = {
  id?: string;
  name?: string;
  description?: string;
  category?: string;
  base_price?: number | null;
  model_url?: string | null;
  model_snapshot_url?: string | null;
  width_cm?: number | null;
  depth_cm?: number | null;
  height_cm?: number | null;
  dimensions?: {
    width_cm?: number | null;
    depth_cm?: number | null;
    height_cm?: number | null;
  } | null;
  images?: unknown;
};

/* =========================================================
    COMPONENT
========================================================= */
const OrderFullDetailModalInner = ({
  order,
  open,
  onClose,
  onViewFull,
  customerTheme = false,
  adminTheme = false,
}: Props) => {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxImages, setLightboxImages] = useState<{ url: string; id?: string }[]>([]);
  const [lightboxTitle, setLightboxTitle] = useState("");
  const [itemPage, setItemPage] = useState(0);
  const dialogTitleId = useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const lightboxOpenRef = useRef(lightboxOpen);

  onCloseRef.current = onClose;
  lightboxOpenRef.current = lightboxOpen;

  useEffect(() => {
    setItemPage(0);
  }, [order.id, open]);

  useEffect(() => {
    if (!open || !order?.id) return;

    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !lightboxOpenRef.current) {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || lightboxOpenRef.current || !dialogRef.current) return;

      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )).filter((element) => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (!first || !last) {
        event.preventDefault();
      } else if (event.shiftKey && (document.activeElement === first || !dialogRef.current.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [open, order?.id]);

  const handleImageClick = useCallback((images: { url: string; id?: string }[], itemName: string) => {
    setLightboxImages(images);
    setLightboxTitle(itemName);
    setLightboxOpen(true);
  }, []);

  /* ── MEMOIZED DATA NORMALIZATION ── */
  const items: OrderItem[] = useMemo(() => {
    const orderItems = order?.order_items;
    if (!orderItems) return [];

    return orderItems.map((item) => {
      const snapshot = item.furniture_snapshot;
      const snapshotData = snapshot as SnapshotLike | undefined;
      const rawDimensions = snapshotData?.dimensions;

      // Ensure historical row URLs and snapshot nested strings are perfectly cleaned 
      const rawUrl = item.model_snapshot_url || snapshotData?.model_url || snapshotData?.model_snapshot_url;
      const sanitizedModelUrl = typeof rawUrl === "string" ? rawUrl.trim() : undefined;

      return {
        ...item,
        model_snapshot_url: sanitizedModelUrl,
        furniture_snapshot: snapshot
          ? {
              id: snapshotData?.id ?? item.furniture_id,
              name: snapshotData?.name ?? undefined,
              description: snapshotData?.description ?? undefined,
              category: snapshotData?.category ?? undefined,
              base_price: snapshotData?.base_price ?? undefined,
              model_url: sanitizedModelUrl,
              width_cm: rawDimensions?.width_cm ?? snapshotData?.width_cm ?? undefined,
              depth_cm: rawDimensions?.depth_cm ?? snapshotData?.depth_cm ?? undefined,
              height_cm: rawDimensions?.height_cm ?? snapshotData?.height_cm ?? undefined,
              images: snapshotData?.images ?? undefined,
            }
          : undefined,
        variant_snapshot: item.variant_snapshot
          ? {
              id: item.variant_snapshot.id,
              name: item.variant_snapshot.name ?? undefined,
              texture_url: item.variant_snapshot.texture_url?.trim() ?? undefined,
              preview_image_url: item.variant_snapshot.preview_image_url?.trim() ?? undefined,
              price_adjustment: item.variant_snapshot.price_adjustment ?? undefined,
            }
          : undefined,
      } as OrderItem;
    });
  }, [order?.order_items]);

  const totalItems = useMemo(
    () => items.reduce((sum, i) => sum + (i.quantity ?? 0), 0),
    [items]
  );

  const totalPrice = useMemo(
    () => items.reduce((sum, i) => sum + (i.total_price ?? 0), 0),
    [items]
  );
  const itemPageCount = items.length;
  const safeItemPage = Math.min(itemPage, Math.max(0, itemPageCount - 1));
  const themedLayout = customerTheme || adminTheme;

  const goToItemPage = (nextPage: number) => {
    setItemPage(nextPage);
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  };

  if (!order?.id) return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-[99999] flex items-center justify-center overflow-hidden p-0 backdrop-blur-md sm:p-6 ${customerTheme ? "bg-[rgba(43,29,20,0.56)]" : adminTheme ? "bg-[rgba(22,31,26,0.72)]" : "bg-black/75"}`}
      style={{
        zIndex: 99999,
        opacity: open ? 1 : 0,
        pointerEvents: open ? "auto" : "none",
        transition: "opacity 0.2s ease-in-out",
      }}
      aria-hidden={!open}
      onClick={onClose}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal={open}
        aria-labelledby={dialogTitleId}
        tabIndex={-1}
        className={`relative flex h-[100dvh] max-h-[100dvh] w-full min-h-0 flex-col overflow-hidden rounded-none border-0 sm:rounded-2xl sm:border ${customerTheme ? "customer-theme customer-order-detail bg-[var(--surface)] shadow-[0_24px_60px_rgba(59,40,27,0.22)] sm:h-[min(94dvh,960px)] sm:max-h-[calc(100dvh-2rem)] sm:max-w-[54rem]" : adminTheme ? "admin-order-detail bg-[var(--surface)] shadow-[0_24px_60px_rgba(38,53,45,0.22)] sm:h-[min(94dvh,960px)] sm:max-h-[calc(100dvh-2rem)] sm:max-w-[54rem]" : "border-white/[0.06] bg-[#0A0705] shadow-[0_24px_60px_rgba(0,0,0,0.8)] sm:h-[min(76vh,680px)] sm:max-h-[calc(100dvh-2rem)] sm:max-w-[95%] md:max-w-[92%] lg:max-w-[90%] xl:max-w-[85%] 2xl:max-w-[1600px]"}`}
        style={{
          minHeight: 0,
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#D4A97A]/50 to-transparent flex-shrink-0" />

        {/* HEADER */}
        <div
          className={`flex shrink-0 items-center justify-between gap-2 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:gap-3 sm:px-5 sm:py-3 ${themedLayout ? "border-b border-[var(--border)] bg-[var(--surface)]" : "bg-[#0E0A07]"}`}
          style={themedLayout ? undefined : { borderBottom: "1px solid rgba(255,255,255,0.04)" }}
        >
          <div className="min-w-0">
            <p className={`text-[9px] font-bold uppercase tracking-[0.25em] mb-0.5 ${themedLayout ? "text-[var(--primary)]" : "text-[#D4A97A]/70"}`}>
              Detailed Breakdown
            </p>
            <div className="flex items-baseline gap-2.5">
              <h2 id={dialogTitleId} className={`text-base sm:text-lg font-bold tracking-tight truncate ${themedLayout ? "text-[var(--text)]" : "text-white"}`}>
                Order #{order.order_reference_code ?? "Pending"}
              </h2>
              <span className={`text-xs hidden sm:inline ${themedLayout ? "text-[var(--border)]" : "text-white/30"}`}>·</span>
              <p className={`text-xs font-medium hidden sm:inline ${themedLayout ? "text-[var(--text-muted)]" : "text-white/40"}`}>
                {totalItems} item{totalItems !== 1 ? "s" : ""} configured
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            {order.created_at && (
              <p className={`text-[11px] font-medium text-right mr-1 hidden md:block ${themedLayout ? "text-[var(--text-muted)]" : "text-white/30"}`}>
                Placed {new Date(order.created_at).toLocaleDateString(undefined, { dateStyle: "medium" })}
              </p>
            )}
            {onViewFull && (
              <button
                onClick={onViewFull}
                className={`min-h-11 rounded-lg px-2 text-[10px] font-semibold uppercase tracking-wider transition-all duration-200 flex items-center active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:px-3.5 ${themedLayout ? "border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--primary)] hover:bg-[var(--surface-caramel)]" : "bg-[#D4A97A]/10 text-[#D4A97A] border border-[#D4A97A]/20 hover:bg-[#D4A97A]/15"}`}
              >
                Full View
              </button>
            )}
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close order details"
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition-all duration-200 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${themedLayout ? "border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-alt)]" : "text-white/40 hover:text-white hover:bg-white/5 border-transparent hover:border-white/[0.06]"}`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* SCROLLABLE BODY */}
        <div ref={bodyRef} className={`min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] focus:outline-none custom-scrollbar sm:space-y-4 sm:p-4 ${themedLayout ? "bg-[var(--bg)]" : "bg-gradient-to-b from-[#0A0705] to-[#070504]"}`}>
          {themedLayout && itemPageCount > 0 && (
            <nav aria-label="Order furniture pages" className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 sm:px-3">
              <button
                type="button"
                onClick={() => goToItemPage(Math.max(0, safeItemPage - 1))}
                disabled={safeItemPage === 0}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--surface-alt)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Previous</span>
              </button>
              <p aria-live="polite" className="text-center text-xs font-semibold text-[var(--text)]">
                Furniture {safeItemPage + 1} <span className="font-normal text-[var(--text-muted)]">of {itemPageCount}</span>
              </p>
              <button
                type="button"
                onClick={() => goToItemPage(Math.min(itemPageCount - 1, safeItemPage + 1))}
                disabled={safeItemPage >= itemPageCount - 1}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--surface-alt)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          )}

          {themedLayout && items.length > 0
            ? <OrderItemViewer key={items[safeItemPage].id} item={items[safeItemPage]} index={safeItemPage} onImageClick={handleImageClick} customerTheme={themedLayout} adminTheme={adminTheme} />
            : items.map((item, index) => (
              <OrderItemViewer
                key={item.id}
                item={item}
                index={index}
                onImageClick={handleImageClick}
                customerTheme={false}
                adminTheme={false}
              />
            ))}

          {/* FULFILLMENT SUMMARY */}
          <div className={`rounded-2xl p-3 sm:p-4 space-y-2 sm:space-y-3 border ${themedLayout ? "bg-[var(--surface)] border-[var(--border)] shadow-[0_4px_18px_rgba(59,40,27,0.06)]" : "bg-[#0E0A07]/40 border-white/[0.04]"}`}>
            <div className="flex items-center gap-2.5">
              <div className={`w-1 h-3.5 rounded-full ${themedLayout ? "bg-[var(--accent)]" : "bg-[#D4A97A]"}`} />
              <h3 className={`text-[10px] font-bold uppercase tracking-[0.2em] ${themedLayout ? "text-[var(--text)]" : "text-white/40"}`}>Fulfillment Summary</h3>
            </div>

            <div className={`grid grid-cols-1 sm:grid-cols-2 gap-x-6 ${themedLayout ? "gap-y-1" : "gap-y-2"}`}>
              <div className={`flex justify-between items-start gap-3 py-1 border-b ${themedLayout ? "border-[var(--border)]" : "border-white/[0.03]"}`}>
                <span className={`text-[9px] font-bold uppercase tracking-[0.15em] shrink-0 ${themedLayout ? "text-[var(--text-muted)]" : "text-white/30"}`}>Customer</span>
                <span className={`min-w-0 max-w-[75%] break-words text-xs font-medium text-right capitalize ${themedLayout ? "text-[var(--text)]" : "text-white/70"}`}>{order.customer_name ?? "—"}</span>
              </div>
              <div className={`flex justify-between items-start gap-3 py-1 border-b ${themedLayout ? "border-[var(--border)]" : "border-white/[0.03]"}`}>
                <span className={`text-[9px] font-bold uppercase tracking-[0.15em] shrink-0 ${themedLayout ? "text-[var(--text-muted)]" : "text-white/30"}`}>Method</span>
                <span className={`min-w-0 max-w-[75%] break-words text-xs font-medium text-right capitalize ${themedLayout ? "text-[var(--text)]" : "text-white/70"}`}>{order.delivery_method ?? "—"}</span>
              </div>
              {order.delivery_method !== "pickup" && (
                <div className={`flex justify-between items-start gap-3 py-1 border-b ${themedLayout ? "border-[var(--border)]" : "border-white/[0.03]"}`}>
                  <span className={`text-[9px] font-bold uppercase tracking-[0.15em] shrink-0 ${themedLayout ? "text-[var(--text-muted)]" : "text-white/30"}`}>Contact</span>
                  <span className={`min-w-0 max-w-[75%] break-words text-xs font-medium text-right capitalize ${themedLayout ? "text-[var(--text)]" : "text-white/70"}`}>{order.phone_number ?? "—"}</span>
                </div>
              )}
              <div className={`flex justify-between items-start gap-3 py-1 border-b ${themedLayout ? "border-[var(--border)]" : "border-white/[0.03]"}`}>
                <span className={`shrink-0 text-[9px] font-bold uppercase tracking-[0.15em] ${themedLayout ? "text-[var(--text-muted)]" : "text-white/30"}`}>
                  {order.delivery_method === "pickup" ? "Pick up location" : "Shipping Destination"}
                </span>
                <span className={`min-w-0 max-w-[75%] break-words text-xs font-medium text-right capitalize ${themedLayout ? "text-[var(--text)]" : "text-white/70"}`}>
                  {order.delivery_method === "pickup" ? (order.pickup_location ?? "Store Warehouse") : (order.delivery_address ?? "—")}
                </span>
              </div>
            </div>

            <div className={`flex justify-between items-center pt-3 ${themedLayout ? "border-t border-[var(--border)]" : ""}`} style={themedLayout ? undefined : { borderTop: "1px solid rgba(255,255,255,0.04)" }}>
              <span className={`text-[10px] font-bold uppercase tracking-[0.15em] ${themedLayout ? "text-[var(--text-muted)]" : "text-white/40"}`}>
                Aggregated Units: <span className={`font-semibold ml-1.5 ${themedLayout ? "text-[var(--text)]" : "text-white"}`}>{totalItems}</span>
              </span>
              <div className="text-right">
                <p className={`text-[9px] font-bold uppercase tracking-[0.2em] mb-0.5 ${themedLayout ? "text-[var(--text-muted)]" : "text-[#D4A97A]"}`}>Calculated Total</p>
                <span className={`text-xl sm:text-2xl font-bold tracking-tight ${themedLayout ? "text-[var(--primary)]" : "text-[#E8C98A]"}`}>
                  ₱{totalPrice.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className={`w-full h-11 rounded-xl text-[10px] font-bold uppercase tracking-[0.2em] transition-all duration-200 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${themedLayout ? "border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--primary)] hover:bg-[var(--surface-caramel)]" : "border border-white/[0.04] bg-white/[0.01] text-white/40 hover:bg-white/[0.03] hover:text-white/70"}`}
          >
            Close Detail Overview
          </button>
        </div>
      </section>

      <ImageLightbox
        images={lightboxImages}
        isOpen={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        title={lightboxTitle}
      />
    </div>,
    document.body
  );
};

// Memoize the modal to prevent unnecessary re-renders from parent realtime updates
// Only re-render when order data actually used by the modal changes
export default memo(OrderFullDetailModalInner, (prevProps, nextProps) => {
  const prevOrder = prevProps.order;
  const nextOrder = nextProps.order;
  
  // If order ID changes, must re-render
  if (prevOrder.id !== nextOrder.id) return false;
  
  // If open state changes, must re-render
  if (prevProps.open !== nextProps.open) return false;
  
  // If onClose callback changes, must re-render
  if (prevProps.onClose !== nextProps.onClose) return false;
  
  // If onViewFull callback changes, must re-render
  if (prevProps.onViewFull !== nextProps.onViewFull) return false;
  if (prevProps.customerTheme !== nextProps.customerTheme) return false;
  if (prevProps.adminTheme !== nextProps.adminTheme) return false;
  
  // Check only the fields that the modal actually renders
  // Use optional chaining and nullish coalescing for safe comparison
  if ((prevOrder.order_reference_code ?? null) !== (nextOrder.order_reference_code ?? null)) return false;
  if ((prevOrder.created_at ?? null) !== (nextOrder.created_at ?? null)) return false;
  if ((prevOrder.customer_name ?? null) !== (nextOrder.customer_name ?? null)) return false;
  if ((prevOrder.delivery_method ?? null) !== (nextOrder.delivery_method ?? null)) return false;
  if ((prevOrder.phone_number ?? null) !== (nextOrder.phone_number ?? null)) return false;
  if ((prevOrder.pickup_location ?? null) !== (nextOrder.pickup_location ?? null)) return false;
  if ((prevOrder.delivery_address ?? null) !== (nextOrder.delivery_address ?? null)) return false;
  if (prevOrder.order_items !== nextOrder.order_items) return false;
  if ((prevOrder.quote_total_price ?? null) !== (nextOrder.quote_total_price ?? null)) return false;
  if ((prevOrder.charge_status ?? null) !== (nextOrder.charge_status ?? null)) return false;
  if ((prevOrder.final_total_price ?? null) !== (nextOrder.final_total_price ?? null)) return false;
  
  // If we get here, the modal doesn't need to re-render
  return true;
});