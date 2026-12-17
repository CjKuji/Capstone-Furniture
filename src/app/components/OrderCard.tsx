"use client";

import { useMemo, useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import type { Order, OrderStatus } from "@/types/order";
import { CalendarDays, ChevronDown, MessageSquare, ShoppingBag } from "lucide-react";

// Components & Modals
import ChatModal from "@/app/components/chat/ChatModal";
import UserChargesModal from "@/app/components/UserChargesModal";
import PayModal from "@/app/components/PayModal";
import CancelOrderModal from "@/app/components/CancelOrderModal";
import OrderFullDetailModal from "@/app/components/OrderFullDetailModal";
import { PURCHASE_JOURNEY_STEPS } from "@/app/components/PurchaseJourney";

// Hooks
import { useOrderCharges } from "@/hooks/useOrderCharges";
import { usePaymentsQuery } from "@/hooks/useFetchPayments";
import { useCancelOrder } from "@/hooks/useCancelOrder";

// Libs
import { getOrderStatusUI } from "@/lib/orderUserStatusUI";
import { calculatePaymentBreakdown } from "@/utils/paymentCalculator";
import { formatEstimatedHandoff } from "@/utils/estimatedHandoff";

const getCustomerOrderStatusLabel = (order: Order, hasCharges: boolean): string => {
  if (order.order_status === "cancelled") return "Cancelled";
  if (order.cancel_status === "requested") return "Cancellation under review";
  if (order.cancel_status === "rejected") return "Cancellation declined";
  if (order.order_status === "requested") return "Under review";
  if (order.order_status === "accepted" || order.order_status === "awaiting_payment") {
    if (order.charge_status === "pending") return hasCharges ? "Quote to review" : "Price being confirmed";
    if (order.charge_status === "rejected") return "Charges declined";
    if (order.charge_status !== "accepted") return "Price being confirmed";
    if (order.payment_status === "rejected") return "Payment issue";
    if (order.payment_status === "refunded") return "Refunded";
    if (order.payment_status === "pending_verification") return "Checking payment";
    if (!order.payment_status || order.payment_status === "unpaid") return "Payment needed";
    if (order.payment_status === "partially_paid") return "Deposit received";
    if (order.payment_status === "fully_paid") return "Paid in full";
    return "Payment confirmed";
  }
  if (order.payment_status === "rejected") return "Payment issue";
  if (order.payment_status === "refunded") return "Refunded";
  if (order.payment_status === "pending_verification") return "Checking payment";
  if (order.order_status === "payment_verification") return "Checking payment";
  if (order.order_status === "in_production") return "Being made";
  if (order.order_status === "ready_for_pickup") return "Ready for pickup";
  if (order.order_status === "ready_for_shipment") return "Ready to ship";
  if (order.order_status === "shipped" || order.order_status === "in_transit") return "On the way";
  if (order.order_status === "completed") return "Completed";
  if (order.order_status === "cancelled") return "Cancelled";
  return getOrderStatusUI(order.order_status).label;
};

const getCustomerOrderStatusColor = (label: string): string => {
  if (["Charges declined", "Payment issue", "Cancelled", "Cancellation declined"].includes(label)) {
    return "border-[var(--danger)]/25 bg-[var(--danger-tint)] text-[var(--danger)]";
  }
  if (
    [
      "Quote to review",
      "Payment needed",
      "Checking payment",
      "Price being confirmed",
      "Cancellation under review",
    ].includes(label)
  ) {
    return "border-[var(--warning)]/25 bg-[var(--warning-tint)] text-[var(--warning)]";
  }
  if (
    ["Completed", "Ready for pickup", "Ready to ship", "On the way", "Paid in full", "Deposit received"].includes(
      label
    )
  ) {
    return "border-[var(--success)]/25 bg-[var(--success-tint)] text-[var(--success)]";
  }
  return "border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)]";
};

const getOrderNextStep = (order: Order, hasCharges: boolean): string => {
  const { order_status, payment_status, cancel_status, charge_status } = order;

  if (order_status === "cancelled") return "No further action is needed for this cancelled order.";
  if (cancel_status === "requested") return "Wait for the workshop to review your cancellation request.";
  if (cancel_status === "rejected") return "Your order is still active. Contact the workshop if you still need help.";
  if (payment_status === "refunded") return "Contact the workshop to confirm what happens next.";

  if (order_status === "requested") {
    return "The workshop is reviewing your order. Check back for the confirmed price and any charges to review.";
  }

  if (
    (order_status === "accepted" || order_status === "awaiting_payment") &&
    charge_status === "pending" &&
    hasCharges
  ) {
    return "Open Review quote to check the proposed charges. Accept them to confirm the price, or reject them to ask the workshop about revisions. Rejecting charges does not cancel the order.";
  }

  if ((order_status === "accepted" || order_status === "awaiting_payment") && charge_status === "rejected") {
    return "You declined the proposed charges. Use Chat to discuss changes or wait for the workshop to send revised pricing. The order remains active; production has not started.";
  }

  if (
    (order_status === "accepted" || order_status === "awaiting_payment") &&
    charge_status !== "accepted"
  ) {
    return "The workshop is still confirming your price. Wait for an update before making a payment.";
  }

  if (payment_status === "rejected") return "Retry payment using the payment button, or contact the workshop if you need help.";
  if (payment_status === "pending_verification") {
    return "Your payment is being checked. Wait for confirmation before paying again or moving the order forward.";
  }

  if (charge_status === "accepted" && (!payment_status || payment_status === "unpaid")) {
    return "Your price is confirmed. Pay the deposit using the payment button to move the order into production.";
  }

  if (order_status === "awaiting_payment" || order_status === "accepted") {
    return "Your payment is confirmed. The workshop will update the order when production begins.";
  }

  if (order_status === "payment_verification") {
    return "Your payment is being checked. Wait for confirmation before production begins.";
  }

  if (order_status === "in_production") {
    return order.delivery_method === "pickup"
      ? "The workshop will update you when your furniture is ready for pickup."
      : "The workshop will update you when your furniture is ready to ship.";
  }

  if (order_status === "ready_for_pickup" || order_status === "ready_for_shipment") {
    if (payment_status !== "fully_paid") {
      return order_status === "ready_for_pickup"
        ? "Pay the remaining balance, then contact the workshop to arrange pickup."
        : "Pay the remaining balance before the workshop dispatches your order.";
    }
    return order_status === "ready_for_pickup"
      ? "Contact the workshop to arrange pickup."
      : "Watch for the workshop's delivery update.";
  }

  if (order_status === "shipped" || order_status === "in_transit") {
    return payment_status !== "fully_paid"
      ? "Follow delivery updates and pay the remaining balance before confirming completion."
      : "Follow the delivery updates. The workshop will mark the order complete after handoff.";
  }

  if (order_status === "completed") return "No further action is needed. Your order is complete.";
  return "The workshop is reviewing your order. Check back for an update.";
};

type Props = {
  order: Order;
  userId: string;
  conversation?: { id: string; customer_unread_count?: number };
};

export default function OrderCard({ order: propOrder, userId, conversation: propConversation }: Props) {
  const [order, setOrder] = useState<Order>(propOrder);
  const [liveUnreadCount, setLiveUnreadCount] = useState<number>(
    propConversation?.customer_unread_count ?? 0
  );

  const visibleUnreadCount = liveUnreadCount;
  const { charges = [], refetch: refetchCharges } = useOrderCharges(order.id);

  useEffect(() => {
    setOrder(propOrder);
  }, [propOrder]);

  useEffect(() => {
    setLiveUnreadCount(propConversation?.customer_unread_count ?? 0);
  }, [propConversation?.id, propConversation?.customer_unread_count]);

  /* ── REALTIME SUBSCRIPTION: ORDERS ── */
  useEffect(() => {
    if (!order.id) return;

    const channel = supabase
      .channel(`live-order-customer-${order.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${order.id}`,
        },
        (payload) => {
          setOrder((prev) => ({ ...prev, ...(payload.new as Partial<Order>) }));
          // Finalized quotes update the order row after the charge rows are committed.
          void refetchCharges();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [order.id, refetchCharges]);

  /* ── REALTIME SUBSCRIPTION: UNREAD CHAT COUNTER ── */
  useEffect(() => {
    const targetConversationId = propConversation?.id;
    if (!targetConversationId) return;

    const chatChannel = supabase
      .channel(`live-chat-counter-${targetConversationId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "conversations",
          filter: `id=eq.${targetConversationId}`,
        },
        (payload) => {
          const newData = payload.new as { customer_unread_count?: number };
          if (newData && typeof newData.customer_unread_count === "number") {
            setLiveUnreadCount(newData.customer_unread_count);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(chatChannel);
    };
  }, [propConversation?.id]);

  /* ── MODAL STATES ── */
  const [openDetail, setOpenDetail] = useState(false);
  const [openChat, setOpenChat] = useState(false);
  const [openCharges, setOpenCharges] = useState(false);
  const [openPay, setOpenPay] = useState(false);
  const [openCancel, setOpenCancel] = useState(false);

  /* ── DATA HOOKS ── */
  const { data: payments, isLoading: paymentsLoading, refetch: refetchPayments } = usePaymentsQuery(order.id, {
    type: "order"
  });
  
  const { cancelOrder, isLoading: isCancelling } = useCancelOrder();

  /* ── REALTIME SUBSCRIPTION: FORCE REFETCH PAYMENTS ON NEW ENTRY ── */
  useEffect(() => {
    if (!order.id) return;

    const paymentsChannel = supabase
      .channel(`live-payments-tracker-${order.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "payments",
          filter: `order_id=eq.${order.id}`,
        },
        () => {
          refetchPayments();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(paymentsChannel);
    };
  }, [order.id, refetchPayments]);

  /* ── CALCULATIONS ── */
  const financialData = useMemo(() => {
    const items = order.order_items ?? [];
    const totalPieces = items.reduce((sum, i) => sum + Number(i?.quantity ?? 0), 0);
    const subtotal = items.reduce((sum, i) => sum + Number(i?.total_price ?? 0), 0);

    const chargesTotal = (charges ?? []).reduce(
      (total, c) =>
        c?.is_additive
          ? total + Number(c?.amount ?? 0)
          : total - Number(c?.amount ?? 0),
      0
    );

    const baseTotal = Number(order.quote_total_price ?? 0) || subtotal;
    const finalTotal =
      order.charge_status === "accepted"
        ? Number(order.final_total_price ?? baseTotal)
        : order.charge_status === "rejected"
          ? baseTotal
        : baseTotal + chargesTotal;

    const extractedPaid = payments && typeof payments === "object" && "totalPaid" in payments
      ? Number((payments as { totalPaid?: number | string }).totalPaid ?? 0)
      : Number(payments ?? 0);

    const breakdown = calculatePaymentBreakdown(finalTotal, extractedPaid, "partial");

    return { totalPieces, subtotal, chargesTotal, baseTotal, finalTotal, totalPaid: extractedPaid, breakdown };
  }, [order, charges, payments]);

  const { canCancel, cancelMode, canPay, payButtonLabel } = useMemo(() => {
    const isEarly = ["accepted", "requested"].includes(order.order_status);
    const isUnpaid = !order.payment_status || order.payment_status === "unpaid";
    const pricingNotLocked = order.charge_status !== "accepted";

    const qualifiesForInstantCancel = isUnpaid && order.order_status !== "cancelled";
    
    const balanceExists = financialData.totalPaid > 0;

    return {
      canCancel:
        (qualifiesForInstantCancel || (isEarly && pricingNotLocked)) &&
        order.cancel_status !== "requested",
      cancelMode: qualifiesForInstantCancel ? ("instant" as const) : ("request" as const),
      canPay:
        order.charge_status === "accepted" &&
        order.order_status !== "cancelled" &&
        order.payment_status !== "fully_paid" &&
        order.payment_status !== "pending_verification" &&
        order.payment_status !== "refunded" &&
        financialData.breakdown.remaining > 0 &&
        !paymentsLoading,
      payButtonLabel:
        order.payment_status === "rejected"
          ? "Retry Payment"
          : balanceExists
            ? "Pay Remaining Balance"
            : "Pay Deposit / Now",
    };
  }, [order, financialData.breakdown.remaining, financialData.totalPaid, paymentsLoading]);

  const orderStatusLabel = getCustomerOrderStatusLabel(order, charges.length > 0);
  const isBalanceDueBeforeHandoff =
    canPay &&
    ["ready_for_pickup", "ready_for_shipment", "shipped", "in_transit"].includes(order.order_status);
  const orderStatusColor = isBalanceDueBeforeHandoff
    ? "border-[var(--warning)]/25 bg-[var(--warning-tint)] text-[var(--warning)]"
    : getCustomerOrderStatusColor(orderStatusLabel);
  const chargeStatusLabel =
    order.charge_status === "accepted"
      ? "Approved"
      : order.charge_status === "rejected"
        ? "Changes requested"
        : order.charge_status === "pending"
          ? charges.length > 0
            ? "Awaiting review"
            : "Pricing in progress"
          : "Not sent";

  const handleConfirmCancel = async (reason: string) => {
    if (!order.id) return;
    await cancelOrder({ orderId: order.id, userId, reason });
    setOpenCancel(false);
  };

  const handleOpenChat = async () => {
    setLiveUnreadCount(0);
    setOpenChat(true);

    if (propConversation?.id) {
      await supabase
        .from("conversations")
        .update({ customer_unread_count: 0 })
        .eq("id", propConversation.id);
    }
  };

  if (!order.id) return null;

  const firstItemName = order.order_items?.[0]?.furniture_snapshot?.name ?? "Furniture order";
  const estimatedHandoff = formatEstimatedHandoff(order);

  return (
    <>
      <details className="group/order w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[0_3px_14px_rgba(59,40,27,0.07)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-[0_10px_26px_rgba(59,40,27,0.12)]">
        <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 sm:px-6 sm:py-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] sm:grid-cols-[minmax(0,1.7fr)_minmax(120px,1fr)_minmax(110px,0.8fr)_16px]">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-1 text-[10px] font-semibold tracking-wide text-[var(--primary)]">
                <ShoppingBag className="h-3 w-3" aria-hidden="true" />
                Furniture order
              </span>
              {visibleUnreadCount > 0 && (
                <span
                  key={visibleUnreadCount}
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                  aria-label={`${visibleUnreadCount} unread admin message${visibleUnreadCount === 1 ? "" : "s"}`}
                  className="inline-flex min-h-6 shrink-0 items-center rounded-full border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-[var(--primary)] animate-in fade-in zoom-in-95 duration-300 motion-reduce:animate-none"
                >
                  {visibleUnreadCount === 1 ? "New reply" : "New replies"} · {visibleUnreadCount}
                </span>
              )}
            </div>
            <p className="mt-2 truncate text-base font-semibold leading-snug text-[var(--text)]">
              {order.order_reference_code || "Pending order"}
            </p>
            <p className="mt-1 truncate text-sm text-[var(--text-muted)]">
              {firstItemName} · {financialData.totalPieces} item{financialData.totalPieces === 1 ? "" : "s"}
            </p>
            {estimatedHandoff && (
              <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[var(--primary)]">
                <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{estimatedHandoff}</span>
              </p>
            )}
            <p className="mt-1 truncate text-xs text-[var(--text-muted)] sm:hidden">
              {new Date(order.created_at).toLocaleDateString()}
            </p>
            {canPay && (
              <p className="mt-1 truncate text-xs font-semibold text-[var(--warning)] sm:hidden">
                {paymentsLoading ? "Payment due" : `Due ₱${financialData.breakdown.remaining.toLocaleString()}`}
              </p>
            )}
          </div>

          <div className="hidden min-w-0 sm:flex sm:flex-col sm:items-center sm:text-center">
            <span className={`inline-flex rounded-full border px-3 py-1.5 text-[11px] font-semibold ${orderStatusColor}`}>
              {orderStatusLabel}
            </span>
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">
              {new Date(order.created_at).toLocaleDateString()}
            </p>
          </div>

          <div className="hidden min-w-0 sm:block">
            {canPay ? (
              <>
                <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">Balance due</p>
                <p className="mt-1 truncate text-base font-semibold tabular-nums text-[var(--warning)]">
                  {paymentsLoading ? "Updating…" : `₱${financialData.breakdown.remaining.toLocaleString()}`}
                </p>
              </>
            ) : order.charge_status === "accepted" || order.final_total_price != null || order.quote_total_price != null ? (
              <>
                <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                  {order.charge_status === "accepted" ? "Confirmed total" : "Quote estimate"}
                </p>
                <p className="mt-1 truncate text-base font-semibold tabular-nums text-[var(--text)]">
                  ₱{financialData.finalTotal.toLocaleString()}
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">Price pending</p>
            )}
          </div>

          <div className="flex items-center gap-2 justify-self-end">
            <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold sm:hidden group-open/order:hidden ${orderStatusColor}`}>
              {orderStatusLabel}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-open/order:rotate-180" aria-hidden="true" />
          </div>

          <div className="col-span-full space-y-4 border-t border-[var(--border)] pt-4">
            <ProgressBar status={order.order_status} />
            <div className="space-y-2 text-sm leading-relaxed">
              <p className="text-[var(--text)]">
                <span className="mr-1.5 font-semibold text-[var(--primary)]">
                  Status:
                </span>
                {orderStatusLabel}
              </p>
              <p className="text-[var(--text-muted)]">
                <span className="mr-1.5 font-semibold text-[var(--primary)]">
                  Next step:
                </span>
                {getOrderNextStep(order, charges.length > 0)}
              </p>
              {isBalanceDueBeforeHandoff && (
                <div
                  aria-live="polite"
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--warning)]/25 bg-[var(--warning-tint)] px-4 py-3"
                >
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--warning)]">
                      Balance due before{" "}
                      {order.order_status === "ready_for_pickup"
                        ? "pickup"
                        : order.order_status === "ready_for_shipment"
                          ? "dispatch"
                          : "order completion"}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {order.order_status === "ready_for_pickup"
                        ? "Pay before pickup."
                        : order.order_status === "ready_for_shipment"
                          ? "Pay before the order is dispatched."
                          : "Pay before confirming order completion."}
                    </p>
                  </div>
                  <span className="shrink-0 text-base font-semibold tabular-nums text-[var(--warning)]">
                    ₱{financialData.breakdown.remaining.toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          </div>
        </summary>

        <div className="border-t border-[var(--border)] p-3 sm:p-5">
      <div className="relative flex w-full flex-col gap-4 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm sm:p-5">
        <div className="absolute inset-x-0 top-0 h-px bg-[var(--border)]" />

        {canCancel && (
          <div className="flex justify-end">
            <button
              onClick={() => setOpenCancel(true)}
              disabled={isCancelling}
              className="rounded-lg border border-[var(--danger)]/20 bg-[var(--danger-tint)] px-3 py-2 text-xs font-semibold text-[var(--danger)] transition-colors hover:border-[var(--danger)]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              {isCancelling ? "Processing..." : "Cancel Order"}
            </button>
          </div>
        )}

        {/* Financial Badges Metric Layout */}
        <div className="flex-shrink-0">
          <div className="grid grid-cols-3 divide-x divide-[var(--border)] overflow-hidden rounded-t-xl border border-[var(--border)] bg-[var(--surface-alt)]">
            <FinStat
              label={order.charge_status === "accepted" ? "Confirmed" : "Estimate"}
              value={`₱${financialData.finalTotal.toLocaleString()}`}
              color="text-[var(--primary)]"
            />
            <FinStat
              label="Paid"
              value={paymentsLoading ? "…" : `₱${financialData.totalPaid.toLocaleString()}`}
              color="text-[var(--success)]"
            />
            <FinStat
              label="Balance"
              value={`₱${financialData.breakdown.remaining.toLocaleString()}`}
              color={
                financialData.breakdown.remaining > 0
                  ? "text-[var(--warning)] font-bold"
                  : "text-[var(--success)]"
              }
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border border-t-0 border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-xs">
            <span className="text-[var(--text-muted)]">
              Base:{" "}
              <span className="text-[var(--text)]">
                ₱{financialData.baseTotal.toLocaleString()}
              </span>
            </span>
            <span
              className={`font-semibold ${
                financialData.chargesTotal >= 0 ? "text-[var(--warning)]" : "text-[var(--success)]"
              }`}
            >
              {order.charge_status === "rejected"
                ? "Declined charges: "
                : order.charge_status === "pending"
                  ? "Proposed charges: "
                  : "Adjustments: "}
              {financialData.chargesTotal >= 0 ? "+" : ""}₱
              {financialData.chargesTotal.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="flex-1 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-4">
          <InfoRow label="Customer" value={order.customer_name || "-"} />
          <InfoRow
            label={order.delivery_method === "pickup" ? "Pick up location" : "Shipping destination"}
            value={
              (order.delivery_method === "pickup"
                ? order.pickup_location
                : order.delivery_address) || "-"
            }
          />
        </div>

        {/* Actions Footer */}
        <div className="mt-auto flex flex-shrink-0 flex-col gap-3 border-t border-[var(--border)] bg-[var(--surface)] pt-4">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                Adjustments ({charges.length})
              </span>
              <span
                className={`self-start rounded-md border px-2 py-1 text-[10px] font-semibold ${
                  order.charge_status === "accepted"
                    ? "text-[var(--success)] bg-[var(--success-tint)] border-[var(--success)]/25"
                    : order.charge_status === "rejected"
                    ? "text-[var(--danger)] bg-[var(--danger-tint)] border-[var(--danger)]/25"
                    : "text-[var(--warning)] bg-[var(--warning-tint)] border-[var(--warning)]/25"
                }`}
              >
                {chargeStatusLabel}
              </span>
            </div>
            <button
              onClick={() => setOpenCharges(true)}
              className="rounded text-xs font-semibold text-[var(--primary)] transition-colors hover:text-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              {order.charge_status === "pending" && charges.length > 0
                ? "Review quote →"
                : order.charge_status === "rejected"
                  ? "View declined quote →"
                  : "View payment details →"}
            </button>
          </div>

          <div className="grid shrink-0 grid-cols-2 gap-2.5">
            <button
              onClick={() => setOpenDetail(true)}
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 text-xs font-semibold text-[var(--text)] transition-all hover:bg-[var(--surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              View design
            </button>
            <button
              onClick={handleOpenChat}
              aria-label={visibleUnreadCount > 0
                ? `View ${visibleUnreadCount} unread admin message${visibleUnreadCount === 1 ? "" : "s"}`
                : order.charge_status === "rejected"
                  ? "Discuss declined quote with workshop"
                  : "Message workshop"}
              className={`flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--primary-foreground)] transition-all hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                visibleUnreadCount > 0 ? "border-2 border-[var(--accent)] shadow-md" : ""
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {visibleUnreadCount > 0
                  ? "View admin reply"
                  : order.charge_status === "rejected"
                    ? "Discuss quote"
                    : "Message workshop"}
              </span>
            </button>
          </div>

          <div className="shrink-0 border-t border-[var(--border)] pt-3">
            {order.charge_status === "pending" && charges.length > 0 ? (
              <button
                onClick={() => setOpenCharges(true)}
                className="h-11 w-full rounded-xl bg-[var(--warning)] px-4 text-sm font-semibold text-[var(--primary-foreground)] shadow-sm transition-all hover:brightness-95 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                Review quote
              </button>
            ) : paymentsLoading ? (
              <button
                disabled
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-4 text-sm font-semibold text-[var(--text-muted)]"
              >
                Loading payment details...
              </button>
            ) : canPay ? (
              <button
                onClick={() => setOpenPay(true)}
                className="h-11 w-full rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)] shadow-sm transition-all hover:bg-[var(--primary-hover)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                {payButtonLabel}
              </button>
            ) : (
              <button
                disabled
                className="h-11 w-full cursor-not-allowed select-none rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-4 text-sm font-semibold text-[var(--text-muted)]"
              >
                {order.order_status === "cancelled" 
                  ? "Order Cancelled" 
                  : order.payment_status === "fully_paid"
                    ? "Paid In Full"
                    : order.payment_status === "refunded"
                      ? "Refund Processed — Contact Workshop"
                    : order.payment_status === "pending_verification"
                      ? "Checking payment"
                      : order.charge_status === "rejected"
                        ? "Waiting for revised quote"
                        : order.charge_status === "pending" && charges.length > 0
                          ? "Review quote above"
                          : "Waiting for price confirmation"}
              </button>
            )}
          </div>
        </div>
      </div>
        </div>
      </details>

      {/* Modals Mounting */}
      <OrderFullDetailModal
        open={openDetail}
        onClose={() => setOpenDetail(false)}
        order={order}
        customerTheme
      />
      {openChat && (
        <ChatModal
          open={openChat}
          onClose={() => setOpenChat(false)}
          order={order}
          currentUserId={userId}
          senderType="customer"
        />
      )}
      {openCharges && (
        <UserChargesModal
          open={openCharges}
          onClose={() => setOpenCharges(false)}
          charges={charges}
          order={order}
          userId={userId}
        />
      )}
      {openPay && (
        <PayModal
          open={openPay}
          onClose={() => setOpenPay(false)}
          order={order}
          totalAmount={financialData.finalTotal}
          customerTheme
        />
      )}
      {openCancel && (
        <CancelOrderModal
          open={openCancel}
          onClose={() => setOpenCancel(false)}
          order={order}
          mode={cancelMode}
          onConfirm={handleConfirmCancel}
        />
      )}
    </>
  );
}

/* ── COMPONENT HELPERS ── */
function ProgressBar({ status }: { status: OrderStatus }) {
  const statusToStep: Record<OrderStatus, number> = {
    requested: 2,
    accepted: 2,
    awaiting_payment: 2,
    payment_verification: 2,
    in_production: 3,
    ready_for_pickup: 4,
    ready_for_shipment: 4,
    shipped: 5,
    in_transit: 5,
    completed: 5,
    cancelled: -1,
  };
  const idx = statusToStep[status];

  return (
    <div
      role="group"
      aria-label={
        status === "cancelled"
          ? "Order cancelled"
          : `Order progress: ${PURCHASE_JOURNEY_STEPS[idx].progressLabel}`
      }
      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-1 py-1"
    >
      {status === "cancelled" ? (
        <p className="py-2 text-center text-[10px] font-bold uppercase tracking-wider text-[var(--danger)]">
          Order cancelled
        </p>
      ) : (
        <>
          <div
            className="flex items-center justify-between w-full px-2 pt-1"
          >
            {PURCHASE_JOURNEY_STEPS.map((stage, i) => (
              <div key={stage.key} className="flex items-center flex-1 last:flex-none">
                <div className={`h-2 w-2 rounded-full transition-all duration-300 ${i <= idx ? "bg-[var(--primary)]" : "bg-[var(--border)]"}`} />
                {i < PURCHASE_JOURNEY_STEPS.length - 1 && (
                  <div className={`mx-1 h-px flex-1 ${i < idx ? "bg-[var(--primary)]/60" : "bg-[var(--border)]"}`} />
                )}
              </div>
            ))}
          </div>
          <div className="mt-2 flex w-full items-center justify-between px-0.5 text-[9px] font-semibold tracking-tight text-[var(--text-muted)]">
            {PURCHASE_JOURNEY_STEPS.map((stage, i) => (
              <span
                key={stage.key}
                aria-current={i === idx ? "step" : undefined}
                className={`min-w-0 flex-1 whitespace-nowrap text-center ${i <= idx ? "text-[var(--primary)]" : "text-[var(--text-muted)]"}`}
              >
                {stage.progressLabel}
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
    <div className="flex min-w-0 flex-col items-center px-1 py-2">
      <p className="mb-1 w-full truncate text-center text-[10px] font-medium text-[var(--text-muted)]">
        {label}
      </p>
      <p className={`max-w-full truncate text-sm font-semibold tabular-nums ${color}`}>{value}</p>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-xs font-medium text-[var(--text-muted)]">
        {label}
      </span>
      <span className="min-w-0 max-w-[70%] break-words text-right text-sm font-medium leading-relaxed text-[var(--text)]">
        {value}
      </span>
    </div>
  );
}