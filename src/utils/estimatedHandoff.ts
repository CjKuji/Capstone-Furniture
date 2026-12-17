import type { DeliveryMethod } from "@/types/enums";

type HandoffEstimate = {
  delivery_method?: DeliveryMethod;
  estimated_handoff_from?: string;
  estimated_handoff_to?: string;
};

function formatDate(value: string, includeYear: boolean): string | null {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;

  return date.toLocaleDateString("en-PH", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" as const } : {}),
  });
}

export function formatEstimatedHandoff(estimate: HandoffEstimate): string | null {
  const from = estimate.estimated_handoff_from;
  const to = estimate.estimated_handoff_to;
  if (!from || !to || to < from) return null;

  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const formattedFrom = formatDate(from, !sameYear);
  const formattedTo = formatDate(to, true);
  if (!formattedFrom || !formattedTo) return null;

  const label =
    estimate.delivery_method === "pickup"
      ? "Estimated ready for pickup"
      : estimate.delivery_method === "delivery"
        ? "Estimated delivery"
        : "Estimated handoff";

  const dateRange =
    from === to ? formattedTo : `${formattedFrom} – ${formattedTo}`;

  return `${label}: ${dateRange}`;
}
