"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Eye, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import AdminInquiryCard from "@/app/components/AdminInquiryCard";
import PageTransition from "@/app/components/PageTransition";
import { useAdminInquiries, type AdminInquiryComposite } from "@/hooks/useAdminInquiry";
import { useUser } from "@/hooks/useUser";

type InquiryFilter = "all" | "attention" | "progress" | "completed";

const INQUIRY_FILTERS: { key: InquiryFilter; label: string }[] = [
  { key: "all", label: "All inquiries" },
  { key: "attention", label: "Needs attention" },
  { key: "progress", label: "In progress" },
  { key: "completed", label: "Completed" },
];

const inquiryNeedsAttention = (inquiry: AdminInquiryComposite) =>
  inquiry.status === "requested" ||
  (inquiry.status === "under_review" &&
    ["none", "rejected"].includes(inquiry.charge_status?.toLowerCase() ?? "none"));

export default function AdminInquiriesPage() {
  const { user } = useUser();
  const currentAdminId = user?.id ?? "";
  const { data: inquiries = [], isLoading, error, refetch } = useAdminInquiries({ limit: 50 });
  const [activeFilter, setActiveFilter] = useState<InquiryFilter>("all");

  const inquiryCounts = useMemo(() => ({
    all: inquiries.length,
    attention: inquiries.filter(inquiryNeedsAttention).length,
    progress: inquiries.filter((inquiry) =>
      inquiry.status !== "completed" &&
      inquiry.status !== "cancelled" &&
      !inquiryNeedsAttention(inquiry)
    ).length,
    completed: inquiries.filter((inquiry) => inquiry.status === "completed").length,
  }), [inquiries]);

  const filteredInquiries = useMemo(() => inquiries.filter((inquiry) => {
    if (activeFilter === "attention") return inquiryNeedsAttention(inquiry);
    if (activeFilter === "progress") {
      return inquiry.status !== "completed" &&
        inquiry.status !== "cancelled" &&
        !inquiryNeedsAttention(inquiry);
    }
    if (activeFilter === "completed") return inquiry.status === "completed";
    return true;
  }), [inquiries, activeFilter]);

  return (
    <PageTransition>
      <main className="admin-orders-page min-h-full p-4 text-[var(--text)] sm:p-6">
        <div className="mx-auto max-w-7xl space-y-6">
          <header className="flex flex-col gap-3 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--primary)]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Operations
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
                Custom inquiries
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
                Review custom furniture requests, prepare quotes, and coordinate with customers.
              </p>
            </div>
            {!isLoading && !error && (
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {inquiries.length} {inquiries.length === 1 ? "inquiry" : "inquiries"}
              </p>
            )}
          </header>

          {isLoading ? (
            <div className="space-y-3" aria-label="Loading inquiries">
              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="h-[4.5rem] animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
                />
              ))}
            </div>
          ) : error ? (
            <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-[var(--danger)]/25 bg-[var(--surface)] p-8 text-center">
              <div className="mb-2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--danger-tint)] text-[var(--danger)]">
                <AlertTriangle className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-sm font-semibold text-[var(--text)]">Couldn’t load inquiries</h2>
              <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-3 text-xs leading-relaxed text-[var(--text-muted)]">
                {error.message || "Please try again in a moment."}
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)] transition hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : inquiries.length === 0 ? (
            <div className="mx-auto flex max-w-xl flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-12 text-center sm:py-14">
              <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--primary)]">
                <Eye className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-semibold tracking-tight text-[var(--text)]">No inquiries found</h2>
                <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-[var(--text-muted)]">
                  Customer-submitted custom furniture requests will appear here.
                </p>
              </div>
            </div>
          ) : (
            <section className="space-y-3" aria-label="Customer inquiries">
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
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${activeFilter === key ? "bg-white/15" : "bg-[var(--surface-alt)]"}`}>
                      {inquiryCounts[key]}
                    </span>
                  </button>
                ))}
              </div>

              {filteredInquiries.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-8 text-center">
                  <p className="text-sm font-semibold text-[var(--text)]">
                    {activeFilter === "attention"
                      ? "No inquiries need attention."
                      : activeFilter === "progress"
                        ? "No inquiries in progress."
                        : "No completed inquiries."}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveFilter("all")}
                    className="mt-2 text-xs font-semibold text-[var(--primary)] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    View all inquiries
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredInquiries.map((inquiry) => {
                    const activeChat = inquiry.conversations?.[0];
                    const conversation = activeChat
                      ? {
                          id: activeChat.id,
                          admin_unread_count: activeChat.admin_unread_count ?? 0,
                          customer_unread_count: activeChat.customer_unread_count ?? 0,
                        }
                      : null;

                    return (
                      <AdminInquiryCard
                        key={inquiry.id}
                        inquiry={inquiry}
                        conversation={conversation}
                        adminId={currentAdminId}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </PageTransition>
  );
}
