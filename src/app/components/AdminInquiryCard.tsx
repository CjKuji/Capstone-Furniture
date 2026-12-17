"use client";

import React, { useMemo, useState } from "react";
import { 
  MessageSquare, 
  Layers, 
  User, 
  Truck, 
  MapPin, 
  Package,
  ChevronDown,
} from "lucide-react";

// Components & Modals
import ChatModal from "@/app/components/chat/ChatModal";
import InquiryFullDetailModal from "@/app/components/InquiryFullDetailModal"; 
import AdminInquiryCharges from "@/app/components/AdminInquiryCharges"; 
import { InquiryActionButtons, type SynchronizedInquiryStatus } from "@/app/components/InquiryActionButton";

// Hooks & Utilities
import { supabase } from "@/lib/supabase";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { AdminInquiryComposite } from "@/hooks/useAdminInquiry";
import { usePaymentsQuery } from "@/hooks/useFetchPayments"; 

type AdminInquiryCardProps = {
  inquiry: AdminInquiryComposite;
  conversation: {
    id: string;
    admin_unread_count: number;
    customer_unread_count: number;
  } | null;
  adminId: string;
};

/* ── ADMINISTRATIVE WORKFLOW MATRIX MESSAGE GENERATOR ── */
const getAdminInquiryMessage = (
  inquiry: AdminInquiryComposite, 
  paymentStatus: "unpaid" | "partially_paid" | "fully_paid" | string,
  resolvedChargeStatus: string
): string => {
  if (!inquiry) return "Loading data.";
  
  const normalizedStatus = inquiry.status?.toLowerCase().trim() || "";
  const normalizedPaymentStatus = paymentStatus?.toLowerCase().trim() || "unpaid";

  if (normalizedStatus === "cancelled") return "This inquiry has been cancelled.";
  if (normalizedStatus === "requested") return "New request received. Review specs and accept to start the design step.";
  if (
    normalizedPaymentStatus === "rejected" &&
    ["ready_for_pickup", "ready_for_shipment", "in_transit", "shipped"].includes(normalizedStatus)
  ) {
    return "The latest payment was not verified. Follow up with the customer and collect the remaining balance before handoff or completion.";
  }
  
  if (normalizedStatus === "under_review") {
    if (resolvedChargeStatus === "none" || !resolvedChargeStatus) {
      return "Quote needed. Review details and use Build Invoice Plan to submit pricing.";
    }
    if (resolvedChargeStatus === "pending") {
      return "Quote sent. Waiting for the client to review and approve pricing.";
    }
    if (resolvedChargeStatus === "rejected") {
      return "Quote rejected. Review chat with client for required layout adjustments.";
    }
    if (resolvedChargeStatus === "accepted") {
      if (normalizedPaymentStatus === "pending_verification") {
        return "Payment is being verified. Review the submitted payment before starting production.";
      }
      if (normalizedPaymentStatus === "rejected") {
        return "The latest payment was not verified. Ask the customer to retry before advancing the inquiry.";
      }
      if (normalizedPaymentStatus === "partially_paid" || normalizedPaymentStatus === "fully_paid") {
        return "Quote approved and payment verified. Ready to send to production.";
      }
      return "Quote approved. Waiting for the client to submit payment before production.";
    }
  }
  
  if (normalizedStatus === "verifying_payment") {
    return "Review the submitted payment before starting production.";
  }
  if (normalizedPaymentStatus === "pending_verification") {
    return "A payment is being verified. Hold handoff or completion until its status is confirmed.";
  }

  if (normalizedStatus === "in_production") {
    return "Item is currently on the workshop floor in active production.";
  }
  
  if (["ready_for_pickup", "ready_for_shipment"].includes(normalizedStatus)) {
    return normalizedPaymentStatus !== "fully_paid" 
      ? "Production complete but final balance is due. Hold release until paid." 
      : "Paid in full. Cleared for customer release or courier handoff.";
  }
  
  if (normalizedStatus === "in_transit" || normalizedStatus === "shipped") {
    return normalizedPaymentStatus !== "fully_paid"
      ? "Package is in transit. Collect the remaining balance before marking the inquiry complete."
      : "Package has been dispatched and is currently in transit.";
  }
  
  if (normalizedStatus === "completed") {
    return "Order fulfilled and closed out.";
  }

  return "Review project state records.";
};

/* ── STATUS CHIP DESCRIPTOR FORMATTING ── */
const formatInquiryStatusUI = (
  status: SynchronizedInquiryStatus,
  chargeStatus: string,
  paymentStatus: string
) => {
  const normalizedStatus = status?.toLowerCase().trim() || "";
  const normalizedCharge = chargeStatus?.toLowerCase().trim() || "";
  const normalizedPayment = paymentStatus?.toLowerCase().trim() || "unpaid";

  if (normalizedStatus === "requested") {
    return { label: "NEW REQUEST", color: "text-[var(--primary)] border-[var(--border)] bg-[var(--surface-alt)]" };
  }
  if (normalizedStatus === "under_review") {
    if (normalizedCharge === "" || normalizedCharge === "none") return { label: "NEED QUOTE", color: "text-[var(--danger)] border-[var(--danger)]/25 bg-[var(--danger-tint)]" };
    if (normalizedCharge === "pending") return { label: "QUOTE SENT", color: "text-[var(--warning)] border-[var(--warning)]/25 bg-[var(--warning-tint)]" };
    if (normalizedCharge === "rejected") return { label: "REJECTED QUOTE", color: "text-[var(--danger)] border-[var(--danger)]/25 bg-[var(--danger-tint)]" };
    if (normalizedCharge === "accepted") {
      if (normalizedPayment === "pending_verification") return { label: "VERIFYING PAYMENT", color: "text-[var(--warning)] border-[var(--warning)]/25 bg-[var(--warning-tint)]" };
      if (normalizedPayment === "rejected") return { label: "PAYMENT ISSUE", color: "text-[var(--danger)] border-[var(--danger)]/25 bg-[var(--danger-tint)]" };
      if (normalizedPayment === "unpaid") return { label: "PAYMENT NEEDED", color: "text-[var(--warning)] border-[var(--warning)]/25 bg-[var(--warning-tint)]" };
      if (normalizedPayment === "partially_paid") return { label: "DEPOSIT RECEIVED", color: "text-[var(--success)] border-[var(--success)]/25 bg-[var(--success-tint)]" };
      if (normalizedPayment === "fully_paid") return { label: "PAID IN FULL", color: "text-[var(--success)] border-[var(--success)]/25 bg-[var(--success-tint)]" };
      return { label: "QUOTE APPROVED", color: "text-[var(--success)] border-[var(--success)]/25 bg-[var(--success-tint)]" };
    }
  }
  if (normalizedStatus !== "cancelled" && normalizedPayment === "pending_verification") {
    return { label: "VERIFYING PAYMENT", color: "text-[var(--warning)] border-[var(--warning)]/25 bg-[var(--warning-tint)]" };
  }
  if (normalizedStatus !== "cancelled" && normalizedPayment === "rejected") {
    return { label: "PAYMENT ISSUE", color: "text-[var(--danger)] border-[var(--danger)]/25 bg-[var(--danger-tint)]" };
  }
  if (normalizedStatus === "verifying_payment") {
    return { label: "VERIFYING PAYMENT", color: "text-[var(--primary)] border-[var(--border)] bg-[var(--surface-alt)]" };
  }
  if (normalizedStatus === "in_production") {
    return { label: "IN PRODUCTION", color: "text-[var(--warning)] border-[var(--warning)]/25 bg-[var(--warning-tint)]" };
  }
  if (normalizedStatus === "ready_for_pickup") {
    return { label: "READY PICKUP", color: "text-[var(--success)] border-[var(--success)]/25 bg-[var(--success-tint)]" };
  }
  if (normalizedStatus === "ready_for_shipment") {
    return { label: "READY SHIP", color: "text-[var(--success)] border-[var(--success)]/25 bg-[var(--success-tint)]" };
  }
  if (normalizedStatus === "in_transit" || normalizedStatus === "shipped") {
    return { label: "IN TRANSIT", color: "text-[var(--primary)] border-[var(--border)] bg-[var(--surface-alt)]" };
  }
  if (normalizedStatus === "completed") {
    return { label: "COMPLETED", color: "text-[var(--success)] border-[var(--success)]/25 bg-[var(--success-tint)]" };
  }
  if (normalizedStatus === "cancelled") {
    return { label: "CANCELLED", color: "text-[var(--danger)] border-[var(--danger)]/25 bg-[var(--danger-tint)]" };
  }
  return { label: status.toUpperCase(), color: "text-[var(--text-muted)] border-[var(--border)] bg-[var(--surface-alt)]" };
};

export default function AdminInquiryCard({ inquiry, conversation, adminId }: AdminInquiryCardProps) {
  const [modals, setModals] = useState({ chat: false, detail: false, charges: false });
  const chatCustomerName = [
    inquiry.profiles?.first_name,
    inquiry.profiles?.last_name,
  ].filter(Boolean).join(" ").trim() || "Customer";

  // TanStack asynchronous hook handling
  const { data: paymentSummary, isLoading: paymentsLoading, isFetching: paymentsFetching } = usePaymentsQuery(inquiry.id);

  const liveUnreadCount = useMemo(() => {
    return Number(conversation?.admin_unread_count ?? 0);
  }, [conversation?.admin_unread_count]);

  const toggleModal = (key: keyof typeof modals, val: boolean) => {
    setModals((prev) => ({ ...prev, [key]: val }));
  };

  const anyModalOpen = Object.values(modals).some(Boolean);
  useBodyScrollLock(anyModalOpen);

  const itemsArray = useMemo(() => inquiry.inquiry_items ?? [], [inquiry.inquiry_items]);
  const firstItem = itemsArray[0];
  const charges = useMemo(() => inquiry.inquiry_charges ?? [], [inquiry.inquiry_charges]);

  /* ── SELF-HEALING FINANCIAL INFERENCE LAYER ── */
  const explicitChargeStatus = useMemo(() => {
    if (!inquiry) return "";
    
    const statusField = inquiry.charge_status?.toString().toLowerCase().trim();
    if (statusField && statusField !== "null" && statusField !== "undefined" && statusField !== "") {
      return statusField;
    }

    const totalPaid = Number(paymentSummary?.totalPaid ?? (paymentSummary as any)?.amount_paid ?? 0);
    if (totalPaid > 0) {
      return "accepted";
    }

    if (charges && charges.length > 0) {
      return "pending";
    }

    return "none";
  }, [inquiry, charges, paymentSummary]);

  const financialData = useMemo(() => {
    const totalPieces = itemsArray.reduce((sum: number, i: any) => sum + Number(i?.quantity ?? 0), 0);
    const chargesTotal = charges.reduce((total: number, c: any) => 
      c?.is_additive ? total + Number(c?.amount ?? 0) : total - Number(c?.amount ?? 0), 0
    );
    const finalTotal = explicitChargeStatus === "accepted" &&
      inquiry.final_total_price !== null &&
      inquiry.final_total_price !== undefined
      ? Number(inquiry.final_total_price)
      : chargesTotal;

    const totalPaid = Number(paymentSummary?.totalPaid ?? (paymentSummary as any)?.amount_paid ?? 0);
    const remaining = Math.max(finalTotal - totalPaid, 0);
    const isAwaitingQuote = explicitChargeStatus === "rejected" ||
      (charges.length === 0 && (inquiry.final_total_price === null || inquiry.final_total_price === undefined));

    let currentPaymentStatus = "unpaid";
    if (inquiry.status === "verifying_payment" || paymentSummary?.latestPayment?.status === "pending") {
      currentPaymentStatus = "pending_verification";
    } else if (
      ["failed", "cancelled"].includes(paymentSummary?.latestPayment?.status ?? "") &&
      remaining > 0
    ) {
      currentPaymentStatus = "rejected";
    } else if (totalPaid > 0) {
      currentPaymentStatus = remaining <= 0 ? "fully_paid" : "partially_paid";
    }

    const isSynchronizing = paymentsLoading || paymentsFetching;

    return { totalPieces, chargesTotal, finalTotal, totalPaid, remaining, isAwaitingQuote, currentPaymentStatus, isSynchronizing };
  }, [inquiry.final_total_price, inquiry.status, explicitChargeStatus, charges, itemsArray, paymentSummary, paymentsLoading, paymentsFetching]);

  const clientIdentifier = useMemo(() => {
    return inquiry.profiles?.first_name 
      ? `${inquiry.profiles.first_name} ${inquiry.profiles.last_name || ""}` 
      : inquiry.profiles?.email || "Anonymous Client";
  }, [inquiry.profiles]);

  const isReadOnlyStatus = useMemo(() => {
    const normalizedStatus = inquiry.status?.toLowerCase().trim() || "";
    return normalizedStatus !== "under_review" || explicitChargeStatus === "accepted";
  }, [inquiry.status, explicitChargeStatus]);

  const statusUI = formatInquiryStatusUI(inquiry.status, explicitChargeStatus, financialData.currentPaymentStatus);
  const isPaymentDue = explicitChargeStatus === "accepted" &&
    financialData.finalTotal > 0 &&
    financialData.remaining > 0 &&
    financialData.currentPaymentStatus !== "pending_verification" &&
    inquiry.status !== "cancelled";
  const isBalanceDueBeforeHandoff =
    isPaymentDue &&
    ["ready_for_pickup", "ready_for_shipment", "in_transit", "shipped"].includes(inquiry.status);
  const statusColor = isBalanceDueBeforeHandoff && financialData.currentPaymentStatus !== "rejected"
    ? "text-[var(--warning)] border-[var(--warning)]/25 bg-[var(--warning-tint)]"
    : statusUI.color;
  const chargeStatusColor = explicitChargeStatus === "accepted"
    ? "border-[var(--success)]/25 bg-[var(--success-tint)] text-[var(--success)]"
    : explicitChargeStatus === "rejected"
      ? "border-[var(--danger)]/25 bg-[var(--danger-tint)] text-[var(--danger)]"
      : explicitChargeStatus === "pending"
        ? "border-[var(--warning)]/25 bg-[var(--warning-tint)] text-[var(--warning)]"
        : "border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)]";
  const chargeStatusLabel = explicitChargeStatus === "accepted"
    ? "Customer approved"
    : explicitChargeStatus === "rejected"
      ? "Customer declined"
      : explicitChargeStatus === "pending"
        ? charges.length > 0 ? "Awaiting customer" : "Pricing in progress"
        : charges.length > 0 ? "Draft quote" : "Not quoted";
  const needsAdminAttention = inquiry.status === "requested" ||
    (inquiry.status === "under_review" && ["none", "rejected"].includes(explicitChargeStatus)) ||
    inquiry.status === "verifying_payment" ||
    financialData.currentPaymentStatus === "rejected" ||
    (["ready_for_pickup", "ready_for_shipment", "in_transit", "shipped"].includes(inquiry.status) && financialData.remaining > 0);

  const logisticsData = useMemo(() => {
    const method = inquiry.delivery_method?.toLowerCase() || "unassigned";
    const isPickup = method.includes("pickup");
    const addressString = inquiry.shipping_address || inquiry.delivery_address;
    
    return {
      isPickup,
      label: isPickup ? "Pickup" : method === "unassigned" ? "Unassigned" : "Shipping",
      address: isPickup ? inquiry.pickup_location || "Workshop pickup location" : addressString || "No address configured"
    };
  }, [inquiry]);

  return (
    <>
      <details className="admin-inquiry-card group/admin-inquiry w-full overflow-hidden rounded-2xl border transition-all duration-200 ease-out hover:-translate-y-0.5">
        <summary aria-label="Toggle inquiry details" className="relative grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] sm:grid-cols-[minmax(0,1.7fr)_minmax(120px,1fr)_minmax(110px,0.8fr)_16px] sm:px-6 sm:py-5">
          <div className="min-w-0">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-1 text-[10px] font-semibold tracking-wide text-[var(--primary)]">
                <MessageSquare className="h-3 w-3" aria-hidden="true" />
                Custom request
              </span>
              {liveUnreadCount > 0 && (
                <span
                  key={liveUnreadCount}
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                  aria-label={`${liveUnreadCount} unread customer message${liveUnreadCount === 1 ? "" : "s"}`}
                  className="inline-flex min-h-6 shrink-0 items-center rounded-full border border-[var(--success)]/25 bg-[var(--success-tint)] px-2.5 py-1 text-[10px] font-semibold tracking-wide text-[var(--success)]"
                >
                  {liveUnreadCount === 1 ? "Unread message" : "Unread messages"} · {liveUnreadCount}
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
            {(isPaymentDue || needsAdminAttention) && (
              <p className="mt-1 truncate text-xs font-semibold text-[var(--warning)] sm:hidden">
                {financialData.currentPaymentStatus === "pending_verification"
                  ? "Payment verification"
                  : financialData.currentPaymentStatus === "rejected"
                    ? "Payment retry needed"
                    : isBalanceDueBeforeHandoff
                      ? `Due before handoff · ₱${financialData.remaining.toLocaleString()}`
                      : isPaymentDue
                        ? `Balance ₱${financialData.remaining.toLocaleString()}`
                        : "Needs attention"}
              </p>
            )}
          </div>

          <div className="hidden min-w-0 flex-col items-center text-center sm:flex">
            <span className={`inline-flex rounded-full border px-3 py-1.5 text-[11px] font-semibold ${statusColor}`}>
              {statusUI.label}
            </span>
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">
              {new Date(inquiry.created_at).toLocaleDateString()}
            </p>
          </div>

          <div className="hidden min-w-0 sm:block">
            {isPaymentDue ? (
              <>
                <p className={`text-[11px] font-medium uppercase tracking-wide ${isBalanceDueBeforeHandoff ? "text-[var(--warning)]" : "text-[var(--text-muted)]"}`}>
                  {isBalanceDueBeforeHandoff
                    ? `Due before ${inquiry.status === "ready_for_pickup" ? "pickup" : inquiry.status === "ready_for_shipment" ? "dispatch" : "completion"}`
                    : "Balance due"}
                </p>
                <p className="mt-1 truncate text-base font-semibold tabular-nums text-[var(--warning)]">
                  {financialData.isSynchronizing ? "Updating…" : `₱${financialData.remaining.toLocaleString()}`}
                </p>
              </>
            ) : !financialData.isAwaitingQuote ? (
              <>
                <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">Quoted total</p>
                <p className="mt-1 truncate text-base font-semibold tabular-nums text-[var(--text)]">
                  ₱{financialData.finalTotal.toLocaleString()}
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">Quote pending</p>
            )}
          </div>

          <div className="flex items-center gap-2 justify-self-end">
            <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold sm:hidden group-open/admin-inquiry:hidden ${statusColor}`}>
              {statusUI.label}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-open/admin-inquiry:rotate-180" aria-hidden="true" />
          </div>

          <div className="col-span-full space-y-4 border-t border-[var(--border)] pt-4">
            <ProgressBar status={inquiry.status} chargeStatus={explicitChargeStatus} />
            <div className="space-y-2 text-sm leading-relaxed">
              <p className="text-[var(--text)]">
                <span className="mr-1.5 font-semibold text-[var(--primary)]">
                  Status:
                </span>
                {statusUI.label}
              </p>
              <p className={needsAdminAttention ? "text-[var(--warning)]" : "text-[var(--text-muted)]"}>
                <span className={`mr-1.5 font-semibold ${needsAdminAttention ? "text-[var(--warning)]" : "text-[var(--primary)]"}`}>
                  Next step:
                </span>
                {getAdminInquiryMessage(inquiry, financialData.currentPaymentStatus, explicitChargeStatus)}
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
                      Confirm payment before the handoff or completion action.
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
            <section className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
              <div className="grid grid-cols-3 divide-x divide-[var(--border)]">
                <FinStat
                  label="Quote total"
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
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-xs">
                <span className="max-w-full truncate text-[var(--text-muted)]">
                  {financialData.chargesTotal >= 0 ? "+" : ""}₱{financialData.chargesTotal.toLocaleString()} adjustments
                </span>
              </div>
            </section>

            <section className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-4 text-sm">
              <div className="flex min-w-0 items-start gap-2">
                <User className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                <span className="mt-0.5 w-20 shrink-0 text-xs font-semibold text-[var(--text-muted)]">Customer</span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold text-[var(--text)]">{clientIdentifier}</span>
                  {inquiry.phone_number && <span className="mt-1 text-xs text-[var(--text-muted)]">{inquiry.phone_number}</span>}
                </div>
              </div>
              <div className="flex min-w-0 items-center gap-2 border-t border-[var(--border)] pt-3">
                <Layers className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                <span className="w-20 shrink-0 text-xs font-semibold text-[var(--text-muted)]">Design</span>
                <span className="min-w-0 flex-1 truncate font-medium text-[var(--text)]">{firstItem?.title || "Custom design inquiry"}</span>
                <span className="shrink-0 rounded-md bg-[var(--surface)] px-2 py-1 text-xs font-semibold text-[var(--primary)]">×{financialData.totalPieces || 1}</span>
              </div>
              {firstItem?.description && (
                <p className="border-t border-[var(--border)] pt-3 text-sm leading-relaxed text-[var(--text-muted)]">
                  {firstItem.description}
                </p>
              )}
              <div className="border-t border-[var(--border)] pt-3">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2 text-[var(--text-muted)]">
                    {logisticsData.isPickup
                      ? <Package className="h-3.5 w-3.5 text-[var(--success)]" />
                      : <Truck className="h-3.5 w-3.5 text-[var(--primary)]" />}
                    <span className="text-xs font-semibold">Delivery</span>
                  </div>
                  <span className="rounded-md bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text)]">
                    {logisticsData.label}
                  </span>
                </div>
                <div className="mt-3 flex items-start gap-2 border-t border-[var(--border)] pt-3 text-sm">
                  <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-[var(--primary)]" />
                  <p className="min-w-0 flex-1 break-words text-sm leading-relaxed text-[var(--text-muted)]" title={logisticsData.address}>
                    {logisticsData.address}
                  </p>
                </div>
              </div>
            </section>

            <div className="mt-auto flex flex-col gap-3 pt-1">
              <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] pb-3 pt-4">
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    Pricing &amp; charges ({charges.length})
                  </span>
                  <span className={`self-start rounded-md border px-2 py-1 text-[10px] font-semibold ${chargeStatusColor}`}>
                    {chargeStatusLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => toggleModal("charges", true)}
                  className="rounded text-xs font-semibold text-[var(--primary)] transition-colors hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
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
                  className="relative flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--primary-foreground)] transition hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Chat</span>
                  {liveUnreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--surface)] bg-[var(--danger)] text-[9px] font-semibold text-[var(--primary-foreground)]">
                      {liveUnreadCount}
                    </span>
                  )}
                </button>
              </div>

              <div className="flex w-full items-end border-t border-[var(--border)] pt-3">
                {financialData.isSynchronizing && explicitChargeStatus === "accepted" ? (
                  <button disabled className="h-11 w-full cursor-not-allowed select-none rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-4 text-sm font-semibold text-[var(--text-muted)]">
                    Loading payment details...
                  </button>
                ) : (
                  <InquiryActionButtons
                    inquiry={{
                      id: inquiry.id,
                      status: inquiry.status,
                      charge_status: explicitChargeStatus,
                      inquiry_charges: charges,
                      delivery_method: inquiry.delivery_method,
                      payment_status: financialData.currentPaymentStatus
                    }}
                    supabaseClient={supabase}
                    currentAdminId={adminId}
                    onOpenQuote={() => toggleModal("charges", true)}
                  />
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
          adminTheme
          inquiry_items={itemsArray.map((item: any) => ({
            ...item,
            updated_at: item.updated_at || inquiry.created_at
          }))} 
        />
      )}

      {modals.charges && (
        <AdminInquiryCharges 
          open={modals.charges}
          onClose={() => toggleModal("charges", false)}
          inquiryId={inquiry.id}
          adminId={adminId}
          inquiryStatus={inquiry.status}
          chargeStatus={explicitChargeStatus}
          readOnly={isReadOnlyStatus}
        />
      )}

      {modals.chat && (
        <ChatModal 
          open={modals.chat} 
          onClose={() => toggleModal("chat", false)} 
          context={{ type: "inquiry", data: inquiry }} 
          currentUserId={adminId} 
          senderType="admin" 
          customerName={chatCustomerName}
        />
      )}
    </>
  );
}

/* ── SCANNABLE PROGRESS TIMELINE TRACKER ── */
function ProgressBar({
  status,
  chargeStatus,
}: {
  status: SynchronizedInquiryStatus;
  chargeStatus: string;
}) {
  const steps = [
    { key: "review", label: "Review" },
    { key: "quote", label: "Quote" },
    { key: "payment", label: "Payment" },
    { key: "making", label: "Making" },
    { key: "delivery", label: "Delivery" },
    { key: "completed", label: "Done" },
  ];
  
  const normalizedStatus = status?.toLowerCase().trim() || "";
  let currentStep = 1;
  if (normalizedStatus === "cancelled") currentStep = 0;
  else if (normalizedStatus === "requested") currentStep = 1;
  else if (normalizedStatus === "under_review") currentStep = chargeStatus === "accepted" ? 3 : 2;
  else if (normalizedStatus === "verifying_payment") currentStep = 3;
  else if (normalizedStatus === "in_production") currentStep = 4;
  else if (["ready_for_pickup", "ready_for_shipment", "in_transit", "shipped"].includes(normalizedStatus)) currentStep = 5;
  else if (normalizedStatus === "completed") currentStep = 6;
  const idx = Math.max(0, currentStep - 1);

  return (
    <div className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-1 py-1">
      {normalizedStatus === "cancelled" ? (
        <p className="py-2 text-center text-[10px] font-bold uppercase tracking-wider text-[var(--danger)]">
          Inquiry cancelled
        </p>
      ) : (
        <>
          <div aria-label="Inquiry progress" className="flex w-full items-center justify-between px-2 pt-1">
            {steps.map((step, i) => (
              <div key={step.key} className="flex flex-1 items-center last:flex-none">
                <div className={`h-2 w-2 rounded-full transition-all duration-300 ${i <= idx ? "bg-[var(--primary)]" : "bg-[var(--border)]"}`} />
                {i < steps.length - 1 && (
                  <div className={`mx-1 h-px flex-1 ${i < idx ? "bg-[var(--primary)]/60" : "bg-[var(--border)]"}`} />
                )}
              </div>
            ))}
          </div>
          <div className="mt-2 flex w-full items-center justify-between px-0.5 text-[9px] font-semibold tracking-tight text-[var(--text-muted)]">
            {steps.map((step, i) => (
              <span key={step.key} className={`w-10 text-center ${i <= idx ? "text-[var(--primary)]" : "text-[var(--text-muted)]"}`}>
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
    <div className="flex min-w-0 flex-col items-center justify-center px-1 py-1.5 text-center">
      <p className="mb-1 w-full truncate px-0.5 text-[10px] font-medium text-[var(--text-muted)]">{label}</p>
      <p className={`font-mono tabular-nums truncate w-full px-0.5 ${color}`}>{value}</p>
    </div>
  );
}