"use client";

import { useMemo, useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { RealtimeChannel } from "@supabase/supabase-js";
import type { OrderAdmin as Order, OrderStatus, OrderCharge, OrderItem } from "@/types/order";
import type { Conversation } from "@/hooks/useConversationList";

import OrderFullDetailModal from "@/app/components/OrderFullDetailModal";
import ChatModal from "@/app/components/chat/ChatModal";
import ChargesModal from "@/app/components/ChargesModal";
import CancelRequestModal from "@/app/components/CancelRequestModal";
import OrderActionBar from "@/app/components/OrderActionBar";

import { CalendarDays, ChevronDown, ShoppingBag } from "lucide-react";
import { useOrderCharges } from "@/hooks/useOrderCharges";
import { usePaymentsQuery } from "@/hooks/useFetchPayments";
import { useCancelReview } from "@/hooks/useCancelReview";

import { getOrderStatusUI } from "@/lib/orderUserStatusUI";
import { calculatePaymentBreakdown } from "@/utils/paymentCalculator";
import { PURCHASE_JOURNEY_STEPS } from "@/app/components/PurchaseJourney";
import { formatEstimatedHandoff } from "@/utils/estimatedHandoff";

type AdminOrderStatusTone = "neutral" | "warning" | "success" | "danger";

type AdminOrderFlowStatus = {
  label: string;
  nextStep: string;
  tone: AdminOrderStatusTone;
};

const getAdminOrderFlowStatus = (
  order: Order,
  hasCharges: boolean,
  totalPaid: number,
  remaining: number
): AdminOrderFlowStatus => {
  const { order_status, cancel_status } = order;
  const chargeStatus = order.charge_status ?? "none";
  const paymentStatus = order.payment_status ?? "unpaid";

  if (order_status === "cancelled") {
    return {
      label: "Cancelled",
      nextStep: "No further action is needed for this cancelled order.",
      tone: "danger",
    };
  }
  if (cancel_status === "requested") {
    return {
      label: "Cancellation review",
      nextStep: "Review the customer's cancellation request and approve or decline it.",
      tone: "danger",
    };
  }
  if (cancel_status === "approved") {
    return {
      label: "Cancellation approved",
      nextStep: "Confirm the order is closed and complete any required refund follow-up.",
      tone: "danger",
    };
  }
  if (cancel_status === "rejected") {
    return {
      label: "Cancellation declined",
      nextStep: "The order remains active. Continue the order workflow and keep the customer informed.",
      tone: "warning",
    };
  }
  if (paymentStatus === "rejected") {
    return {
      label: "Payment issue",
      nextStep: "The customer's payment was rejected. Follow up so they can retry before the order advances.",
      tone: "danger",
    };
  }
  if (paymentStatus === "refunded") {
    return {
      label: "Refunded",
      nextStep: "Confirm the refund record and follow up on any remaining order closure.",
      tone: "neutral",
    };
  }
  if (order_status === "requested") {
    return {
      label: "New order",
      nextStep: "Review the order details and accept it to begin pricing and fulfillment.",
      tone: "warning",
    };
  }

  if (order_status === "accepted" || order_status === "awaiting_payment") {
    if (chargeStatus === "pending") {
      return hasCharges
        ? {
            label: "Quote sent",
            nextStep: "The proposed charges are with the customer. Wait for their decision or discuss revisions in chat.",
            tone: "warning",
          }
        : {
            label: "Pricing in progress",
            nextStep: "Confirm the base quote and finalize pricing. With no adjustments, finalizing sends the price to the customer.",
            tone: "warning",
          };
    }
    if (chargeStatus === "rejected") {
      return {
        label: "Quote revision needed",
        nextStep: "The customer declined the proposed charges. Revise the quote, then finalize and send it again.",
        tone: "danger",
      };
    }
    if (chargeStatus !== "accepted") {
      return {
        label: hasCharges ? "Draft quote" : "Pricing needed",
        nextStep: hasCharges
          ? "Review the draft adjustments and finalize pricing to send the quote to the customer."
          : "Set the order price and any adjustments, then finalize pricing before requesting payment.",
        tone: "warning",
      };
    }
    if (paymentStatus === "pending_verification") {
      return {
        label: "Payment verification",
        nextStep: "Review the customer's submitted payment before starting production.",
        tone: "warning",
      };
    }
    if (paymentStatus === "fully_paid") {
      return {
        label: "Paid in full",
        nextStep: "Payment is confirmed. Start production when the workshop is ready.",
        tone: "success",
      };
    }
    if (paymentStatus === "partially_paid" || totalPaid > 0) {
      return {
        label: "Deposit received",
        nextStep: "Payment is recorded. Start production when ready and collect any remaining balance before handoff.",
        tone: "success",
      };
    }
    return {
      label: "Awaiting payment",
      nextStep: "The customer needs to submit the required deposit before production can begin.",
      tone: "warning",
    };
  }

  if (order_status === "payment_verification") {
    return {
      label: "Payment verification",
      nextStep: "Review the customer's submitted payment before advancing the order.",
      tone: "warning",
    };
  }
  if (order_status === "in_production") {
    return {
      label: "In production",
      nextStep: "Keep production moving and mark the order ready when the furniture is complete.",
      tone: "success",
    };
  }
  if (order_status === "ready_for_pickup") {
    return remaining > 0
      ? {
          label: "Ready for pickup",
          nextStep: "Collect the remaining balance before handoff, then complete the order after pickup.",
          tone: "warning",
        }
      : {
          label: "Ready for pickup",
          nextStep: "Coordinate customer pickup and complete the order after handoff.",
          tone: "success",
        };
  }
  if (order_status === "ready_for_shipment") {
    return remaining > 0
      ? {
          label: "Ready to ship",
          nextStep: "Collect the remaining balance before dispatching the shipment.",
          tone: "warning",
        }
      : {
          label: "Ready to ship",
          nextStep: "Dispatch the shipment, then mark the order complete after delivery.",
          tone: "success",
        };
  }
  if (order_status === "shipped" || order_status === "in_transit") {
    return {
      label: "On the way",
      nextStep: remaining > 0
        ? "Follow delivery progress and collect the remaining balance before completing the order."
        : "Follow delivery progress and mark the order complete after handoff.",
      tone: "success",
    };
  }
  if (order_status === "completed") {
    return {
      label: "Completed",
      nextStep: "The order has been fulfilled and no further action is needed.",
      tone: "success",
    };
  }

  return {
    label: getOrderStatusUI(order_status).label,
    nextStep: "Review the order and confirm the next workflow action.",
    tone: "neutral",
  };
};

type Props = {
  order: Order;
  conversation?: Conversation;
  adminId: string;
};

export default function AdminOrderCard({ order: propOrder, conversation, adminId }: Props) {
  const [order, setOrder] = useState<Order>(propOrder);
  const [liveUnreadCount, setLiveUnreadCount] = useState(conversation?.admin_unread_count ?? 0);
  const chatCustomerName = [
    order.user?.first_name,
    order.user?.middle_initial ? `${order.user.middle_initial.replace(".", "")}.` : null,
    order.user?.last_name,
  ].filter(Boolean).join(" ").trim() || order.customer_name?.trim() || "Customer";
  
  const [openDetail, setOpenDetail] = useState(false);
  const [openChat, setOpenChat] = useState(false);
  const [openViewCharges, setOpenViewCharges] = useState(false);
  const [openFinalizeCharges, setOpenFinalizeCharges] = useState(false);
  const [openCancel, setOpenCancel] = useState(false);
  const { charges = [] as OrderCharge[], refetch: refetchCharges } = useOrderCharges(order.id);

  // Synchronize state if properties shift from parent re-renders
  useEffect(() => {
    setOrder(propOrder);
  }, [propOrder]);

  // Handle incoming conversation list data synchronization safely
  useEffect(() => {
    if (conversation) {
      setLiveUnreadCount(conversation.admin_unread_count ?? 0);
    }
  }, [conversation?.admin_unread_count]);

  /* ── REALTIME CONVERSATION & ORDER CHANNELS ── */
  useEffect(() => {
    const channels: RealtimeChannel[] = [];

    if (conversation?.id) {
      const convChannel = supabase
        .channel(`unread-count-admin-${conversation.id}`)
        .on(
          "postgres_changes",
          { 
            event: "*", 
            schema: "public", 
            table: "conversations", 
            filter: `id=eq.${conversation.id}` 
          },
          (payload) => {
            const newConv = payload.new as Partial<Conversation> | null;
            const newCount = newConv?.admin_unread_count;
            if (typeof newCount === "number") {
              setLiveUnreadCount(newCount);
            }
          }
        )
        .subscribe();
      channels.push(convChannel);
    }

    if (order?.id) {
      const orderChannel = supabase
        .channel(`order-live-admin-${order.id}`)
        .on(
          "postgres_changes",
          { 
            event: "UPDATE", 
            schema: "public", 
            table: "orders", 
            filter: `id=eq.${order.id}` 
          },
          (payload) => {
            if (payload.new) {
              const updatedOrder = payload.new as Partial<Order>;
              setOrder((prev) => ({ ...prev, ...updatedOrder }));
              // Finalized quotes update the order row after the charge rows are committed.
              void refetchCharges();
            }
          }
        )
        .subscribe();
      channels.push(orderChannel);
    }

    return () => {
      channels.forEach(ch => supabase.removeChannel(ch));
    };
  }, [conversation?.id, order.id, refetchCharges]);

  /* ── ACTIONS ── */
  const handleOpenChat = async () => {
    setLiveUnreadCount(0);
    setOpenChat(true);

    if (conversation?.id) {
      await supabase
        .from("conversations")
        .update({ admin_unread_count: 0 })
        .eq("id", conversation.id);
    }
  };

  /* ── DATA INTEGRATION HOOKS ── */
  const { data: payments, isLoading: paymentsLoading, refetch: refetchPayments } = usePaymentsQuery(order.id, {
    type: "order"
  });
  
  const { approveCancel, rejectCancel, isLoading: isProcessingCancel } = useCancelReview();

  useEffect(() => {
    if (!order.id) return;

    const channel = supabase
      .channel(`live-payments-tracker-admin-${order.id}`)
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
      supabase.removeChannel(channel);
    };
  }, [order.id, refetchPayments]);

  const items: OrderItem[] = useMemo(() => order.order_items ?? [], [order.order_items]);
  const safeCharges: OrderCharge[] = useMemo(() => charges ?? [], [charges]);

  const totalPieces = useMemo(
    () => items.reduce((sum, i) => sum + Number(i.quantity ?? 0), 0),
    [items]
  );

  const chargesTotal = useMemo(() => {
    return safeCharges.reduce(
      (total, c) =>
        c.is_additive ? total + Number(c.amount ?? 0) : total - Number(c.amount ?? 0),
      0
    );
  }, [safeCharges]);

  const baseTotal = useMemo(() => {
    return Number(order.quote_total_price ?? 0) ||
      items.reduce((sum, i) => sum + Number(i.total_price ?? 0), 0);
  }, [order.quote_total_price, items]);

  const finalTotal = useMemo(() => {
    if (order.charge_status === "accepted") {
      return Number(order.final_total_price ?? baseTotal);
    }
    if (order.charge_status === "rejected") {
      return baseTotal;
    }
    return baseTotal + chargesTotal;
  }, [order.charge_status, order.final_total_price, baseTotal, chargesTotal]);

  const totalPaid = payments?.totalPaid ?? 0;
  const breakdown = useMemo(
    () => calculatePaymentBreakdown(finalTotal, totalPaid, "partial"),
    [finalTotal, totalPaid]
  );
  const remaining = breakdown.remaining;
  const canPay = order.charge_status === "accepted" &&
    order.order_status !== "cancelled" &&
    order.order_status !== "payment_verification" &&
    order.payment_status !== "fully_paid" &&
    order.payment_status !== "pending_verification" &&
    remaining > 0;
  const adminFlowStatus = getAdminOrderFlowStatus(
    order,
    safeCharges.length > 0,
    totalPaid,
    remaining
  );
  const statusToneClasses: Record<AdminOrderStatusTone, string> = {
    neutral: "border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)]",
    warning: "border-[var(--warning)]/25 bg-[var(--warning-tint)] text-[var(--warning)]",
    success: "border-[var(--success)]/25 bg-[var(--success-tint)] text-[var(--success)]",
    danger: "border-[var(--danger)]/25 bg-[var(--danger-tint)] text-[var(--danger)]",
  };
  const nextStepToneClass = adminFlowStatus.tone === "danger"
    ? "text-[var(--danger)]"
    : adminFlowStatus.tone === "warning"
      ? "text-[var(--warning)]"
      : "text-[var(--text-muted)]";

  const customerName = order.customer_name ?? "-";
  const phoneNumber = order.phone_number ?? "-";
  const pickupLocation = order.pickup_location ?? "-";
  const deliveryAddress = order.delivery_address ?? "-";

  const isPickup = order.delivery_method === "pickup";
  const hasCancelRequest = order.cancel_status === "requested";
  const estimatedHandoff = formatEstimatedHandoff(order);

  const getChargeStatusBadge = () => {
    const status = order.charge_status ?? "none";
    if (status === "accepted") return "border-[var(--success)]/25 bg-[var(--success-tint)] text-[var(--success)]";
    if (status === "rejected") return "border-[var(--danger)]/25 bg-[var(--danger-tint)] text-[var(--danger)]";
    if (status === "pending") return "border-[var(--warning)]/25 bg-[var(--warning-tint)] text-[var(--warning)]";
    return "border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)]";
  };

  const formatChargeStatusLabel = () => {
    const status = order.charge_status ?? "none";
    if (status === "accepted") return "Customer approved";
    if (status === "rejected") return "Customer declined";
    if (status === "pending") return safeCharges.length > 0 ? "Awaiting customer" : "Pricing in progress";
    return safeCharges.length > 0 ? "Draft quote" : "Not quoted";
  };

  const isCalculatedViewMode = useMemo(() => {
    if (order.order_status !== "accepted") return "view";
    if (order.charge_status === "accepted") return "view";
    return "edit"; 
  }, [order.order_status, order.charge_status]);

  return (
    <>
      <details className="admin-order-card group/admin-order w-full overflow-hidden rounded-2xl border transition-all duration-200 ease-out hover:-translate-y-0.5">
        <summary
          aria-label="Toggle order details"
          className="relative grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] sm:grid-cols-[minmax(0,1.7fr)_minmax(120px,1fr)_minmax(110px,0.8fr)_16px] sm:px-6 sm:py-5"
        >
          <div className="min-w-0">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-1 text-[10px] font-semibold tracking-wide text-[var(--primary)]">
                <ShoppingBag className="h-3 w-3" aria-hidden="true" />
                Order from customer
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
              {order.order_reference_code ?? "Pending Order"}
            </p>
            <p className="mt-1 truncate text-sm text-[var(--text-muted)]">
              {items[0]?.furniture_snapshot?.name ?? "Furniture order"} · {totalPieces} item{totalPieces === 1 ? "" : "s"}
            </p>
            {estimatedHandoff && (
              <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[var(--primary)]">
                <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{estimatedHandoff}</span>
              </p>
            )}
            <p className="mt-1 text-xs text-[var(--text-muted)] sm:hidden">
              {new Date(order.created_at).toLocaleDateString()}
            </p>
            {canPay && (
              <p className="mt-1 truncate text-xs font-semibold text-[var(--warning)] sm:hidden">
                {paymentsLoading ? "Balance due" : `Due ₱${remaining.toLocaleString()}`}
              </p>
            )}
            {hasCancelRequest && (
              <p className="mt-1 truncate text-xs font-semibold text-[var(--danger)] sm:hidden">
                Cancellation request to review
              </p>
            )}
          </div>

          <div className="hidden min-w-0 flex-col items-center text-center sm:flex">
            <span className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold ${statusToneClasses[adminFlowStatus.tone]}`}>
              {adminFlowStatus.label}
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
                  {paymentsLoading ? "Updating…" : `₱${remaining.toLocaleString()}`}
                </p>
              </>
            ) : order.charge_status === "accepted" || order.final_total_price != null || order.quote_total_price != null ? (
              <>
                <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">Order total</p>
                <p className="mt-1 truncate text-base font-semibold tabular-nums text-[var(--text)]">
                  ₱{finalTotal.toLocaleString()}
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">Price pending</p>
            )}
          </div>

          <div className="flex items-center gap-2 justify-self-end">
            <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold sm:hidden group-open/admin-order:hidden ${statusToneClasses[adminFlowStatus.tone]}`}>
              {adminFlowStatus.label}
            </span>
            <ChevronDown
              className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-open/admin-order:rotate-180"
              aria-hidden="true"
            />
          </div>

          <div className="col-span-full space-y-4 border-t border-[var(--border)] pt-4">
            <AdminProgressBar status={order.order_status} />
            <div className="space-y-2 text-sm leading-relaxed">
              <p className="text-[var(--text)]">
                <span className="mr-1.5 font-semibold text-[var(--primary)]">
                  Status:
                </span>
                {adminFlowStatus.label}
              </p>
              <p className={nextStepToneClass}>
                <span className={`mr-1.5 font-semibold ${adminFlowStatus.tone === "danger" ? "text-[var(--danger)]" : adminFlowStatus.tone === "warning" ? "text-[var(--warning)]" : "text-[var(--primary)]"}`}>
                  Next step:
                </span>
                {adminFlowStatus.nextStep}
              </p>
            </div>
          </div>
        </summary>

        <div className="admin-order-expanded border-t border-[var(--border)] p-3 sm:p-5">
          <div className="relative flex w-full flex-col gap-4 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm sm:p-5">
            <div className="absolute inset-x-0 top-0 h-px bg-[var(--border)]" />

            <div className="flex-shrink-0">
              <div className="grid grid-cols-3 divide-x divide-[var(--border)] overflow-hidden rounded-t-xl border border-[var(--border)] bg-[var(--surface-alt)]">
                <FinStat
                  label={order.charge_status === "accepted" ? "Confirmed" : order.charge_status === "rejected" ? "Base total" : "Estimate"}
                  value={`₱${finalTotal.toLocaleString()}`}
                  color="text-[var(--primary)]"
                />
                <FinStat
                  label="Paid"
                  value={paymentsLoading ? "…" : `₱${totalPaid.toLocaleString()}`}
                  color="text-[var(--success)]"
                />
                <FinStat
                  label="Balance"
                  value={`₱${remaining.toLocaleString()}`}
                  color={remaining > 0 ? "text-[var(--warning)] font-bold" : "text-[var(--success)]"}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border border-t-0 border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-xs">
                <span className="text-[var(--text-muted)]">
                  Base: <span className="text-[var(--text)]">₱{baseTotal.toLocaleString()}</span>
                </span>
                <span className={`font-semibold ${chargesTotal >= 0 ? "text-[var(--warning)]" : "text-[var(--success)]"}`}>
                  {chargesTotal >= 0 ? "+" : ""} Adjustments: ₱{chargesTotal.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex-shrink-0 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-4">
              <InfoRow label="Customer" value={customerName} />
              <InfoRow label="Contact" value={phoneNumber} />
              <InfoRow
                label={isPickup ? "Pick up location" : "Shipping destination"}
                value={isPickup ? pickupLocation : deliveryAddress}
              />
            </div>

            <div className="mt-auto flex flex-shrink-0 flex-col gap-3 border-t border-[var(--border)] bg-[var(--surface)] pt-4">
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    Pricing &amp; charges ({safeCharges.length})
                  </span>
                  <span className={`self-start rounded-md border px-2 py-1 text-[10px] font-semibold ${getChargeStatusBadge()}`}>
                    {formatChargeStatusLabel()}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenViewCharges(true)}
                  className="rounded text-xs font-semibold text-[var(--primary)] transition-colors hover:text-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  {isCalculatedViewMode === "edit" ? "Manage pricing →" : "View pricing →"}
                </button>
              </div>

              <div className="grid shrink-0 grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setOpenDetail(true)}
                  className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 text-xs font-semibold text-[var(--text)] transition-all hover:bg-[var(--surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  View design
                </button>
                <button
                  type="button"
                  onClick={handleOpenChat}
                  className="relative h-11 rounded-xl bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--primary-foreground)] transition-all hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  Chat
                  {liveUnreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--danger)] text-[9px] font-semibold text-white shadow-sm">
                      {liveUnreadCount}
                    </span>
                  )}
                </button>
              </div>

              <OrderActionBar
                order={order}
                totalPaid={totalPaid}
                finalTotal={finalTotal}
                paymentsLoading={paymentsLoading}
                hasCharges={safeCharges.length > 0}
                adminId={adminId}
                onOpenFinalize={() => setOpenFinalizeCharges(true)}
                onOpenCancelReview={() => setOpenCancel(true)}
              />

              {hasCancelRequest && (
                <div className="flex items-center justify-center border-t border-[var(--border)] pt-3">
                  <button
                    type="button"
                    onClick={() => setOpenCancel(true)}
                    className="text-xs font-semibold text-[var(--danger)] underline underline-offset-4 transition-colors hover:text-[var(--danger)]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    Review cancellation request
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </details>

      {/* ── MODALS CONTAINER ── */}
      <OrderFullDetailModal open={openDetail} onClose={() => setOpenDetail(false)} order={order} adminTheme />

      {openChat && (
        <ChatModal open={openChat} onClose={() => setOpenChat(false)} order={order} currentUserId={adminId} senderType="admin" customerName={chatCustomerName} />
      )}

      <ChargesModal
        open={openViewCharges}
        onClose={() => setOpenViewCharges(false)}
        orderId={order.id}
        adminId={adminId}
        orderStatus={order.order_status}
        chargeStatus={order.charge_status}
        baseQuoteTotal={baseTotal}
        mode={isCalculatedViewMode}
      />

      {openFinalizeCharges && isCalculatedViewMode === "edit" && (
        <ChargesModal
          open={openFinalizeCharges}
          onClose={() => setOpenFinalizeCharges(false)}
          orderId={order.id}
          adminId={adminId}
          orderStatus={order.order_status}
          chargeStatus={order.charge_status}
          baseQuoteTotal={baseTotal}
          mode="edit"
        />
      )}

      <CancelRequestModal
        open={openCancel}
        onClose={() => setOpenCancel(false)}
        reason={order.cancel_reason ?? ""}
        orderStatus={order.order_status}
        paymentStatus={order.payment_status}
        isLoading={isProcessingCancel}
        onApprove={async () => {
          await approveCancel({ orderId: order.id, adminId });
          setOpenCancel(false);
        }}
        onReject={async (r) => {
          await rejectCancel({ orderId: order.id, adminId, reason: r ?? "" });
          setOpenCancel(false);
        }}
      />
    </>
  );
}

function AdminProgressBar({ status }: { status: OrderStatus }) {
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
  const currentIndex = statusToStep[status];

  return (
    <div
      role="group"
      aria-label={
        status === "cancelled"
          ? "Order cancelled"
          : `Order progress: ${PURCHASE_JOURNEY_STEPS[currentIndex].progressLabel}`
      }
      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-1 py-1"
    >
      {status === "cancelled" ? (
        <p className="py-2 text-center text-[10px] font-bold uppercase tracking-wider text-[var(--danger)]">
          Order cancelled
        </p>
      ) : (
        <>
          <div className="flex w-full items-center justify-between px-2 pt-1">
            {PURCHASE_JOURNEY_STEPS.map((stage, index) => (
              <div key={stage.key} className="flex flex-1 items-center last:flex-none">
                <div className={`h-2 w-2 rounded-full transition-all duration-300 ${index <= currentIndex ? "bg-[var(--primary)]" : "bg-[var(--border)]"}`} />
                {index < PURCHASE_JOURNEY_STEPS.length - 1 && (
                  <div className={`mx-1 h-px flex-1 ${index < currentIndex ? "bg-[var(--primary)]/60" : "bg-[var(--border)]"}`} />
                )}
              </div>
            ))}
          </div>
          <div className="mt-2 flex w-full items-center justify-between px-0.5 text-[9px] font-semibold tracking-tight text-[var(--text-muted)]">
            {PURCHASE_JOURNEY_STEPS.map((stage, index) => (
              <span
                key={stage.key}
                aria-current={index === currentIndex ? "step" : undefined}
                className={`min-w-0 flex-1 whitespace-nowrap text-center ${index <= currentIndex ? "text-[var(--primary)]" : "text-[var(--text-muted)]"}`}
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

function FinStat({ label, value, color = "text-white" }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center justify-center px-1 py-2">
      <p className="mb-1 w-full truncate text-center text-[10px] font-medium text-[var(--text-muted)]">{label}</p>
      <p className={`max-w-full truncate text-sm font-semibold tabular-nums ${color}`}>{value}</p>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-xs font-medium text-[var(--text-muted)]">{label}</span>
      <span className="min-w-0 max-w-[70%] break-words text-right text-sm font-medium leading-relaxed text-[var(--text)]">{value}</span>
    </div>
  );
}