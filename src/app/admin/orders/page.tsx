"use client";

import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Box, ClipboardList, RefreshCw, LoaderCircle } from "lucide-react";

import {
  useAdminOrders,
  useAdminOrderActions,
} from "@/hooks/useAdminOrders";

import {
  useConversationList,
  type Conversation,
} from "@/hooks/useConversationList";

import type { OrderAdmin } from "@/types/order";
import OrderAdminCard from "@/app/components/OrderAdminCard";
import { supabase } from "@/lib/supabase";
import { paymentKeys } from "@/hooks/useFetchPayments";

type OrderFilter = "all" | "attention" | "progress" | "completed";

const ORDER_FILTERS: { key: OrderFilter; label: string }[] = [
  { key: "all", label: "All orders" },
  { key: "attention", label: "Needs attention" },
  { key: "progress", label: "In progress" },
  { key: "completed", label: "Completed" },
];

const orderNeedsAttention = (order: OrderAdmin) =>
  order.order_status === "requested" ||
  order.cancel_status === "requested" ||
  order.payment_status === "rejected" ||
  order.payment_status === "refunded" ||
  order.order_status === "awaiting_payment" ||
  order.order_status === "payment_verification" ||
  (order.order_status === "accepted" &&
    ["none", "pending", "rejected"].includes(order.charge_status ?? "none")) ||
  (order.order_status === "accepted" &&
    order.charge_status === "accepted" &&
    order.payment_status !== "fully_paid") ||
  (["ready_for_pickup", "ready_for_shipment"].includes(order.order_status) &&
    order.payment_status !== "fully_paid");

export default function AdminOrdersPage() {
  const {
    data: orders = [],
    isLoading,
    isError,
    isFetching,
  } = useAdminOrders();
  const { invalidateOrders } = useAdminOrderActions();
  const queryClient = useQueryClient();
  const [activeFilter, setActiveFilter] = useState<OrderFilter>("all");

  /* ================= AUTH ================= */
  const [adminId, setAdminId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const getAdmin = async () => {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (!mounted) return;
        if (error || !data.user) {
          setAdminId(null);
        } else {
          setAdminId(data.user.id);
        }
      } catch (err) {
        console.error("ADMIN_AUTH_ERROR", err);
        if (mounted) setAdminId(null);
      } finally {
        if (mounted) setAuthLoading(false);
      }
    };
    getAdmin();
    return () => {
      mounted = false;
    };
  }, []);

  /* ================= REALTIME SUBSCRIPTION ================= */
  useEffect(() => {
    const channel = supabase
      .channel("admin-orders-live-sync")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
        },
        (payload) => {
          console.log("Realtime change detected:", payload.eventType);
          invalidateOrders();
        }
      )
      .subscribe();

    const paymentsChannel = supabase
      .channel("admin-order-payments-live-sync")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "payments",
        },
        (payload) => {
          const newPayment = payload.new as { order_id?: string | null };
          const oldPayment = payload.old as { order_id?: string | null };
          const orderId = newPayment?.order_id || oldPayment?.order_id;

          if (orderId) {
            void queryClient.invalidateQueries({
              queryKey: paymentKeys.byOrder(orderId),
            });
            void invalidateOrders();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(paymentsChannel);
    };
  }, [invalidateOrders, queryClient]);

  /* ================= CONVERSATIONS ================= */
  const { conversations } = useConversationList({
    userId: adminId ?? "",
    role: "admin",
  });

  const conversationMap = useMemo(() => {
    return new Map<string, Conversation>(
      conversations
        .filter((c): c is Conversation & { order_id: string } => !!c.order_id)
        .map((c) => [c.order_id, c])
    );
  }, [conversations]);

  const orderCounts = useMemo(() => ({
    all: orders.length,
    attention: orders.filter(orderNeedsAttention).length,
    progress: orders.filter((order) =>
      order.order_status !== "completed" &&
      order.order_status !== "cancelled" &&
      !orderNeedsAttention(order)
    ).length,
    completed: orders.filter((order) => order.order_status === "completed").length,
  }), [orders]);

  const filteredOrders = useMemo(() => orders.filter((order) => {
    if (activeFilter === "attention") return orderNeedsAttention(order);
    if (activeFilter === "progress") {
      return order.order_status !== "completed" &&
        order.order_status !== "cancelled" &&
        !orderNeedsAttention(order);
    }
    if (activeFilter === "completed") return order.order_status === "completed";
    return true;
  }), [orders, activeFilter]);

  /* ================= CONTROL SEQUENCE LOAD BALANCERS ================= */
  
  // 1. Authenticating over the network baseline check
  if (authLoading) {
    return (
      <main className="admin-orders-page min-h-full p-4 text-[var(--text)] sm:p-6">
        <div className="animate-pulse space-y-6">
          <div className="h-6 w-48 rounded-xl bg-[var(--surface-alt)]" />
          <div className="space-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-48 rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
              />
            ))}
          </div>
        </div>
      </main>
    );
  }

  // 2. Reject if auth complete and zero permission matching verified ID
  if (!adminId) {
    return (
      <main className="admin-orders-page flex min-h-full items-center justify-center p-6 text-[var(--text-muted)]">
        <div className="text-center">
          <p className="text-sm tracking-wide font-medium">
            You don’t have permission to view admin orders.
          </p>
        </div>
      </main>
    );
  }

  // 3. Fallback error state layout handling if network pipelines break down
  if (isError && orders.length === 0) {
    return (
      <main className="admin-orders-page flex min-h-full items-center justify-center p-6">
        <div className="text-center text-[var(--danger)]">
          <p className="text-sm font-medium">
            Couldn’t load orders. Please try again.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[var(--danger)]/30 bg-[var(--surface)] px-4 py-2.5 text-xs font-semibold text-[var(--danger)] transition hover:bg-[var(--surface-alt)]"
          >
            <RefreshCw className="w-3 h-3" />
            Retry Connection
          </button>
        </div>
      </main>
    );
  }

  // 4. Genuine initial load placeholder tracking (empty cache data array)
  if (orders.length === 0 && isLoading) {
    return (
      <main className="admin-orders-page min-h-full p-4 text-[var(--text)] sm:p-6">
        <div className="animate-pulse space-y-6">
          <div className="h-6 w-48 rounded-xl bg-[var(--surface-alt)]" />
          <div className="space-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-48 rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
              />
            ))}
          </div>
        </div>
      </main>
    );
  }

  /* ================= MAIN CONTENT UI ================= */
  return (
    <main className="admin-orders-page min-h-full p-4 text-[var(--text)] sm:p-6">
      <div className="mx-auto max-w-7xl space-y-5 sm:space-y-6">
        <header className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-end">
          <div>
            <div className="mb-1 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1 text-[9px] font-semibold uppercase tracking-widest text-[var(--primary)]">
              <ClipboardList className="h-3 w-3" />
              Admin workspace
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
              Orders <span className="text-[var(--primary)]">Management</span>
            </h1>
            <p className="mt-1 text-xs text-[var(--text-muted)] sm:text-sm">
              Review customer orders, update progress, and coordinate fulfillment.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 self-start rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[10px] font-semibold text-[var(--text-muted)] sm:self-auto">
            {isFetching ? (
              <div className="flex items-center gap-1.5 text-[var(--primary)]" role="status">
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                <span>Updating orders…</span>
              </div>
            ) : (
              <>
                <span className="h-2 w-2 rounded-full bg-[var(--success)]" />
                <span>Live updates enabled</span>
              </>
            )}
          </div>
        </header>

      {orders.length === 0 ? (
        <div className="mx-auto flex max-w-xl flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-12 text-center sm:py-16">
          <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--primary)]">
            <Box className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold tracking-tight text-[var(--text)]">
            No orders yet
          </p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--text-muted)]">
            Customer orders will appear here when they are placed.
          </p>
        </div>
      ) : (
        <section className="space-y-3" aria-label="Customer orders">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap" role="group" aria-label="Filter orders">
            {ORDER_FILTERS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveFilter(key)}
                aria-pressed={activeFilter === key}
                className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  activeFilter === key
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]"
                }`}
              >
                {label}
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  activeFilter === key ? "bg-white/15" : "bg-[var(--surface-alt)]"
                }`}>
                  {orderCounts[key]}
                </span>
              </button>
            ))}
          </div>
          {filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-8 text-center">
              <p className="text-sm font-semibold text-[var(--text)]">
                {activeFilter === "attention" ? "No orders need attention." : activeFilter === "progress" ? "No orders in progress." : "No completed orders."}
              </p>
              <button
                type="button"
                onClick={() => setActiveFilter("all")}
                className="mt-2 text-xs font-semibold text-[var(--primary)] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                View all orders
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => (
                <OrderAdminCard
                  key={order.id}
                  order={order}
                  adminId={adminId}
                  conversation={conversationMap.get(order.id)}
                />
              ))}
            </div>
          )}
        </section>
      )}
      </div>
    </main>
  );
}