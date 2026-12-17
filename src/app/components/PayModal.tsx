"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Check, CreditCard, ShieldCheck, X } from "lucide-react";
import type { Order } from "@/types/order";
import { PaymentType, usePayment } from "@/hooks/usePayment";
import { usePaymentsQuery } from "@/hooks/useFetchPayments";
import { calculatePaymentBreakdown } from "@/utils/paymentCalculator";

// Universal loose type fallback representation to map Custom Inquiry models cleanly
type CustomInquiry = {
  id: string;
  user_id: string;
  inquiry_reference_code?: string;
  customer_name?: string;
  delivery_method?: string;
  [key: string]: any;
};

type Props = {
  open: boolean;
  onClose: () => void;
  order?: Order | null;       // Optional to support dual pipelines
  inquiry?: CustomInquiry | null; // Added to support workshop workflows
  totalAmount: number;
  customerTheme?: boolean;
};

export default function PayModal({ open, onClose, order, inquiry, totalAmount, customerTheme = false }: Props) {
  const { pay, loading, error, resetError } = usePayment();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // 1. DYNAMICALLY CHOOSE THE SOURCE CONTEXT ID AND ROUTE TYPE
  const activeTargetId = order?.id || inquiry?.id || "";
  const targetType = order?.id ? "order" : "inquiry";
  
  // Pass the target context type configuration directly to the query hook wrapper
  const { data: paymentsData } = usePaymentsQuery(activeTargetId, { type: targetType });

  // 2. SAFE EXTRACTOR: Gracefully unpacks object payloads { totalPaid: X } OR raw primitive numeric streams
  const totalPaid = useMemo(() => {
    if (!paymentsData) return 0;
    if (typeof paymentsData === "object" && "totalPaid" in paymentsData) {
      return Number((paymentsData as any).totalPaid ?? 0);
    }
    return Number(paymentsData ?? 0);
  }, [paymentsData]);

  const hasPaidAnything = totalPaid > 0;

  const safeTotalAmount = useMemo(() => {
    const parsed = Number(totalAmount);
    return !parsed || parsed <= 0 || isNaN(parsed) ? 0 : parsed;
  }, [totalAmount]);

  // If a down payment already exists, force the dynamic state selector to fall back to regular collection pipeline
  const [paymentType, setPaymentType] = useState<PaymentType>("partial");

  // Synchronize payment options when historical ledger balances arrive
  useEffect(() => {
    if (hasPaidAnything) {
      setPaymentType("full");
    } else {
      setPaymentType("partial");
    }
  }, [hasPaidAnything]);

  const breakdown = useMemo(
    () => calculatePaymentBreakdown(safeTotalAmount, totalPaid, hasPaidAnything ? "full" : paymentType),
    [safeTotalAmount, totalPaid, paymentType, hasPaidAnything]
  );

  const payNowAmount       = breakdown.payNow ?? 0;
  const remainingBalance  = Math.max(safeTotalAmount - totalPaid, 0);
  
  // Enforce absolute rule: Hide variable split parameters completely if a partial collection signature is found
  const showPaymentOptions = totalPaid === 0 && !hasPaidAnything;

  const payButtonLabel = hasPaidAnything
    ? "Pay Remaining Balance"
    : paymentType === "full"
    ? "Pay Full Amount"
    : "Pay Deposit (50%)";

  /* ── DERIVE DISCARDABLE COMPONENT PRESENTATION METADATA ── */
  const contextMeta = useMemo(() => {
    if (inquiry) {
      return {
        typeLabel: "Custom Request",
        referenceCode: inquiry.inquiry_reference_code || inquiry.id?.substring(0, 8).toUpperCase() || "N/A",
        customerName: inquiry.customer_name || "Custom Client",
        deliveryMethod: inquiry.delivery_method || "Standard Delivery",
      };
    }
    return {
      typeLabel: "Store Order",
      referenceCode: order?.order_reference_code || "N/A",
      customerName: order?.customer_name || "Unknown Customer",
      deliveryMethod: order?.delivery_method || "Standard",
    };
  }, [order, inquiry]);

  /* ── ESC CLOSE ── */
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  /* ── SCROLL LOCK ── */
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  const handlePay = async () => {
    try {
      resetError();
      
      // Conditionally pack parameters safely to align with database entity routers
      await pay({
        orderId: order?.id || undefined,
        inquiryId: inquiry?.id || undefined,
        userId: order?.user_id || inquiry?.user_id || "",
        type: hasPaidAnything ? "full" : paymentType, // Forces full checkout resolution if working down an active balance due
      });
    } catch (err) {
      console.error(err);
    }
  };

  if (!open || !mounted) return null;

  return createPortal(
    /* ── OVERLAY ── */
    <div
      className={`fixed inset-0 z-[99999] flex items-center justify-center overflow-y-auto overscroll-contain p-3 backdrop-blur-md sm:p-6 ${customerTheme ? "bg-[var(--overlay)]" : "bg-black/65"}`}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-modal-title"
        className={`
          w-full min-h-0 flex flex-col
          rounded-2xl max-w-2xl
          max-h-[calc(100vh-1.5rem)] max-h-[calc(100dvh-1.5rem)]
          shadow-[0_24px_60px_rgba(0,0,0,0.72)] transition-all duration-200 overflow-hidden
          border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]
        `}
      >
        <div className="h-[3px] w-full shrink-0 bg-[var(--primary)]" />
        <div className="shrink-0 flex items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-4 sm:px-7 sm:py-5">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--primary)]">
              <CreditCard size={21} strokeWidth={1.8} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--primary)]">
                {contextMeta.typeLabel} Checkout
              </p>
              <h2 id="payment-modal-title" className="text-lg font-bold leading-tight tracking-tight text-[var(--text)] sm:text-xl">
                Complete your payment
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                Review your payment details before continuing securely.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close payment dialog"
            className="shrink-0 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)] transition-all hover:bg-[var(--surface)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--bg)] p-4 space-y-4 sm:p-7 sm:space-y-5">
          <section
            className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-alt)] p-5 text-[var(--text)] shadow-sm sm:p-6"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  {hasPaidAnything ? "Remaining balance" : "Due today"}
                </p>
                <p className="mt-2 break-words text-[clamp(1.75rem,8vw,2.5rem)] font-bold leading-tight tracking-tight text-[var(--primary)] tabular-nums [overflow-wrap:anywhere]">
                  ₱{payNowAmount.toLocaleString()}
                </p>
              </div>
              <span className="self-start rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[10px] font-semibold text-[var(--primary)] sm:mb-0.5 sm:self-auto">
                {hasPaidAnything ? "Balance payment" : paymentType === "full" ? "Full payment" : "50% deposit"}
              </span>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <FinStat className="col-span-2 sm:col-span-1" label="Order total" value={`₱${safeTotalAmount.toLocaleString()}`} />
            <FinStat label="Paid so far" value={`₱${totalPaid.toLocaleString()}`} />
            <FinStat
              label="Balance"
              value={`₱${remainingBalance.toLocaleString()}`}
            />
          </div>

          <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3 sm:px-5">
              <h3 className="text-sm font-semibold text-[var(--text)]">Order summary</h3>
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[10px] font-semibold text-[var(--primary)]">
                {contextMeta.typeLabel}
              </span>
            </div>
            <div className="divide-y divide-[var(--border)] px-4 sm:px-5">
              <InfoRow label="Reference" value={contextMeta.referenceCode} />
              <InfoRow label="Customer" value={contextMeta.customerName} />
              <InfoRow label="Delivery" value={contextMeta.deliveryMethod} capitalize />
              <InfoRow
                label="Payment status"
                value={hasPaidAnything ? "Deposit received" : "Awaiting payment"}
                status={hasPaidAnything}
              />
            </div>
          </section>

          {showPaymentOptions ? (
            <section className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text)]">Choose how you’d like to pay</h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">Select a deposit or pay the full amount today.</p>
              </div>
              <div className="space-y-2.5">
                <OptionButton
                  selected={paymentType === "partial"}
                  onClick={() => setPaymentType("partial")}
                  title="50% deposit"
                  subtitle="Pay the remaining balance later"
                  amount={`₱${Math.round(safeTotalAmount * 0.5).toLocaleString()}`}
                />
                <OptionButton
                  selected={paymentType === "full"}
                  onClick={() => setPaymentType("full")}
                  title="Pay in full"
                  subtitle="Settle your order in one payment"
                  amount={`₱${safeTotalAmount.toLocaleString()}`}
                />
              </div>
            </section>
          ) : hasPaidAnything ? (
            <div className="flex gap-3 rounded-2xl border border-[var(--success)]/25 bg-[var(--success-tint)] p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--success)]/25 bg-[var(--surface)] text-[var(--success)]">
                <Check size={18} strokeWidth={2.2} aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[var(--text)]">Your deposit is recorded</p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  Pay the remaining balance to complete your order.
                </p>
              </div>
            </div>
          ) : null}

          <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-xs leading-relaxed text-[var(--text-muted)]">
            <ShieldCheck size={15} className="shrink-0 text-[var(--primary)]" aria-hidden="true" />
            <span>You’ll continue to our secure payment provider to finish checkout.</span>
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-[var(--danger)]/25 bg-[var(--danger-tint)] px-4 py-3 text-sm leading-relaxed text-[var(--danger)]">
              {error}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 sm:px-7">
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
            <button
              onClick={onClose}
              disabled={loading}
              className="h-12 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface)] active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-80"
            >
              Cancel
            </button>

            <button
              onClick={handlePay}
              disabled={loading || payNowAmount <= 0}
              className="h-12 flex-[1.7] rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)] shadow-sm transition hover:bg-[var(--primary-hover)] active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:pointer-events-none disabled:opacity-80"
            >
              {loading ? "Opening secure checkout…" : payButtonLabel}
            </button>
          </div>
        </div>

      </div>
    </div>,
    document.body
  );
}

/* ── SUB-COMPONENTS ── */

function FinStat({
  className = "",
  label,
  value,
}: {
  className?: string;
  label: string;
  value: string;
}) {
  return (
    <div className={`min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-3.5 sm:px-4 ${className}`}>
      <p className="mb-1 text-[10px] font-medium text-[var(--text-muted)]">
        {label}
      </p>
      <p className="break-words text-[clamp(0.7rem,3.2vw,0.875rem)] font-bold tracking-tight text-[var(--text)] tabular-nums [overflow-wrap:anywhere]">
        {value}
      </p>
    </div>
  );
}

function InfoRow({
  label,
  value,
  capitalize,
  status,
}: {
  label: string;
  value: string;
  capitalize?: boolean;
  status?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5 py-3 first:pt-4 last:pb-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <span className="shrink-0 text-xs font-medium text-[var(--text-muted)]">
        {label}
      </span>
      <span className={`min-w-0 break-words text-left text-xs font-semibold leading-relaxed text-[var(--text)] [overflow-wrap:anywhere] sm:max-w-[70%] sm:text-right ${capitalize ? "capitalize" : ""} ${status ? "rounded-md bg-[var(--success-tint)] px-2 py-1 font-bold" : ""}`}>
        {value}
      </span>
    </div>
  );
}

function OptionButton({
  selected,
  onClick,
  title,
  subtitle,
  amount,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  subtitle: string;
  amount: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={selected}
      className={`
        w-full rounded-2xl border p-4 text-left transition-all active:scale-[0.995] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]
        ${selected
          ? "border-[var(--primary)] bg-[var(--surface-alt)] shadow-sm"
          : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-alt)]"}
      `}
    >
      <div className="flex items-start gap-3.5">
        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${selected ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]" : "border-[var(--border)] bg-[var(--surface)] text-transparent"}`}>
          <Check size={12} strokeWidth={3} aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--text)]">
              {title}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">{subtitle}</p>
          </div>
          <div className="min-w-0 text-left sm:max-w-[45%] sm:text-right">
            <p className="break-words text-sm font-bold tabular-nums text-[var(--text)] [overflow-wrap:anywhere]">
              {amount}
            </p>
            <p className="mt-0.5 text-[10px] font-medium text-[var(--text-muted)]">Due today</p>
          </div>
        </div>
      </div>
    </button>
  );
}