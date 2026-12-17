"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useQueries } from "@tanstack/react-query";
import { 
  Plus, 
  Package, 
  AlertTriangle, 
  CheckCircle2,
  ShieldCheck
} from "lucide-react";

import PageTransition from "@/app/components/PageTransition";
import Reveal from "@/app/components/Reveal";
import InquiryCard from "@/app/components/InquiryCard";
import CreateInquiryModal from "@/app/components/InquiryModal"; 
import { useUserInquiries } from "@/hooks/useUserInquiry"; 
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { paymentKeys } from "@/hooks/useFetchPayments";
import { fetchPaymentsByInquiry } from "@/services/payments/fetchPaymentService";
import { inquiryNeedsCustomerAttention } from "@/utils/inquiryCustomerWorkflow";
import type { InquiryData } from "@/hooks/useUserInquiry";

type InquiryFilter = "all" | "attention" | "progress" | "completed";

const INQUIRY_FILTERS: { key: InquiryFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "attention", label: "Needs attention" },
  { key: "progress", label: "In progress" },
  { key: "completed", label: "Completed" },
];

/* ─────────────────────────────────────────────────────────────
    PAYMENT MODAL — Isolated Search Params Boundary
───────────────────────────────────────────────────────────── */
function PaymentSuccessModal() {
  const searchParams = useSearchParams();
  const [referenceCode, setReferenceCode] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const paymentStatus = searchParams.get("payment");
  const paymentOrderId = searchParams.get("orderId");
  const paymentInquiryId = searchParams.get("inquiryId");
  const hasPaymentModal = Boolean(
    paymentStatus === "success" && (paymentOrderId || paymentInquiryId)
  );

  useBodyScrollLock(hasPaymentModal);

  const closeModal = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("payment");
    url.searchParams.delete("paymentId");
    url.searchParams.delete("orderId");
    url.searchParams.delete("inquiryId");
    window.history.replaceState({}, "", url.toString());
    setReferenceCode(null);
    setIsLoading(true);
  };

  // Fetch reference code when modal is shown
  useEffect(() => {
    if (!hasPaymentModal) return;

    const fetchReferenceCode = async () => {
      setIsLoading(true);
      try {
        const { supabase } = await import("@/lib/supabase");
        
        if (paymentInquiryId) {
          // Fetch inquiry reference code
          const { data, error } = await supabase
            .from("inquiries")
            .select("inquiry_reference_code")
            .eq("id", paymentInquiryId)
            .single();
          
          if (!error && data?.inquiry_reference_code) {
            setReferenceCode(data.inquiry_reference_code);
          } else {
            setReferenceCode(null);
          }
        } else if (paymentOrderId) {
          // Fetch order reference code
          const { data, error } = await supabase
            .from("orders")
            .select("order_reference_code")
            .eq("id", paymentOrderId)
            .single();
          
          if (!error && data?.order_reference_code) {
            setReferenceCode(data.order_reference_code);
          } else {
            setReferenceCode(null);
          }
        }
      } catch (err) {
        console.error("Failed to fetch reference code:", err);
        setReferenceCode(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchReferenceCode();
  }, [hasPaymentModal, paymentOrderId, paymentInquiryId]);

  if (!hasPaymentModal) return null;

  const entityId = paymentOrderId || paymentInquiryId || "";
  const isInquiry = !!paymentInquiryId;
  const displayCode = referenceCode || (isInquiry ? `INQ-${entityId?.slice(-6).toUpperCase()}` : entityId?.slice(-6).toUpperCase());

  return (
    <div className="fixed inset-0 z-[100] flex justify-center items-center bg-black/90 backdrop-blur-xl p-4">
      <div className="bg-[#1C1209] border border-[#D4A97A]/30 p-8 rounded-3xl w-full max-w-sm text-center shadow-2xl relative overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-[#D4A97A] to-transparent opacity-50" />

        <div className="mb-6 flex justify-center">
          <div className="bg-emerald-500/10 p-4 rounded-full border border-emerald-500/20">
            <CheckCircle2 className="w-10 h-10 text-emerald-500" />
          </div>
        </div>

        <h2 className="text-white font-bold text-xl tracking-tight mb-2">
          Payment Confirmed
        </h2>
        <p className="text-white/40 text-xs mb-8 leading-relaxed">
          {isInquiry ? (
            <>Transaction successful for Inquiry{" "}</>
          ) : (
            <>Transaction successful for Order{" "}</>
          )}
          <span className="text-[#D4A97A] font-mono">
            {isLoading ? "..." : displayCode}
          </span>
            .{isInquiry ? " Your inquiry has been updated." : " Your order has been updated."}
        </p>

        <button
          onClick={closeModal}
          className="w-full py-4 bg-[#D4A97A] hover:bg-white text-[#0F0A06] text-[10px] font-black uppercase tracking-[0.2em] rounded-xl transition-all active:scale-[0.98]"
        >
          {isInquiry ? "Back to inquiries" : "Back to orders"}
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
    MAIN INQUIRY CONTENT
───────────────────────────────────────────────────────────── */
function InquiryManagementContent() {
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [activeFilter, setActiveFilter] = useState<InquiryFilter>("all");
  const [submittedInquiryId, setSubmittedInquiryId] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const { data: inquiries, isLoading, error, refetch } = useUserInquiries();
  const inquiryList = useMemo(() => inquiries ?? [], [inquiries]);
  const inquiryPaymentSummaries = useQueries({
    queries: inquiryList.map((inquiry) => ({
      queryKey: paymentKeys.byInquiry(inquiry.id),
      queryFn: () => fetchPaymentsByInquiry(inquiry.id),
      staleTime: 5000,
    })),
  });
  const needsAttention = (inquiry: InquiryData) => {
    const inquiryIndex = inquiryList.findIndex((entry) => entry.id === inquiry.id);
    const totalPaid = inquiryPaymentSummaries[inquiryIndex]?.data?.totalPaid ?? 0;
    return inquiryNeedsCustomerAttention(inquiry, totalPaid);
  };
  const inquiryCounts = {
    all: inquiryList.length,
    attention: inquiryList.filter(needsAttention).length,
    progress: inquiryList.filter((inquiry) =>
      inquiry.status !== "completed" &&
      inquiry.status !== "cancelled" &&
      !needsAttention(inquiry)
    ).length,
    completed: inquiryList.filter((inquiry) => inquiry.status === "completed").length,
  };
  const filteredInquiries = inquiryList.filter((inquiry) => {
    if (activeFilter === "attention") return needsAttention(inquiry);
    if (activeFilter === "progress") {
      return inquiry.status !== "completed" &&
        inquiry.status !== "cancelled" &&
        !needsAttention(inquiry);
    }
    if (activeFilter === "completed") return inquiry.status === "completed";
    return true;
  });

  const handleOpenModal = () => setIsModalOpen(true);
  const handleCloseModal = () => setIsModalOpen(false);

  useEffect(() => {
    if (!submittedInquiryId || !inquiryList.some((inquiry) => inquiry.id === submittedInquiryId)) return;
    document.getElementById(`inquiry-${submittedInquiryId}`)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [submittedInquiryId, inquiryList]);

  // Balanced Synchronization Realtime Handler for Post-checkout hooks
  useEffect(() => {
    const paymentStatus = searchParams.get("payment");
    const paymentOrderId = searchParams.get("orderId");
    const paymentInquiryId = searchParams.get("inquiryId");

    if (paymentStatus === "success" && (paymentOrderId || paymentInquiryId)) {
      // 150ms debounce window protects against remote pipeline execution lag
      const syncTimeout = setTimeout(() => {
        refetch();
      }, 150);

      return () => clearTimeout(syncTimeout);
    }
  }, [searchParams, refetch]);

  return (
    <div className="customer-inquiries-page relative bg-[var(--bg)] min-h-screen font-sans text-[var(--text)] antialiased selection:bg-[var(--accent)]/20">
      {/* AMBIENT CANVAS BACKGROUND OVERLAY */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="top-0 -right-40 absolute bg-[#7A4E2D]/5 blur-[120px] rounded-full w-[500px] h-[500px]" />
      </div>

      <main className="relative z-10 pt-8 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
        
        {/* PAGE HEADER */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-white/5">
          <Reveal>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[#A68056] uppercase text-[10px] font-black tracking-[0.2em]">
                <ShieldCheck className="w-3.5 h-3.5" /> My account
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight uppercase font-mono">
                My inquiries
              </h1>
              <p className="text-white/40 text-sm max-w-2xl leading-relaxed">
                Track your requests, review quotes, and message the workshop.
              </p>
            </div>
          </Reveal>

          <div className="flex items-center gap-3 w-full md:w-auto shrink-0">
            <button 
              onClick={handleOpenModal}
              className="flex items-center justify-center gap-2 bg-[#D4A97A] hover:bg-[#C4976A] active:scale-95 px-5 h-9 rounded-xl font-bold text-[#1C1209] text-[10px] uppercase tracking-wider transition-all shadow-lg shadow-[#D4A97A]/10 w-full md:w-fit"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" /> New inquiry
            </button>
          </div>
        </div>

        {/* COMPOSER APP LAYER DISPATCH FLOW STATES */}
        {isLoading ? (
          /* MATRIX SHIMMER LOADING COMPONENT OVERLAY (Synced directly with high-density admin cards) */
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div 
                key={i} 
                className="animate-pulse flex h-[4.5rem] items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4"
              >
                <div className="space-y-2">
                  <div className="h-3.5 w-36 rounded bg-[var(--surface-alt)]" />
                  <div className="h-3 w-48 max-w-[50vw] rounded bg-[var(--surface-alt)]" />
                </div>
                <div className="h-6 w-20 rounded-full bg-[var(--surface-alt)]" />
                <div className="hidden h-8 w-24 rounded bg-[var(--surface-alt)] sm:block" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-8 bg-red-950/10 border border-red-900/20 rounded-3xl text-center max-w-xl mx-auto space-y-4 animate-in fade-in duration-200">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-red-500/10 text-red-400 mb-2">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-red-200">Couldn’t load your inquiries</h3>
            <p className="text-xs text-red-400/80 font-mono max-w-md mx-auto leading-relaxed bg-black/30 p-3 rounded-xl border border-red-900/30">
              {error instanceof Error ? error.message : "Please try again in a moment."}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#D4A97A] hover:text-white bg-[#D4A97A]/5 hover:bg-[#D4A97A]/10 border border-[#D4A97A]/20 px-4 py-2 rounded-lg transition-all"
            >
              Try again
            </button>
          </div>
        ) : !inquiries || inquiries.length === 0 ? (
          <div className="mx-auto flex max-w-xl flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-12 text-center sm:py-14">
            <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--primary)]">
              <Package className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-semibold tracking-tight text-[var(--text)]">
                No inquiries yet.
              </h2>
              <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-[var(--text-muted)]">
                Send us a custom request and we’ll help you plan it.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenModal}
              className="mt-1 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-xs font-semibold text-[var(--primary-foreground)] transition hover:bg-[var(--primary-hover)]"
            >
              <Plus className="h-4 w-4" />
              New inquiry
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap" role="group" aria-label="Filter inquiries">
              {INQUIRY_FILTERS.map(({ key, label }) => (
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
                    {inquiryCounts[key]}
                  </span>
                </button>
              ))}
            </div>
            {filteredInquiries.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-8 text-center">
                <p className="text-sm font-semibold text-[var(--text)]">{activeFilter === "attention" ? "No inquiries need your attention." : activeFilter === "progress" ? "No inquiries in progress." : "No completed inquiries."}</p>
                <button type="button" onClick={() => setActiveFilter("all")} className="mt-2 text-xs font-semibold text-[var(--primary)] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]">
                  View all inquiries
                </button>
              </div>
            ) : (
              <>
                {filteredInquiries.map((inquiry) => {
                  const conversation = inquiry.conversations?.[0] || undefined;

                  return (
                    <InquiryCard
                      key={inquiry.id}
                      inquiry={inquiry}
                      conversation={conversation}
                      userId={inquiry.user_id}
                      autoOpen={inquiry.id === submittedInquiryId}
                    />
                  );
                })}
              </>
            )}
          </div>
        )}
      </main>

      {/* RENDER INQUIRY SUBMISSION CREATION WIZARD */}
      <CreateInquiryModal 
        isOpen={isModalOpen} 
        onClose={handleCloseModal} 
        onSubmitted={(inquiryId) => {
          setSubmittedInquiryId(inquiryId);
          setActiveFilter("all");
        }}
      />

      {/* ISOLATED PAYMENT SUCCESS MODAL CONFIGURATION PORTAL */}
      <Suspense fallback={null}>
        <PaymentSuccessModal />
      </Suspense>
    </div>
  );
}

export default function InquiryManagementPage() {
  return (
    <PageTransition>
      <Suspense fallback={null}>
        <InquiryManagementContent />
      </Suspense>
    </PageTransition>
  );
}