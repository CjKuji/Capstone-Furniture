import { supabase } from "@/lib/supabase";
import type { OrderStatus } from "@/types/enums";
import type { OrderRow } from "@/types/order";
import type { Database } from "@/types/supabase";

type HandoffEstimate = {
  from: string;
  to: string;
};

type OrderFlowUpdate = Database["public"]["Tables"]["orders"]["Update"] & {
  estimated_handoff_from?: string | null;
  estimated_handoff_to?: string | null;
};

function isValidDateOnly(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * =========================================================
 * INTERNAL HELPER
 * =========================================================
 */
async function getOrder(orderId: string) {
  const { data, error } = await supabase
    .from("orders")
    .select("id, order_status, delivery_method, payment_status, charge_status")
    .eq("id", orderId)
    .single();

  if (error) throw new Error(error.message);
  if (!data) throw new Error(`Order with ID ${orderId} not found`);
  
  return data;
}

async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  additionalPayload: OrderFlowUpdate = {}
) {
  const { data, error } = await supabase
    .from("orders")
    .update({
      order_status: status,
      updated_at: new Date().toISOString(),
      ...additionalPayload,
    })
    .eq("id", orderId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Failed to update order status: No data returned");
  
  return data;
}

/**
 * =========================================================
 * ACCEPT ORDER
 * =========================================================
 */
export async function acceptOrder(params: {
  orderId: string;
  adminId: string;
}) {
  const { orderId, adminId } = params;

  if (!orderId) throw new Error("orderId is required");
  if (!adminId) throw new Error("adminId is required");

  const order = await getOrder(orderId);

  if (order.order_status !== "requested") {
    throw new Error("Only requested orders can be accepted");
  }

  return updateOrderStatus(orderId, "accepted", {
    charge_status: "pending",
  });
}

/**
 * =========================================================
 * START PRODUCTION
 * =========================================================
 */
export async function startProduction(
  orderId: string,
  estimate: HandoffEstimate
): Promise<OrderRow> {
  if (!estimate || !isValidDateOnly(estimate.from) || !isValidDateOnly(estimate.to)) {
    throw new Error("Enter valid start and end dates for the estimated handoff window");
  }
  if (estimate.to < estimate.from) {
    throw new Error("The estimate end date must be on or after the start date");
  }

  const order = await getOrder(orderId);

  if (order.order_status !== "accepted" && order.order_status !== "awaiting_payment") {
    throw new Error("Order must be accepted before starting production");
  }
  if (order.charge_status !== "accepted") {
    throw new Error("Pricing must be finalized and accepted before production");
  }

  if (
    order.payment_status !== "partially_paid" &&
    order.payment_status !== "fully_paid"
  ) {
    throw new Error(
      "Cannot start production: requires partial or full payment"
    );
  }

  const updatedOrder = await updateOrderStatus(orderId, "in_production", {
    production_started_at: new Date().toISOString(),
    estimated_handoff_from: estimate.from,
    estimated_handoff_to: estimate.to,
  });

  return updatedOrder as unknown as OrderRow;
}

/**
 * =========================================================
 * MARK READY (BRANCH BASED ON DELIVERY METHOD)
 * =========================================================
 */
export async function markOrderReady(orderId: string) {
  const order = await getOrder(orderId);

  if (order.order_status !== "in_production") {
    throw new Error("Order must be in production");
  }
  if (order.charge_status !== "accepted") {
    throw new Error("Pricing must be accepted before marking the order ready");
  }

  if (order.delivery_method === "pickup") {
    return updateOrderStatus(orderId, "ready_for_pickup");
  }

  return updateOrderStatus(orderId, "ready_for_shipment");
}

/**
 * =========================================================
 * DISPATCH ORDER
 * =========================================================
 */
export async function dispatchOrder(orderId: string) {
  const order = await getOrder(orderId);

  if (order.delivery_method === "pickup") {
    throw new Error("Pickup orders cannot be dispatched");
  }

  if (order.order_status !== "ready_for_shipment") {
    throw new Error("Order not ready for shipment");
  }
  if (order.charge_status !== "accepted") {
    throw new Error("Pricing must be accepted before dispatch");
  }
  if (order.payment_status !== "fully_paid") {
    throw new Error("The order must be fully paid before dispatch");
  }

  return updateOrderStatus(orderId, "shipped");
}

/**
 * =========================================================
 * COMPLETE ORDER
 * =========================================================
 */
export async function completeOrder(orderId: string) {
  const order = await getOrder(orderId);

  if (order.payment_status !== "fully_paid") {
    throw new Error("The order must be fully paid before completion");
  }
  if (order.charge_status !== "accepted") {
    throw new Error("Pricing must be accepted before completion");
  }

  // PICKUP FLOW
  if (order.delivery_method === "pickup") {
    if (order.order_status !== "ready_for_pickup") {
      throw new Error("Order not ready for pickup completion");
    }

    return updateOrderStatus(orderId, "completed");
  }

  // DELIVERY FLOW
  if (order.delivery_method === "delivery" || order.delivery_method === "shipping") {
    if (order.order_status !== "shipped") {
      throw new Error("Order must be shipped before completion");
    }

    return updateOrderStatus(orderId, "completed");
  }

  throw new Error("Invalid delivery method");
}

/**
 * =========================================================
 * ADD ORDER CHARGE
 * =========================================================
 */
export async function addOrderCharge(params: {
  orderId: string;
  type: string;
  label?: string;
  amount: number;
  isAdditive?: boolean;
  createdBy: string;
}) {
  const {
    orderId,
    type,
    label,
    amount,
    isAdditive = true,
    createdBy,
  } = params;

  if (!orderId) throw new Error("orderId is required");
  if (!type) throw new Error("type is required");
  if (amount === undefined || amount === null)
    throw new Error("amount is required");
  if (!createdBy) throw new Error("createdBy is required");

  const { data, error } = await supabase
    .from("order_charges")
    .insert({
      order_id: orderId,
      type,
      label: label ?? null,
      amount,
      is_additive: isAdditive,
      created_by: createdBy,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  await recalculateOrderTotal(orderId);

  return data;
}

/**
 * =========================================================
 * RECALCULATE TOTAL
 * =========================================================
 * Fixed: Repaired variable destructuring mapping for Postgrest response
 */
export async function recalculateOrderTotal(orderId: string) {
  // Fixed error mapping destructure here
  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("quote_total_price")
    .eq("id", orderId)
    .single();

  if (orderError) throw new Error(orderError.message);
  if (!order) throw new Error(`Order with ID ${orderId} not found to recalculate`);

  const { data: charges, error: chargesError } = await supabase
    .from("order_charges")
    .select("amount, is_additive")
    .eq("order_id", orderId);

  if (chargesError) throw new Error(chargesError.message);

  const totalCharges = (charges ?? []).reduce((sum, c) => {
    return c.is_additive
      ? sum + Number(c.amount)
      : sum - Number(c.amount);
  }, 0);

  const base = Number(order.quote_total_price ?? 0);
  const finalTotal = base + totalCharges;

  await supabase
    .from("orders")
    .update({
      final_total_price: finalTotal,
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId);

  return {
    base,
    totalCharges,
    finalTotal,
  };
}