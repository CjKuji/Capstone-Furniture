type InquiryChargeForTotal = {
  amount: number;
  is_additive: boolean;
};

export type CustomerInquiryActionState = {
  status: string;
  charge_status?: string | null;
  final_total_price?: number | null;
  inquiry_charges?: InquiryChargeForTotal[] | null;
};

export function inquiryNeedsQuoteReview(inquiry: CustomerInquiryActionState): boolean {
  return inquiry.status === "quote_ready" ||
    (inquiry.status === "under_review" && inquiry.charge_status === "pending");
}

export function getInquiryFinalTotal(inquiry: CustomerInquiryActionState): number {
  const chargesTotal = (inquiry.inquiry_charges ?? []).reduce(
    (total, charge) => charge.is_additive
      ? total + Number(charge.amount ?? 0)
      : total - Number(charge.amount ?? 0),
    0
  );

  return inquiry.charge_status === "accepted" &&
    inquiry.final_total_price !== null &&
    inquiry.final_total_price !== undefined
    ? Number(inquiry.final_total_price)
    : chargesTotal;
}

export function inquiryHasPaymentDue(
  inquiry: CustomerInquiryActionState,
  finalTotal: number,
  totalPaid: number
): boolean {
  return inquiry.status !== "cancelled" &&
    (inquiry.charge_status === "accepted" || inquiry.status === "awaiting_payment") &&
    finalTotal > 0 &&
    finalTotal - totalPaid > 0;
}

export function inquiryNeedsCustomerAttention(
  inquiry: CustomerInquiryActionState,
  totalPaid = 0
): boolean {
  return inquiryNeedsQuoteReview(inquiry) ||
    inquiryHasPaymentDue(inquiry, getInquiryFinalTotal(inquiry), totalPaid);
}
