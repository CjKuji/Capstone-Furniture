"use client";

import { useMemo, useState, useEffect } from "react";
import { createPortal } from "react-dom";

import { useOrderCreate } from "@/hooks/useCreateorder";
import {
  DeliveryStep,
  buildDeliveryData,
  isDeliveryStepValid,
  STORE_PICKUP,
} from "@/app/components/DeliveryMethodModal";
import type { DeliveryStepState } from "@/app/components/DeliveryMethodModal";
import {
  RequestStep,
  buildRequestDescription,
  isRequestStepValid,
  RequestImagePreview,
} from "@/app/components/RequestModal";
import type { RequestStepState } from "@/app/components/RequestModal";
import { formatPhp } from "@/utils/currency";

/* ══════════════════════════════════════════════════════════
   TYPES
══════════════════════════════════════════════════════════ */

type FurnitureVariant = {
  id: string;
  name: string;
  price_adjustment: number;
};

type Furniture = {
  id: string;
  name: string;
  base_price: number;
  variants: FurnitureVariant[];
};

/** One row in the flat order list (per furniture × per variant/base) */
type SelectedItem = {
  furniture_id: string;
  variant_id: string | null;
  quantity: number;
  label: string;
  base_price: number;
  price_adjustment: number;
  unit_price: number;
};

/** Per-furniture group used in the UI */
type FurnitureGroup = {
  furniture: Furniture;
  /** Indices into the flat `list` array that belong to this furniture */
  indices: number[];
};

/* ══════════════════════════════════════════════════════════
   CONSTANTS
══════════════════════════════════════════════════════════ */

type Step = "items" | "delivery" | "customization" | "review" | "success";
const WIZARD_STEPS: Exclude<Step, "success">[] = ["items", "delivery", "customization", "review"];
const STEP_LABELS: Record<string, string> = {
  items:    "Items",
  delivery: "Delivery",
  customization: "Custom",
  review:   "Review",
};

function emptyRequestState(): RequestStepState {
  return {
    width: "",
    depth: "",
    height: "",
    dimensionUnit: "cm",
    material: "",
    color: "",
    finish: "",
    customOptions: "",
    description: "",
    imageFiles: [],
  };
}

function emptyDeliveryState(): DeliveryStepState {
  return {
    method: "pickup",
    phone: "",
    regionCode: "",
    region: "",
    provinceCode: "",
    province: "",
    cityCode: "",
    city: "",
    barangayCode: "",
    barangay: "",
    address: "",
    subdivision: "",
    postalCode: "",
    postalArea: "",
    manualAddress: "",
    addressEntryMode: "locations",
  };
}

/* ══════════════════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════════════════ */

/**
 * Normalise a furniture value coming from either the detail page (single
 * object whose shape matches the DB response) or the cart page (array of
 * CartFurnitureItem objects stored in localStorage).
 *
 * Coerces price_adjustment and base_price to numbers because JSON.parse from
 * localStorage may preserve them as strings if they were ever serialised that way.
 */
function normaliseFurnitures(furniture: Furniture | Furniture[]): Furniture[] {
  const arr = Array.isArray(furniture) ? furniture : [furniture];
  return arr.map((f) => ({
    ...f,
    base_price: Number(f.base_price ?? 0),
    variants: (f.variants ?? []).map((v) => ({
      ...v,
      price_adjustment: Number(v.price_adjustment ?? 0),
    })),
  }));
}

/**
 * Build the flat list and the per-furniture groups in one pass.
 * Each furniture contributes:
 *   • one row per variant  (variant rows come first)
 *   • one "Base" row       (no variant, always last)
 */
function buildState(furniture: Furniture | Furniture[]): {
  list: SelectedItem[];
  groups: FurnitureGroup[];
} {
  const furnitures = normaliseFurnitures(furniture);
  const list: SelectedItem[] = [];
  const groups: FurnitureGroup[] = [];

  for (const f of furnitures) {
    const start = list.length;

    for (const v of f.variants) {
      list.push({
        furniture_id: f.id,
        variant_id:   v.id,
        quantity:     0,
        label:        v.name,
        base_price:   f.base_price,
        price_adjustment: v.price_adjustment,
        unit_price:   f.base_price + v.price_adjustment,
      });
    }

    list.push({
      furniture_id: f.id,
      variant_id:   null,
      quantity:     0,
      label:        "Base (no finish)",
      base_price:   f.base_price,
      price_adjustment: 0,
      unit_price:   f.base_price,
    });

    const end = list.length;
    groups.push({
      furniture: f,
      indices:   Array.from({ length: end - start }, (_, i) => start + i),
    });
  }

  return { list, groups };
}

/**
 * Stable cache key that reflects both furniture IDs and their variant IDs.
 * This ensures useMemo rebuilds groups whenever the selected set changes,
 * even if the furniture IDs themselves are the same but variants differ.
 */
function furnitureCacheKey(furniture: Furniture | Furniture[]): string {
  const arr = Array.isArray(furniture) ? furniture : [furniture];
  return arr
    .map((f) => `${f.id}:[${(f.variants ?? []).map((v) => v.id).join(",")}]`)
    .join("|");
}

function getDisplayName(furniture: Furniture | Furniture[]): string {
  if (Array.isArray(furniture)) {
    return furniture.length === 1 ? furniture[0].name : `${furniture.length} designs`;
  }
  return furniture.name;
}

/* ══════════════════════════════════════════════════════════
   SUB-COMPONENTS
══════════════════════════════════════════════════════════ */

/** Quantity stepper row */
function ItemRow({
  item,
  onDelta,
}: {
  item: SelectedItem;
  onDelta: (d: number) => void;
}) {
  return (
    <div
      className={`
        flex items-center justify-between rounded-xl border px-3.5 py-3 transition-all
        ${item.quantity > 0
          ? "border-[var(--accent)]/50 bg-[var(--surface-caramel)]/45"
          : "border-[var(--border)] bg-[var(--surface)]"}
      `}
    >
      <div className="min-w-0 flex-1 pr-3">
        <p className="text-[13px] font-medium text-[var(--text)] truncate">{item.label}</p>
        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
          {formatPhp(item.unit_price)} per item
        </p>
        <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
          {item.variant_id
            ? `${formatPhp(item.base_price)} base ${
                item.price_adjustment === 0
                  ? "· no finish adjustment"
                  : `· ${item.price_adjustment > 0 ? "+" : "−"}${formatPhp(Math.abs(item.price_adjustment))} finish`
              }`
            : "Base price · no finish"}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={() => onDelta(-1)}
          disabled={item.quantity === 0}
          aria-label={`Remove one ${item.label}`}
          className="h-9 w-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] text-sm transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >−</button>
        <span className="min-w-[22px] text-center text-[13px] font-semibold tabular-nums text-[var(--text)]">
          {item.quantity}
        </span>
        <button
          onClick={() => onDelta(1)}
          aria-label={`Add one ${item.label}`}
          className="h-9 w-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] text-sm transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >+</button>
      </div>
    </div>
  );
}

/** One furniture accordion block used in the Items step */
function FurnitureBlock({
  group,
  list,
  onDelta,
}: {
  group: FurnitureGroup;
  list: SelectedItem[];
  onDelta: (globalIdx: number, d: number) => void;
}) {
  const f = group.furniture;
  const rows = group.indices.map((gi) => ({ item: list[gi], gi }));
  const groupQty = rows.reduce((s, r) => s + r.item.quantity, 0);
  const groupSubtotal = rows.reduce((s, r) => s + r.item.quantity * r.item.unit_price, 0);
  const hasVariants = f.variants.length > 0;

  return (
    <div className="rounded-2xl border border-[var(--border)] overflow-hidden bg-[var(--surface)]">
      {/* furniture header */}
      <div className="flex items-center justify-between px-4 py-3 bg-[var(--surface-alt)] border-b border-[var(--border)]">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            {f.variants.length > 0
              ? `${f.variants.length} finish${f.variants.length !== 1 ? "es" : ""} + base`
              : "Base only"}
          </p>
          <p className="text-[14px] font-semibold text-[var(--text)] truncate mt-0.5">{f.name}</p>
        </div>
        {groupQty > 0 && (
          <div className="shrink-0 ml-3 text-right">
            <p className="text-[11px] font-bold text-[var(--primary)]">{formatPhp(groupSubtotal)}</p>
            <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">{groupQty} pcs</p>
          </div>
        )}
      </div>

      {/* rows */}
      <div className="p-3 space-y-2 bg-[var(--surface)]">
        {hasVariants && (
          <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] px-0.5 pb-0.5">
            Finishes
          </p>
        )}
        {rows.slice(0, rows.length - 1).map(({ item, gi }) => (
          <ItemRow key={gi} item={item} onDelta={(d) => onDelta(gi, d)} />
        ))}

        {hasVariants && (
          <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] px-0.5 pb-0.5 pt-1">
            Base
          </p>
        )}
        {(() => {
          const last = rows[rows.length - 1];
          return <ItemRow key={last.gi} item={last.item} onDelta={(d) => onDelta(last.gi, d)} />;
        })()}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MAIN COMPONENT
══════════════════════════════════════════════════════════ */

type Props = {
  open: boolean;
  onClose: () => void;
  furniture: Furniture | Furniture[];
  onSuccess?: () => void;
};

export default function PlaceOrderModal({ open, onClose, furniture, onSuccess }: Props) {
  const { createOrderAsync, isPending } = useOrderCreate();

  /*
   * Cache key includes both furniture IDs and variant IDs so that groups
   * rebuild correctly whenever the selected furniture set changes — even if
   * the same furniture IDs are re-selected with different variant data
   * (e.g. after a localStorage round-trip).
   */
  const cacheKey = furnitureCacheKey(furniture);

  const { list: initialList, groups } = useMemo(
    () => buildState(furniture),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cacheKey]
  );

  const [step, setStep]                   = useState<Step>("items");
  const [list, setList]                   = useState<SelectedItem[]>(initialList);
  const [deliveryState, setDeliveryState] = useState<DeliveryStepState>(emptyDeliveryState);
  const [requestState, setRequestState] = useState<RequestStepState>(emptyRequestState);
  const [submitError, setSubmitError] = useState<string | null>(null);

  /*
   * Re-initialise whenever the modal opens OR whenever the furniture prop
   * changes (cacheKey change) while the modal is already open.
   * This covers the cart-page case where the user changes their selection
   * and re-opens — quantities must reset to 0 for the new set.
   */
  useEffect(() => {
    if (open) {
      const { list: freshList } = buildState(furniture);
      setList(freshList);
      setStep("items");
      setDeliveryState(emptyDeliveryState());
      setRequestState(emptyRequestState());
      setSubmitError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, cacheKey]);

  /* ── DERIVED ── */
  const activeItems   = useMemo(() => list.filter((i) => i.quantity > 0), [list]);
  const subtotal      = useMemo(() => activeItems.reduce((s, i) => s + i.quantity * i.unit_price, 0), [activeItems]);
  const deliveryValid = isDeliveryStepValid(deliveryState);
  const customizationValid = isRequestStepValid(requestState);
  const canConfirm    = activeItems.length > 0 && deliveryValid && customizationValid;
  const isSuccess     = step === "success";
  const stepIndex     = WIZARD_STEPS.indexOf(step as Exclude<Step, "success">);
  const displayName   = getDisplayName(furniture);
  const requestDescription = buildRequestDescription(requestState);
  const deliverySummary = buildDeliveryData(deliveryState);

  /* ── ACTIONS ── */
  function reset() {
    const { list: freshList } = buildState(furniture);
    setStep("items");
    setList(freshList);
    setDeliveryState(emptyDeliveryState());
    setRequestState(emptyRequestState());
    setSubmitError(null);
  }

  function handleClose() { reset(); onClose(); }

  function updateQty(globalIdx: number, delta: number) {
    setList((prev) =>
      prev.map((item, i) =>
        i === globalIdx ? { ...item, quantity: Math.max(0, item.quantity + delta) } : item
      )
    );
  }

  function goNext() {
    if (step === "items"    && activeItems.length > 0) setStep("delivery");
    else if (step === "delivery" && deliveryValid)     setStep("customization");
    else if (step === "customization" && customizationValid) setStep("review");
  }

  function goPrev() {
    if (step === "delivery") setStep("items");
    else if (step === "customization") setStep("delivery");
    else if (step === "review") setStep("customization");
  }

  async function handleConfirm() {
    if (!canConfirm) return;
    setSubmitError(null);
    const delivery = buildDeliveryData(deliveryState);
    try {
      await createOrderAsync({
        delivery_method:  delivery.delivery_method,
        phone_number:     delivery.phone_number,
        delivery_address: delivery.delivery_address,
        pickup_location:  delivery.pickup_location,
        items: activeItems.map((i) => ({
          furniture_id: i.furniture_id,
          variant_id:   i.variant_id,
          quantity:     i.quantity,
        })),
        request: (requestDescription || requestState.imageFiles.length > 0)
          ? { description: requestDescription, imageFiles: requestState.imageFiles }
          : null,
      });
      setStep("success");
      onSuccess?.();
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "We couldn't submit this order request. Please try again."
      );
    }
  }

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[rgba(43,29,20,0.56)] backdrop-blur-sm p-0 sm:p-4">

      <div className="
        relative flex flex-col
        w-full sm:max-w-2xl
        max-h-[96dvh] sm:max-h-[90vh]
        rounded-t-3xl sm:rounded-3xl
        overflow-hidden
        bg-[var(--surface)]
        border-t border-x sm:border border-[var(--border)]
        shadow-[0_-16px_80px_rgba(59,40,27,0.22)] sm:shadow-[0_32px_80px_rgba(59,40,27,0.22)]
      ">

        {/* drag pill */}
        {!isSuccess && (
          <div className="flex justify-center pt-3 pb-0 sm:hidden shrink-0">
            <div className="h-1 w-10 rounded-full bg-[var(--border)]" />
          </div>
        )}

        {/* header */}
        {!isSuccess && (
          <div className="shrink-0 flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 sm:px-6 py-4 bg-[var(--surface)]">
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                Request Order Quote
              </p>
              <h2 className="text-base font-semibold text-[var(--text)] truncate">{displayName}</h2>
            </div>
            <button
              onClick={handleClose}
              aria-label="Close order form"
              className="shrink-0 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] text-sm transition-colors hover:bg-[var(--surface-alt)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >✕</button>
          </div>
        )}

        {/* step indicator */}
        {!isSuccess && (
          <div className="shrink-0 flex border-b border-[var(--border)] bg-[var(--surface-alt)]">
            {WIZARD_STEPS.map((s, i) => (
              <div
                key={s}
                className={`
                  flex flex-1 items-center justify-center gap-1.5 py-2.5
                  text-[10px] font-bold uppercase tracking-[0.12em]
                  border-r border-[var(--border)] last:border-r-0 transition-colors
                  ${i === stepIndex
                    ? "text-[var(--primary)] bg-[var(--surface)]"
                    : i < stepIndex
                      ? "text-[var(--primary)]"
                      : "text-[var(--text-muted)]"}
                `}
              >
                <span className={`
                  flex h-4 w-4 items-center justify-center rounded-full text-[8px] shrink-0
                  ${i === stepIndex
                    ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                    : i < stepIndex
                      ? "bg-[var(--surface-caramel)] text-[var(--primary)]"
                      : "bg-[var(--border)] text-[var(--text-muted)]"}
                `}>
                  {i < stepIndex ? "✓" : i + 1}
                </span>
                <span>{STEP_LABELS[s]}</span>
              </div>
            ))}
          </div>
        )}

        {/* ── SCROLLABLE BODY ── */}
        <div className="flex-1 overflow-y-auto min-h-0 bg-[var(--bg)] scrollbar-thin scrollbar-thumb-[var(--border)] scrollbar-track-transparent">

          {/* ── SUCCESS ── */}
          {isSuccess && (
            <div className="flex flex-col items-center justify-center gap-5 px-6 sm:px-8 py-12 sm:py-16 text-center">
              <div className="relative">
                <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full border border-[var(--accent)]/40 bg-[var(--surface-caramel)]">
                  <span className="text-2xl sm:text-3xl text-[var(--primary)]">✦</span>
                </div>
                <div className="absolute inset-0 rounded-full border border-[var(--accent)]/20 scale-125" />
              </div>

              <div className="space-y-2">
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--primary)]">
                  Order Placed
                </p>
                <h2 className="text-lg sm:text-xl font-bold text-[var(--text)]">
                  We&apos;ve received your order!
                </h2>
                <p className="text-[12px] sm:text-[13px] text-[var(--text-muted)] leading-relaxed max-w-xs mx-auto">
                  Your order for{" "}
                  <span className="font-semibold text-[var(--text)]">{displayName}</span>{" "}
                  has been submitted. Our team will review and confirm details shortly.
                </p>
              </div>

              <div className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)] overflow-hidden">
                {[
                  { label: "Items",  value: `${activeItems.length} line${activeItems.length !== 1 ? "s" : ""}` },
                  { label: "Method", value: deliveryState.method === "pickup" ? "Store Pickup" : "Delivery", gold: true },
                  { label: "Estimated subtotal", value: formatPhp(subtotal), gold: true, large: true },
                ].map(({ label, value, gold, large }) => (
                  <div key={label} className="flex items-center justify-between px-4 py-3">
                    <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">{label}</span>
                    <span className={`${large ? "font-bold text-[14px]" : "font-semibold text-[12px]"} ${gold ? "text-[var(--primary)]" : "text-[var(--text)]"}`}>
                      {value}
                    </span>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3 w-full">
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  ✦ &nbsp;Check the Orders tab to track your order status.
                </p>
              </div>

              <button
                onClick={handleClose}
                className="w-full min-h-12 rounded-xl bg-[var(--primary)] py-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--primary-foreground)] shadow-[0_4px_12px_rgba(59,40,27,0.14)] transition-all hover:bg-[var(--primary-hover)] hover:shadow-[0_6px_16px_rgba(59,40,27,0.18)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
              >
                Done
              </button>
            </div>
          )}

          {/* ── STEP 1: ITEMS ── */}
          {step === "items" && (
            <div className="p-4 sm:p-5 space-y-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)] pb-0.5">
                Select finishes &amp; quantities
              </p>
              <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs leading-relaxed text-[var(--text-muted)]">
                Prices are estimates in PHP. Each selected finish adds its listed adjustment
                to the base price. Custom dimensions, other requests, and delivery are not
                included in this subtotal; the final quote is confirmed after review.
              </p>

              {groups.map((group) => (
                <FurnitureBlock
                  key={group.furniture.id}
                  group={group}
                  list={list}
                  onDelta={updateQty}
                />
              ))}

              {activeItems.length > 0 && (
                <div className="flex items-center justify-between rounded-2xl border border-[var(--accent)]/35 bg-[var(--surface-caramel)]/50 px-4 py-3">
                  <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    Estimated subtotal (PHP)
                  </span>
                  <span className="text-[13px] font-bold text-[var(--primary)]">
                    {formatPhp(subtotal)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* ── STEP 2: DELIVERY ── */}
          {step === "delivery" && (
            <DeliveryStep state={deliveryState} onChange={setDeliveryState} />
          )}

          {/* ── STEP 3: OPTIONAL CUSTOMIZATION ── */}
          {step === "customization" && (
            <div className="p-4 sm:p-6 space-y-4">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                <p className="text-sm font-semibold text-[var(--text)]">Have something specific in mind?</p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  Add special instructions or reference images for the workshop. Custom
                  dimensions or options may change the price and are not included in the
                  estimate; our team will confirm the final PHP quote after review.
                </p>
              </div>
              <RequestStep state={requestState} onChange={setRequestState} />
            </div>
          )}

          {/* ── STEP 4: REVIEW ── */}
          {step === "review" && (
            <div className="p-4 sm:p-5 space-y-4">
              {submitError && (
                <p role="alert" className="rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-tint)] px-4 py-3 text-xs leading-relaxed text-[var(--danger)]">
                  {submitError}
                </p>
              )}
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)] pb-0.5">
                Order Summary
              </p>

              {groups.map((group) => {
                const groupActive = group.indices
                  .map((gi) => list[gi])
                  .filter((i) => i.quantity > 0);
                if (groupActive.length === 0) return null;
                const groupTotal = groupActive.reduce((s, i) => s + i.quantity * i.unit_price, 0);

                return (
                  <div
                    key={group.furniture.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)] overflow-hidden"
                  >
                    <div className="flex items-center justify-between px-4 py-2.5 bg-[var(--surface-alt)]">
                      <p className="text-[12px] font-semibold text-[var(--text)] truncate">
                        {group.furniture.name}
                      </p>
                      <p className="text-[11px] font-bold text-[var(--primary)] shrink-0 ml-3">
                        {formatPhp(groupTotal)}
                      </p>
                    </div>

                    {groupActive.map((item, i) => (
                      <div key={i} className="flex items-start justify-between gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-[12px] text-[var(--text)] truncate">{item.label}</p>
                          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                            {formatPhp(item.unit_price)} × {item.quantity}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                            {item.variant_id
                              ? `${formatPhp(item.base_price)} base ${
                                  item.price_adjustment === 0
                                    ? "· no finish adjustment"
                                    : `· ${item.price_adjustment > 0 ? "+" : "−"}${formatPhp(Math.abs(item.price_adjustment))} finish`
                                }`
                              : "Base price · no finish"}
                          </p>
                        </div>
                        <span className="text-[12px] font-semibold text-[var(--primary)] shrink-0">
                          {formatPhp(item.unit_price * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })}

              <div className="flex items-center justify-between rounded-2xl border border-[var(--accent)]/35 bg-[var(--surface-caramel)]/50 px-4 py-3">
                <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Estimated item subtotal (PHP)
                </span>
                <span className="text-[14px] font-bold text-[var(--primary)]">
                  {formatPhp(subtotal)}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                This estimate includes the selected catalog items and listed finish adjustments
                only. Requested dimensions, custom options, and delivery are not priced here—not
                included at ₱0—and may increase or decrease the total. We’ll confirm the full PHP
                price for your approval before checkout.
              </p>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)] overflow-hidden">
                <div className="px-4 py-2.5 bg-[var(--surface-alt)]">
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">Delivery</p>
                </div>
                <div className="px-4 py-3 space-y-2.5">
                  {([
                    { label: "Method",   value: deliveryState.method === "pickup" ? "Store Pickup" : "Delivery", gold: true },
                    { label: "Phone",    value: deliveryState.phone,   gold: false },
                    ...(deliveryState.method === "delivery" && deliverySummary.delivery_address
                      ? [{ label: "Address", value: deliverySummary.delivery_address ?? "", gold: false }]
                      : []),
                    ...(deliveryState.method === "pickup"
                      ? [{ label: "Location", value: STORE_PICKUP, gold: false }]
                      : []),
                  ] as { label: string; value: string; gold: boolean }[]).map(({ label, value, gold }) => (
                    <div key={label} className="flex justify-between gap-4">
                      <span className="text-[10px] text-[var(--text-muted)] uppercase tracking-wide shrink-0">{label}</span>
                      <span className={`text-[11px] text-right ${gold ? "font-semibold text-[var(--primary)] uppercase tracking-wide" : "text-[var(--text)]"}`}>
                        {value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {(requestDescription || requestState.imageFiles.length > 0) && (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[var(--surface-alt)]">
                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">Custom Request</p>
                  </div>
                  <div className="px-4 py-3 space-y-3">
                    {requestDescription && (
                      <p className="whitespace-pre-line text-[12px] text-[var(--text)] leading-relaxed">
                        {requestDescription}
                      </p>
                    )}
                    {requestState.imageFiles.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-wide">
                          Reference images ({requestState.imageFiles.length})
                        </p>
                        <div className="grid grid-cols-5 gap-1.5">
                          {requestState.imageFiles.map((file, i) => {
                            return (
                              <div key={`${file.name}-${file.size}-${file.lastModified}-${i}`} className="aspect-square rounded-xl overflow-hidden border border-[var(--border)]">
                                <RequestImagePreview file={file} className="h-full w-full object-cover" />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── FOOTER ── */}
        {!isSuccess && (
          <div className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] px-4 sm:px-6 py-3.5">
            <div className="flex gap-2.5 pb-[env(safe-area-inset-bottom)]">
              <button
                onClick={step === "items" ? handleClose : goPrev}
                className="flex-1 min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-alt)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                {step === "items" ? "Cancel" : "← Back"}
              </button>

              {step !== "review" ? (
                <button
                  onClick={goNext}
                  disabled={
                    (step === "items"    && activeItems.length === 0) ||
                    (step === "delivery" && !deliveryValid) ||
                    (step === "customization" && !customizationValid)
                  }
                  className="flex-[2] min-h-[44px] rounded-xl bg-[var(--primary)] text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--primary-foreground)] shadow-[0_4px_12px_rgba(59,40,27,0.14)] transition-all hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                >
                  {step === "items"
                    ? "Set Delivery →"
                    : step === "delivery"
                      ? "Customization →"
                      : requestDescription || requestState.imageFiles.length > 0
                        ? "Review Order →"
                        : "Skip Customization →"}
                </button>
              ) : (
                <button
                  onClick={handleConfirm}
                  disabled={!canConfirm || isPending}
                  className="flex-[2] min-h-[44px] rounded-xl bg-[var(--primary)] text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--primary-foreground)] shadow-[0_4px_12px_rgba(59,40,27,0.14)] transition-all hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                >
                  {isPending ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="h-3.5 w-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                      Processing…
                    </span>
                  ) : (
                    "Submit Order for Quote ✦"
                  )}
                </button>
              )}
            </div>
          </div>
        )}

      </div>
    </div>,
    document.body
  );
}