"use client";

import React, { useState, useMemo } from "react";
import {
  MessageSquare,
  Truck,
  MapPin,
  Package,
  FileText,
  ChevronDown,
} from "lucide-react";

// Components & Modals
import ChatModal from "@/app/components/chat/ChatModal";
import InquiryFullDetailModal from "@/app/components/InquiryFullDetailModal"; 
import { UserInquiryChargesModal } from "@/app/components/UserInquiryCharges";
import PayModal from "@/app/components/PayModal";

// Hooks & Utilities
import { usePaymentsQuery } from "@/hooks/useFetchPayments"; 
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { InquiryData, InquiryItem } from "@/hooks/useUserInquiry";
import {
  getInquiryFinalTotal,
  inquiryHasPaymentDue,
  inquiryNeedsQuoteReview,
} from "@/utils/inquiryCustomerWorkflow";

type HydratedInquiryType = InquiryData & {
  final_total_price?: number | null;
  payment_status?: string;
  cancel_status?: string;
  shipping_address?: string | null;
  delivery_method?: string | null;
};

type InquiryCardProps = {
  inquiry: InquiryData & { 
    final_total_price?: number | null;
    shipping_address?: string | null;
    delivery_method?: string | null;
  };
  conversation: {
    id: string;
    admin_unread_count: number;
    customer_unread_count: number;
  } | null;
  userId: string;
  autoOpen?: boolean;
};

const getInquiryNextStep = (
  inquiry: HydratedInquiryType,
  options: { canPay: boolean; hasQuoteToReview: boolean; isAwaitingQuote: boolean },
): string => {
  const { status, charge_status, cancel_status, payment_status } = inquiry;
  const { canPay, hasQuoteToReview, isAwaitingQuote } = options;

  if (status === "cancelled") return "No further action is needed for this cancelled inquiry.";
  if (cancel_status === "requested") return "Wait for the workshop to review your cancellation request.";
  if (cancel_status === "rejected") return "Your inquiry is still active. Contact the workshop if you still need help.";

  if (charge_status === "rejected") {
    return "You declined the proposed charges. Use Discuss quote to talk through changes or wait for revised pricing. The inquiry remains active, but production cannot start until a price is approved and the deposit is paid.";
  }

  if (hasQuoteToReview) {
    return "Open Review quote & charges to check the proposed price. Accept to confirm it and continue to payment, or reject it to ask the workshop about revisions.";
  }

  if (payment_status === "pending_verification") {
    return "Your payment is being checked. Wait for confirmation before paying again or moving the inquiry forward.";
  }

  if (
    charge_status === "accepted" &&
    ["under_review", "awaiting_payment", "verifying_payment"].includes(status)
  ) {
    if (payment_status === "pending_verification") {
      return "Your quote is accepted and payment is being checked. Wait for confirmation; production starts after payment is verified.";
    }
    if (payment_status === "rejected") {
      return "Your quote is accepted, but the payment was not verified. Retry payment or contact the workshop if you need help.";
    }
    if (canPay || payment_status === "unpaid") {
      return "Your quote is accepted and the price is confirmed. Pay the deposit using the payment button to begin production.";
    }
    return "Your quote is accepted and payment is confirmed. Wait for the workshop to update the inquiry when production begins.";
  }

  if (status === "requested") {
    return "The workshop is reviewing your request. Check back for questions or a quote.";
  }
  if (status === "under_review" && isAwaitingQuote) {
    return "The workshop is reviewing your specifications and preparing a quote. Check your inquiry messages for questions or updates.";
  }
  if (status === "awaiting_payment" && canPay) {
    return "Your quote is approved. Pay the deposit using the payment button to begin production.";
  }
  if (status === "verifying_payment") {
    return "Your payment is being checked. Wait for confirmation before production begins.";
  }
  if (status === "in_production") {
    return inquiry.delivery_method === "pickup"
      ? "The workshop will update you when your furniture is ready for pickup."
      : "The workshop will update you when your furniture is ready to ship.";
  }
  if (status === "ready_for_pickup" || status === "ready_for_shipment") {
    return payment_status !== "fully_paid"
      ? "Your furniture is ready. Pay the remaining balance, then arrange pickup or delivery with the workshop."
      : status === "ready_for_pickup"
        ? "Contact the workshop to arrange pickup."
        : "Watch for the workshop's delivery update.";
  }
  if (status === "in_transit") {
    return canPay
      ? "Follow delivery updates and pay the remaining balance before confirming completion."
      : "Follow the delivery updates. The workshop will mark the inquiry complete after handoff.";
  }
  if (status === "completed") return "No further action is needed. Your inquiry is complete.";

  return "The workshop is reviewing your inquiry. Check back for an update.";
};

const formatInquiryStatusUI = (status: string, chargeStatus: string, paymentStatus: string) => {
  const statusMap: Record<string, { label: string; color: string }> = {
    requested: { label: "Waiting for review", color: "text-[var(--primary)] border-[var(--border)] bg-[var(--surface-alt)]" },
    under_review: { label: "In review", color: "text-[var(--warning)] border-[var(--warning)]/25 bg-[var(--warning-tint)]" },
    quote_ready: { label: "Quote ready", color: "text-[var(--warning)] border-[var(--warning)]/25 bg-[var(--warning-tint)]" },
    awaiting_payment: { label: "Payment needed", color: "text-[var(--warning)] border-[var(--warning)]/25 bg-[var(--warning-tint)]" },
    verifying_payment: { label: "Checking payment", color: "text-[var(--primary)] border-[var(--border)] bg-[var(--surface-alt)]" },
    in_production: { label: "Being made", color: "text-[var(--primary)] border-[var(--border)] bg-[var(--surface-caramel)]" },
    ready_for_pickup: { label: "Ready", color: "text-[var(--success)] border-[var(--success)]/25 bg-[var(--success-tint)]" },
    ready_for_shipment: { label: "Ready", color: "text-[var(--success)] border-[var(--success)]/25 bg-[var(--success-tint)]" },
    in_transit: { label: "In Transit", color: "text-[var(--primary)] border-[var(--border)] bg-[var(--surface-alt)]" },
    completed: { label: "Completed", color: "text-[var(--success)] border-[var(--success)]/25 bg-[var(--success-tint)]" },
    cancelled: { label: "Cancelled", color: "text-[var(--danger)] border-[var(--danger)]/25 bg-[var(--danger-tint)]" },
  };
  if (status === "cancelled") return statusMap.cancelled;
  if (chargeStatus === "rejected") {
    return { label: "Charges declined", color: "text-[var(--danger)] border-[var(--danger)]/25 bg-[var(--danger-tint)]" };
  }
  if (chargeStatus === "pending" && (status === "under_review" || status === "quote_ready")) {
    return statusMap.quote_ready;
  }
  if (chargeStatus === "accepted" && ["under_review", "quote_ready", "awaiting_payment", "verifying_payment"].includes(status)) {
    if (paymentStatus === "pending_verification") return statusMap.verifying_payment;
    if (paymentStatus === "rejected") {
      return { label: "Payment issue", color: "text-[var(--danger)] border-[var(--danger)]/25 bg-[var(--danger-tint)]" };
    }
    if (paymentStatus === "unpaid") return statusMap.awaiting_payment;
    if (paymentStatus === "partially_paid") {
      return { label: "Deposit received", color: "text-[var(--success)] border-[var(--success)]/25 bg-[var(--success-tint)]" };
    }
    if (paymentStatus === "fully_paid") {
      return { label: "Paid in full", color: "text-[var(--success)] border-[var(--success)]/25 bg-[var(--success-tint)]" };
    }
  }
  if (paymentStatus === "rejected") {
    return { label: "Payment issue", color: "text-[var(--danger)] border-[var(--danger)]/25 bg-[var(--danger-tint)]" };
  }
  if (paymentStatus === "pending_verification") return statusMap.verifying_payment;
  if (status === "ready_for_pickup") return { label: "Ready for pickup", color: statusMap.ready_for_pickup.color };
  if (status === "ready_for_shipment") return { label: "Ready to ship", color: statusMap.ready_for_shipment.color };
  return statusMap[status] || { label: status, color: "text-[var(--text-muted)] border-[var(--border)] bg-[var(--surface-alt)]" };
};

type InquiryTracking = {
  stage: string;
  step: number;
  owner: string;
  message: string;
  closed?: boolean;
};

const getInquiryTracking = (
  inquiry: HydratedInquiryType,
  isPaymentDue: boolean,
  isAwaitingQuote: boolean,
): InquiryTracking => {
  if (inquiry.status === "cancelled") {
    return { stage: "Cancelled", step: 0, owner: "Done", message: "This inquiry was cancelled.", closed: true };
  }
  if (inquiry.status === "requested") {
    return { stage: "Request", step: 1, owner: "Workshop", message: "The workshop is reviewing your inquiry." };
  }
  if (inquiry.status === "under_review") {
    if (inquiry.charge_status === "pending") {
      return { stage: "Quote", step: 2, owner: "Action needed", message: "Review and approve the quote to continue." };
    }
    if (inquiry.charge_status === "rejected") {
      return { stage: "Quote", step: 2, owner: "Workshop", message: "Contact the workshop to discuss quote changes." };
    }
    if (inquiry.charge_status === "accepted") {
      if (inquiry.payment_status === "pending_verification") {
        return { stage: "Payment", step: 3, owner: "Workshop", message: "The workshop is verifying your payment." };
      }
      if (inquiry.payment_status === "rejected") {
        return { stage: "Payment", step: 3, owner: "Action needed", message: "Your payment was not verified. Retry payment to continue." };
      }
      if (isPaymentDue && inquiry.payment_status === "unpaid") {
        return { stage: "Payment", step: 3, owner: "Action needed", message: "Your quote is approved. Pay the deposit to start making your furniture." };
      }
      return { stage: "Payment", step: 3, owner: "Workshop", message: "Your payment is confirmed. The workshop will start making your furniture soon." };
    }
    if (isAwaitingQuote) {
      return { stage: "Quote", step: 2, owner: "Workshop", message: "The workshop is preparing your quote." };
    }
  }
  if (inquiry.status === "quote_ready") {
    return { stage: "Quote", step: 2, owner: "Action needed", message: "Review and approve the quote to continue." };
  }
  if (inquiry.status === "awaiting_payment") {
    if (inquiry.payment_status === "pending_verification") {
      return { stage: "Payment", step: 3, owner: "Workshop", message: "The workshop is verifying your payment." };
    }
    if (inquiry.payment_status === "rejected") {
      return { stage: "Payment", step: 3, owner: "Action needed", message: "Your payment was not verified. Retry payment to continue." };
    }
    return isPaymentDue && inquiry.payment_status === "unpaid"
      ? { stage: "Payment", step: 3, owner: "Action needed", message: "Pay the deposit to start making your furniture." }
      : { stage: "Payment", step: 3, owner: "Workshop", message: "Your payment is confirmed. The workshop will start making your furniture soon." };
  }
  if (inquiry.status === "verifying_payment") {
    return { stage: "Payment", step: 3, owner: "Workshop", message: "The workshop is checking your payment." };
  }
  if (inquiry.status === "in_production") {
    return { stage: "Making", step: 4, owner: "Workshop", message: "Your furniture is being made." };
  }
  if (["ready_for_pickup", "ready_for_shipment"].includes(inquiry.status)) {
    if (isPaymentDue) {
      return { stage: "Delivery", step: 5, owner: "Action needed", message: "Your furniture is ready. Pay the balance before pickup or delivery." };
    }
    return { stage: "Delivery", step: 5, owner: "Workshop", message: inquiry.status === "ready_for_pickup" ? "Your furniture is ready for pickup." : "Your furniture is ready to ship." };
  }
  if (inquiry.status === "in_transit") {
    return isPaymentDue
      ? { stage: "Delivery", step: 5, owner: "Action needed", message: "Your furniture is on its way. Pay the remaining balance before completion." }
      : { stage: "Delivery", step: 5, owner: "Delivery update", message: "Your furniture is on its way." };
  }
  if (inquiry.status === "completed") {
    return { stage: "Completed", step: 6, owner: "Done", message: "Your inquiry is complete." };
  }
  return { stage: "Review", step: 1, owner: "Workshop", message: "The workshop is reviewing your inquiry." };
};

export default function InquiryCard({ inquiry, conversation, userId, autoOpen = false }: InquiryCardProps) {
  const [modals, setModals] = useState({ chat: false, detail: false, charges: false, pay: false });

  const { data: paymentSummary, isLoading: paymentsLoading, isFetching: paymentsFetching } = usePaymentsQuery(inquiry.id);

  const liveUnreadCount = useMemo(() => {
    return Number(conversation?.customer_unread_count ?? 0);
  }, [conversation?.customer_unread_count]);

  const toggleModal = (key: keyof typeof modals, val: boolean) => {
    setModals((prev) => ({ ...prev, [key]: val }));
  };

  const anyModalOpen = Object.values(modals).some(Boolean);
  useBodyScrollLock(anyModalOpen);

  const itemsArray = useMemo(() => (inquiry.inquiry_items ?? []) as InquiryItem[], [inquiry.inquiry_items]);
  const firstItem = itemsArray[0];
  const charges = useMemo(() => inquiry.inquiry_charges ?? [], [inquiry.inquiry_charges]);

  const financialData = useMemo(() => {
    const totalPieces = itemsArray.reduce((sum, i) => sum + Number(i?.quantity ?? 0), 0);
    const finalTotal = getInquiryFinalTotal(inquiry);
    const chargesTotal = charges.reduce((total, c) => 
      c?.is_additive ? total + Number(c?.amount ?? 0) : total - Number(c?.amount ?? 0), 0
    );

    const totalPaid = Number(paymentSummary?.totalPaid ?? 0);
    const remaining = Math.max(finalTotal - totalPaid, 0);
    const isAwaitingQuote = inquiry.charge_status === "rejected" ||
      (charges.length === 0 && (inquiry.final_total_price === null || inquiry.final_total_price === undefined));

    let currentPaymentStatus = "unpaid";
    if (
      inquiry.status === "verifying_payment" ||
      paymentSummary?.latestPayment?.status === "pending"
    ) {
      currentPaymentStatus = "pending_verification";
    } else if (
      paymentSummary?.latestPayment?.status === "failed" &&
      remaining > 0
    ) {
      currentPaymentStatus = "rejected";
    } else if (
      paymentSummary?.latestPayment?.status === "cancelled" &&
      remaining > 0
    ) {
      currentPaymentStatus = "rejected";
    } else if (totalPaid > 0) {
      currentPaymentStatus = remaining <= 0 ? "fully_paid" : "partially_paid";
    }

    const isSynchronizing = paymentsLoading || paymentsFetching;

    return { totalPieces, chargesTotal, finalTotal, totalPaid, remaining, isAwaitingQuote, currentPaymentStatus, isSynchronizing };
  }, [inquiry, charges, itemsArray, paymentSummary, paymentsLoading, paymentsFetching]);

  const { canPay, payButtonLabel } = useMemo(() => {
    return {
      canPay:
        inquiryHasPaymentDue(inquiry, financialData.finalTotal, financialData.totalPaid) &&
        !financialData.isSynchronizing &&
        financialData.currentPaymentStatus !== "pending_verification" &&
        financialData.currentPaymentStatus !== "refunded",
      payButtonLabel:
        financialData.currentPaymentStatus === "rejected"
          ? "Retry Payment"
          : financialData.totalPaid > 0
            ? "Pay Remaining Balance"
            : "Pay Deposit",
    };
  }, [inquiry, financialData]);

  const statusUI = formatInquiryStatusUI(
    inquiry.status,
    inquiry.charge_status,
    financialData.currentPaymentStatus
  );
  const tracking = getInquiryTracking(
    { ...inquiry, payment_status: financialData.currentPaymentStatus },
    inquiryHasPaymentDue(inquiry, financialData.finalTotal, financialData.totalPaid) &&
      financialData.currentPaymentStatus !== "pending_verification",
    financialData.isAwaitingQuote,
  );
  const needsQuoteReview = inquiryNeedsQuoteReview(inquiry);
  const isBalanceDueBeforeHandoff =
    canPay &&
    ["ready_for_pickup", "ready_for_shipment", "in_transit"].includes(inquiry.status);
  const statusColor = isBalanceDueBeforeHandoff && financialData.currentPaymentStatus !== "rejected"
    ? "text-[var(--warning)] border-[var(--warning)]/25 bg-[var(--warning-tint)]"
    : statusUI.color;

  const logisticsData = useMemo(() => {
    const method = inquiry.delivery_method?.toLowerCase() || "unassigned";
    const isPickup = method.includes("pickup");
    const addressString = inquiry.shipping_address || inquiry.delivery_address;
    
    return {
      isPickup,
      label: isPickup ? "Pickup" : method === "unassigned" ? "Unassigned" : "Shipping",
      address: isPickup
        ? inquiry.pickup_location || "Workshop pickup location"
        : addressString || "No address configured"
    };
  }, [inquiry]);

  return (
    <>
      <details
        id={`inquiry-${inquiry.id}`}
        open={autoOpen}
        className="group/inquiry w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[0_3px_14px_rgba(59,40,27,0.07)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-[0_10px_26px_rgba(59,40,27,0.12)]"
      >
        <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 sm:px-6 sm:py-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] sm:grid-cols-[minmax(0,1.7fr)_minmax(120px,1fr)_minmax(110px,0.8fr)_16px]">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--warning)]/25 bg-[var(--warning-tint)] px-2.5 py-1 text-[10px] font-semibold tracking-wide text-[var(--warning)]">
                <MessageSquare className="h-3 w-3" aria-hidden="true" />
                Custom request
              </span>
              {liveUnreadCount > 0 && (
                <span
                  key={liveUnreadCount}
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                  aria-label={`${liveUnreadCount} unread admin message${liveUnreadCount === 1 ? "" : "s"}`}
                  className="inline-flex min-h-6 shrink-0 items-center rounded-full border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-[var(--primary)] animate-in fade-in zoom-in-95 duration-300 motion-reduce:animate-none"
                >
                  {liveUnreadCount === 1 ? "New reply" : "New replies"} · {liveUnreadCount}
                </span>
              )}
            </div>
            <p className="mt-2 truncate text-base font-semibold leading-snug text-[var(--text)]">
              {inquiry.inquiry_reference_code || `INQ-${inquiry.id.slice(0, 8).toUpperCase()}`}
            </p>
            <p className="mt-1 truncate text-sm text-[var(--text-muted)]">
              {firstItem?.title || "Custom design inquiry"} · {financialData.totalPieces || 1} item{(financialData.totalPieces || 1) === 1 ? "" : "s"}
            </p>
            <p className="mt-1 truncate text-xs text-[var(--text-muted)] sm:hidden">
              {new Date(inquiry.created_at).toLocaleDateString()}
            </p>
            {(canPay || needsQuoteReview) && (
              <p className="mt-1 truncate text-xs font-semibold text-[var(--warning)] sm:hidden">
                {needsQuoteReview
                  ? "Review quote"
                  : financialData.currentPaymentStatus === "rejected"
                    ? `Retry · ₱${financialData.remaining.toLocaleString()}`
                    : `Balance ₱${financialData.remaining.toLocaleString()}`}
              </p>
            )}
          </div>
          <div className="hidden min-w-0 sm:flex sm:flex-col sm:items-center sm:text-center">
            <span className={`inline-flex rounded-full border px-3 py-1.5 text-[11px] font-semibold ${statusColor}`}>
              {statusUI.label}
            </span>
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">
              {new Date(inquiry.created_at).toLocaleDateString()}
            </p>
          </div>
          <div className="hidden min-w-0 sm:block">
            {isBalanceDueBeforeHandoff ? (
              <>
                <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--warning)]">
                  Due before{" "}
                  {inquiry.status === "ready_for_pickup"
                    ? "pickup"
                    : inquiry.status === "ready_for_shipment"
                      ? "dispatch"
                      : "completion"}
                </p>
                <p className="mt-1 truncate text-base font-semibold tabular-nums text-[var(--warning)]">
                  {financialData.isSynchronizing ? "Updating…" : `₱${financialData.remaining.toLocaleString()}`}
                </p>
              </>
            ) : canPay ? (
              <>
                <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">Balance due</p>
                <p className="mt-1 truncate text-base font-semibold tabular-nums text-[var(--warning)]">
                  {financialData.isSynchronizing ? "Updating…" : `₱${financialData.remaining.toLocaleString()}`}
                </p>
              </>
            ) : !financialData.isAwaitingQuote ? (
              <>
                <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                  {inquiry.charge_status === "accepted" ? "Confirmed total" : "Quote estimate"}
                </p>
                <p className="mt-1 truncate text-base font-semibold tabular-nums text-[var(--text)]">
                  ₱{financialData.finalTotal.toLocaleString()}
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">Quote pending</p>
            )}
          </div>
          <div className="flex items-center gap-2 justify-self-end">
            <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold sm:hidden group-open/inquiry:hidden ${statusColor}`}>
              {statusUI.label}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-open/inquiry:rotate-180" aria-hidden="true" />
          </div>

          <div className="col-span-full space-y-4 border-t border-[var(--border)] pt-4">
            <ProgressBar currentStep={tracking.step} closed={tracking.closed} />
            <div className="space-y-2 text-sm leading-relaxed">
              <p className="text-[var(--text)]">
                <span className="mr-1.5 font-semibold text-[var(--primary)]">
                  Status:
                </span>
                {statusUI.label}
              </p>
              <p className="text-[var(--text-muted)]">
                <span className="mr-1.5 font-semibold text-[var(--primary)]">
                  Next step:
                </span>
                {getInquiryNextStep(
                  { ...inquiry, payment_status: financialData.currentPaymentStatus },
                  {
                    canPay,
                    hasQuoteToReview: needsQuoteReview,
                    isAwaitingQuote: financialData.isAwaitingQuote,
                  },
                )}
              </p>
              {isBalanceDueBeforeHandoff && (
                <div
                  aria-live="polite"
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--warning)]/25 bg-[var(--warning-tint)] px-4 py-3"
                >
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--warning)]">
                      Balance due before{" "}
                      {inquiry.status === "ready_for_pickup"
                        ? "pickup"
                        : inquiry.status === "ready_for_shipment"
                          ? "dispatch"
                          : "inquiry completion"}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {inquiry.status === "ready_for_pickup"
                        ? "Pay before pickup."
                        : inquiry.status === "ready_for_shipment"
                          ? "Pay before your order is dispatched."
                          : "Pay before confirming completion."}
                    </p>
                  </div>
                  <span className="shrink-0 text-base font-semibold tabular-nums text-[var(--warning)]">
                    ₱{financialData.remaining.toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          </div>
        </summary>
        <div className="border-t border-[var(--border)] p-3 sm:p-5">
      <div className="relative flex w-full flex-col gap-4 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm sm:p-5">
        <div className="absolute inset-x-0 top-0 h-px bg-[var(--border)]" />

        <section className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <div className="grid grid-cols-3 divide-x divide-[var(--border)]">
            <FinStat
              label={inquiry.charge_status === "accepted" ? "Confirmed" : "Estimate"}
              value={financialData.isAwaitingQuote ? "—" : `₱${financialData.finalTotal.toLocaleString()}`}
              color="text-[var(--primary)] text-xs font-bold"
            />
            <FinStat
              label="Paid"
              value={financialData.isSynchronizing ? "…" : `₱${financialData.totalPaid.toLocaleString()}`}
              color="text-[var(--success)] text-xs font-bold"
            />
            <FinStat
              label="Balance"
              value={financialData.isSynchronizing ? "…" : financialData.isAwaitingQuote ? "—" : `₱${financialData.remaining.toLocaleString()}`}
              color={financialData.remaining > 0 && !financialData.isAwaitingQuote ? "text-[var(--warning)] font-bold" : "text-[var(--success)]"}
            />
          </div>

          <div className="flex justify-end border-t border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-xs">
            <span className="max-w-full truncate text-[var(--text-muted)]">
              {inquiry.charge_status === "rejected"
                ? "Declined charges: "
                : inquiry.charge_status === "pending"
                  ? "Proposed charges: "
                  : "Adjustments: "}
              {financialData.chargesTotal >= 0 ? "+" : ""}₱{financialData.chargesTotal.toLocaleString()}
            </span>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-4">
          <div className="flex min-w-0 items-start gap-2.5 text-sm">
            <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
            <span className="w-24 shrink-0 text-xs font-semibold text-[var(--text-muted)]">Specifications</span>
            <span className="min-w-0 flex-1 break-words leading-relaxed text-[var(--text)]" title={firstItem?.description || "No specifications attached."}>
              {firstItem?.description || "No specifications attached."}
            </span>
          </div>

          <div className="border-t border-[var(--border)] pt-3">
            <div className="flex items-center justify-between gap-2 text-sm">
              <div className="flex items-center gap-2 text-[var(--text-muted)]">
                {logisticsData.isPickup ? <Package className="h-3.5 w-3.5 text-[var(--success)]" /> : <Truck className="h-3.5 w-3.5 text-[var(--primary)]" />}
                <span className="text-xs font-semibold">Delivery</span>
              </div>
              <span className="rounded-md bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text)]">
                {logisticsData.label}
              </span>
            </div>
            <div className="mt-3 flex items-start gap-2 border-t border-[var(--border)] pt-3 text-sm text-[var(--text-muted)]">
              <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-[var(--primary)]" />
              <p className="min-w-0 flex-1 break-words text-sm leading-relaxed text-[var(--text-muted)]" title={logisticsData.address}>
                {logisticsData.address}
              </p>
            </div>
          </div>
        </section>

        {/* BOTTOM ACTION LAYOUT GRID */}
        <div className="mt-auto flex flex-col gap-3 border-t border-[var(--border)] pt-4">
          <div className="flex justify-end border-b border-[var(--border)] pb-3">
            <button
              type="button"
              onClick={() => toggleModal("charges", true)}
              className="rounded text-xs font-semibold text-[var(--primary)] underline underline-offset-2 hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              View pricing →
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => toggleModal("detail", true)}
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--surface-alt)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              View inquiry
            </button>
            <button
              type="button"
              onClick={() => toggleModal("chat", true)}
              aria-label={liveUnreadCount > 0
                ? `View ${liveUnreadCount} unread admin message${liveUnreadCount === 1 ? "" : "s"}`
                : "Message workshop"}
              className={`relative flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--primary-foreground)] transition hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                liveUnreadCount > 0 ? "border-2 border-[var(--accent)] shadow-md" : ""
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>
                {liveUnreadCount > 0
                  ? "View admin reply"
                  : inquiry.charge_status === "rejected"
                    ? "Discuss quote"
                    : "Message workshop"}
              </span>
            </button>
          </div>

          <div className="flex w-full items-end border-t border-[var(--border)] pt-3">
            {needsQuoteReview ? (
              <button
                type="button"
                onClick={() => toggleModal("charges", true)}
                className="h-11 w-full rounded-xl bg-[var(--warning)] px-4 text-sm font-semibold text-[var(--primary-foreground)] shadow-sm transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                Review quote
              </button>
            ) : inquiry.charge_status === "rejected" ? (
              <button
                type="button"
                onClick={() => toggleModal("chat", true)}
                className="h-11 w-full rounded-xl border border-[var(--warning)]/25 bg-[var(--warning-tint)] px-4 text-sm font-semibold text-[var(--warning)] transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                Discuss quote with workshop
              </button>
            ) : financialData.isSynchronizing ? (
              <button
                disabled
                className="h-11 w-full cursor-not-allowed select-none rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-4 text-sm font-semibold text-[var(--text-muted)]"
              >
                Loading payment details...
              </button>
            ) : canPay ? (
              <button
                type="button"
                onClick={() => toggleModal("pay", true)}
                className="h-11 w-full rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)] shadow-sm transition hover:bg-[var(--primary-hover)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                {payButtonLabel}
              </button>
            ) : (
              <button
                disabled
                className="h-11 w-full cursor-not-allowed select-none rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-4 text-sm font-semibold text-[var(--text-muted)]"
              >
                {inquiry.status === "cancelled"
                  ? "Inquiry Cancelled"
                  : financialData.currentPaymentStatus === "fully_paid"
                    ? "Paid In Full"
                    : inquiry.charge_status === "rejected"
                      ? "Waiting for revised quote"
                      : financialData.currentPaymentStatus === "pending_verification"
                        ? "Checking payment"
                        : financialData.isAwaitingQuote
                          ? "Waiting for quote"
                          : "Waiting for quote approval"}
              </button>
            )}
          </div>
        </div>
      </div>
        </div>
      </details>

      {/* PORTAL MODALS SYSTEM */}
      {modals.detail && (
        <InquiryFullDetailModal
          open={modals.detail}
          onClose={() => toggleModal("detail", false)}
          inquiry={inquiry}
          inquiry_items={itemsArray.map(item => ({
            ...item,
            updated_at: (item as any).updated_at || inquiry.created_at
          }))}
        />
      )}
      {modals.chat && (
        <ChatModal
          open={modals.chat}
          onClose={() => toggleModal("chat", false)}
          context={{ type: "inquiry", data: inquiry }}
          currentUserId={userId}
          senderType="customer"
        />
      )}
      {modals.charges && (
        <UserInquiryChargesModal
          isOpen={modals.charges}
          onClose={() => toggleModal("charges", false)}
          inquiryId={inquiry.id}
          userId={userId}
        />
      )}
      {modals.pay && (
        <PayModal
          open={modals.pay}
          onClose={() => toggleModal("pay", false)}
          inquiry={{
            id: inquiry.id,
            user_id: userId,
            inquiry_reference_code: inquiry.inquiry_reference_code || inquiry.id.slice(0, 8).toUpperCase(),
            customer_name: "Workshop Client",
            delivery_method: inquiry.delivery_method || "Custom Delivery Arrangement"
          }}
          totalAmount={financialData.finalTotal}
        />
      )}
    </>
  );
}

/* ── SCANNABLE PROGRESS TIMELINE TRACKER ── */
function ProgressBar({ currentStep, closed = false }: { currentStep: number; closed?: boolean }) {
  const steps = [
    { key: "review", label: "Review" },
    { key: "quote", label: "Quote" },
    { key: "payment", label: "Payment" },
    { key: "making", label: "Making" },
    { key: "delivery", label: "Delivery" },
    { key: "completed", label: "Done" }
  ];
  const idx = Math.max(0, Math.min(steps.length - 1, currentStep - 1));

  return (
    <div
      role="group"
      aria-label={closed ? "Inquiry cancelled" : `Inquiry progress: ${steps[idx].label}`}
      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-1 py-1"
    >
      {closed ? (
        <p className="py-2 text-center text-[10px] font-bold uppercase tracking-wider text-[var(--danger)]">
          Inquiry cancelled
        </p>
      ) : (
        <>
          <div className="flex items-center justify-between w-full px-2 pt-1">
            {steps.map((step, i) => (
              <div key={step.key} className="flex items-center flex-1 last:flex-none">
                <div className={`h-2 w-2 rounded-full transition-all duration-300 ${i <= idx ? "bg-[var(--primary)]" : "bg-[var(--border)]"}`} />
                {i < steps.length - 1 && (
                  <div className={`mx-1 h-px flex-1 ${i < idx ? "bg-[var(--primary)]/60" : "bg-[var(--border)]"}`} />
                )}
              </div>
            ))}
          </div>
          <div className="mt-2 flex w-full items-center justify-between px-0.5 text-[9px] font-semibold tracking-tight text-[var(--text-muted)]">
            {steps.map((step, i) => (
              <span
                key={step.key}
                aria-current={i === idx ? "step" : undefined}
                className={`w-10 text-center ${i <= idx ? "text-[var(--primary)]" : "text-[var(--text-muted)]"}`}
              >
                {step.label}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function FinStat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="flex flex-col items-center py-1.5 px-1 text-center justify-center min-w-0">
      <p className="mb-1 w-full truncate px-0.5 text-[10px] font-medium text-[var(--text-muted)]">{label}</p>
      <p className={`font-mono tabular-nums truncate w-full px-0.5 ${color}`}>{value}</p>
    </div>
  );
}