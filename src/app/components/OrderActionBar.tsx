"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { OrderAdmin as Order } from "@/types/order";
import { useOrderFlow } from "@/hooks/useOrderFlow";
import { useOrderPermissions } from "@/hooks/useOrderPermissions";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

type Props = {
  order: Order;
  totalPaid: number;
  finalTotal: number;
  paymentsLoading: boolean;
  hasCharges: boolean;
  adminId: string;
  onOpenFinalize: () => void;
  onOpenCancelReview: () => void;
};

/* =========================================================
    DESIGN SYSTEM BUTTON PRIMITIVES
========================================================= */
const baseBtnClass =
  "flex h-11 w-full items-center justify-center rounded-xl border px-4 text-xs font-semibold text-center transition-all duration-200 active:scale-[0.99] select-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";

const styles = {
  primary: "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)] hover:bg-[var(--primary-hover)] shadow-sm",
  dark: "bg-[var(--surface-alt)] text-[var(--text-muted)] border-[var(--border)] hover:border-[var(--accent)] hover:text-[var(--text)]",
  success: "bg-[var(--success-tint)] text-[var(--success)] border-[var(--success)]/25 hover:brightness-95",
  danger: "bg-[var(--danger-tint)] text-[var(--danger)] border-[var(--danger)]/25 hover:brightness-95",
  warning: "bg-[var(--warning-tint)] text-[var(--warning)] border-[var(--warning)]/25 hover:brightness-95",
};

function getLocalDateValue() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function OrderActionBar({
  order,
  totalPaid,
  finalTotal,
  paymentsLoading,
  hasCharges,
  adminId,
  onOpenFinalize,
  onOpenCancelReview,
}: Props) {
  const flow = useOrderFlow();
  const p = useOrderPermissions(order, totalPaid, finalTotal);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isStartModalOpen, setIsStartModalOpen] = useState(false);
  const [estimateFrom, setEstimateFrom] = useState("");
  const [estimateTo, setEstimateTo] = useState("");
  const [today] = useState(getLocalDateValue);
  useBodyScrollLock(isStartModalOpen);

  useEffect(() => {
    if (!isStartModalOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !flow.isLoading) {
        setIsStartModalOpen(false);
        setActionError(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isStartModalOpen, flow.isLoading]);

  const safe = {
    accept: async () => {
      if (!adminId) throw new Error("Admin account is unavailable. Sign in again and retry.");
      await flow.accept(order.id, adminId);
    },
    start: async (from: string, to: string) => {
      await flow.startProduction(order.id, from, to);
    },
    ready: async () => {
      await flow.markReady(order.id);
    },
    ship: async () => {
      await flow.dispatch(order.id);
    },
    complete: async () => {
      await flow.complete(order.id);
    },
  };

  const runAction = async (action: () => Promise<void>) => {
    setActionError(null);
    try {
      await action();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The order could not be updated. Please try again.");
    }
  };

  const handleStartProductionSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setActionError(null);

    try {
      await safe.start(estimateFrom, estimateTo);
      setIsStartModalOpen(false);
      setEstimateFrom("");
      setEstimateTo("");
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Production could not be started. Please try again."
      );
    }
  };

  const closeStartModal = () => {
    if (flow.isLoading) return;
    setIsStartModalOpen(false);
    setActionError(null);
  };

  const isChargesAccepted = order.charge_status === "accepted";
  const hasPayment = totalPaid > 0;
  const isPaymentVerificationPending =
    order.order_status === "payment_verification" ||
    order.payment_status === "pending_verification";
  const pricingActionLabel = order.charge_status === "pending" && hasCharges
    ? "Update Quote"
    : order.charge_status === "rejected"
      ? "Revise Quote"
      : "Finalize Pricing";

  // Build an active stack array to cleanly compute positions
  const activeButtons: React.ReactNode[] = [];

  // 1. ACCEPTANCE PHASE
  if (p.canAccept) {
    activeButtons.push(
      <button key="accept" disabled={flow.isLoading} onClick={() => void runAction(safe.accept)} className={`${baseBtnClass} ${styles.primary}`}>
        Accept Order
      </button>
    );
  }

  // 2. PRICING PHASE
  if (p.canFinalizeCharges && !isChargesAccepted) {
    activeButtons.push(
      <button key="finalize" disabled={flow.isLoading} onClick={onOpenFinalize} className={`${baseBtnClass} ${styles.primary}`}>
        {pricingActionLabel}
      </button>
    );
  }

  // 3. PRODUCTION PHASE
  if (isChargesAccepted && ["accepted", "awaiting_payment", "payment_verification"].includes(order.order_status)) {
    if (paymentsLoading) {
      activeButtons.push(
        <button key="loading-payment" disabled className={`${baseBtnClass} ${styles.dark}`}>
          Loading Payment Details
        </button>
      );
    } else if (isPaymentVerificationPending) {
      activeButtons.push(
        <button key="payment-verification" disabled className={`${baseBtnClass} ${styles.warning}`}>
          Payment Under Review
        </button>
      );
    } else if (p.canStartProduction) {
      activeButtons.push(
        <button key="start" disabled={flow.isLoading} onClick={() => { setActionError(null); setIsStartModalOpen(true); }} className={`${baseBtnClass} ${styles.success}`}>
          Start Production
        </button>
      );
    } else if (order.payment_status === "rejected") {
      activeButtons.push(
        <button key="payment-rejected" disabled className={`${baseBtnClass} ${styles.danger}`}>
          Payment Rejected
        </button>
      );
    } else if (order.payment_status === "refunded") {
      activeButtons.push(
        <button key="payment-refunded" disabled className={`${baseBtnClass} ${styles.dark}`}>
          Payment Refunded
        </button>
      );
    } else if (!hasPayment) {
      activeButtons.push(
        <button key="awaiting-payment" disabled className={`${baseBtnClass} ${styles.dark}`}>
          Awaiting Customer Payment
        </button>
      );
    } else {
      activeButtons.push(
        <button key="payment-recorded" disabled className={`${baseBtnClass} ${styles.success}`}>
          Payment Recorded
        </button>
      );
    }
  }

  // 4. READY/FULFILLMENT PHASE
  if (p.canMarkReady) {
    activeButtons.push(
      <button key="ready" disabled={flow.isLoading} onClick={() => void runAction(safe.ready)} className={`${baseBtnClass} ${styles.warning}`}>
        Mark Ready
      </button>
    );
  }

  if (p.canDispatch) {
    activeButtons.push(
      <button key="ship" disabled={flow.isLoading} onClick={() => void runAction(safe.ship)} className={`${baseBtnClass} ${styles.primary}`}>
        Dispatch Shipment
      </button>
    );
  } else if (order.order_status === "ready_for_shipment" && p.isDelivery && !p.isFullyPaid) {
    const dispatchHoldLabel = isPaymentVerificationPending
      ? "Payment Under Review"
      : order.payment_status === "rejected"
        ? "Payment Rejected"
        : order.payment_status === "refunded"
          ? "Payment Refunded"
          : totalPaid < finalTotal
            ? "Balance Due Before Dispatch"
            : "Confirm Payment Status";
    const dispatchHoldStyle = ["rejected", "refunded"].includes(order.payment_status)
      ? styles.danger
      : styles.warning;
    activeButtons.push(
      <button key="dispatch-hold" disabled className={`${baseBtnClass} ${dispatchHoldStyle}`}>
        {dispatchHoldLabel}
      </button>
    );
  }

  // 5. COMPLETION PHASE
  if (p.canComplete) {
    activeButtons.push(
      <button key="complete" disabled={flow.isLoading} onClick={() => void runAction(safe.complete)} className={`${baseBtnClass} ${styles.success}`}>
        Complete Order
      </button>
    );
  }

  // 6. CANCELLATION OVERRIDE
  if (p.canReviewCancel) {
    activeButtons.push(
      <button key="review-cancel" disabled={flow.isLoading} onClick={onOpenCancelReview} className={`${baseBtnClass} ${styles.danger}`}>
        Review Cancel
      </button>
    );
  }

  if (activeButtons.length === 0 && !actionError) return null;

  return (
    <>
      <div className="w-full space-y-2">
        {actionError && !isStartModalOpen && (
          <p role="alert" className="rounded-xl border border-[var(--danger)]/25 bg-[var(--danger-tint)] px-3 py-2 text-xs leading-relaxed text-[var(--danger)]">
            {actionError}
          </p>
        )}
        {activeButtons.length > 0 && (
          <div className={`grid w-full gap-2 ${activeButtons.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
            {activeButtons}
          </div>
        )}
      </div>

      {isStartModalOpen && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeStartModal();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="start-production-title"
            aria-describedby="start-production-description"
            className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-[var(--text)] shadow-2xl sm:p-6"
          >
            <h2 id="start-production-title" className="text-lg font-semibold">
              Start Production
            </h2>
            <p id="start-production-description" className="mt-1 text-sm text-[var(--text-muted)]">
              Enter the estimated {order.delivery_method === "pickup" ? "pickup" : "delivery"} date range. The production start time will be recorded automatically when you confirm.
            </p>

            <form onSubmit={handleStartProductionSubmit} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="estimated-handoff-from" className="text-xs font-medium text-[var(--text-muted)]">
                    Estimated {order.delivery_method === "pickup" ? "pickup" : "delivery"} — From
                  </label>
                  <input
                    id="estimated-handoff-from"
                    type="date"
                    min={today}
                    value={estimateFrom}
                    onChange={(event) => setEstimateFrom(event.target.value)}
                    required
                    className="mt-1.5 h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                  />
                </div>
                <div>
                  <label htmlFor="estimated-handoff-to" className="text-xs font-medium text-[var(--text-muted)]">
                    Estimated {order.delivery_method === "pickup" ? "pickup" : "delivery"} — To
                  </label>
                  <input
                    id="estimated-handoff-to"
                    type="date"
                    min={estimateFrom || today}
                    value={estimateTo}
                    onChange={(event) => setEstimateTo(event.target.value)}
                    required
                    className="mt-1.5 h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                  />
                </div>
              </div>

              {actionError && (
                <p role="alert" className="rounded-xl border border-[var(--danger)]/25 bg-[var(--danger-tint)] px-3 py-2 text-xs leading-relaxed text-[var(--danger)]">
                  {actionError}
                </p>
              )}

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeStartModal}
                  disabled={flow.isLoading}
                  className={`${baseBtnClass} ${styles.dark} sm:w-auto`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={flow.isLoading || !estimateFrom || !estimateTo || estimateTo < estimateFrom}
                  className={`${baseBtnClass} ${styles.success} sm:w-auto`}
                >
                  {flow.isLoading ? "Starting…" : "Confirm & Start"}
                </button>
              </div>
            </form>
          </section>
        </div>
      , document.body)}
    </>
  );
}