"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AdminDashboardData } from "@/services/dashboardService";
import { useUser } from "@/hooks/useUser";
import { useAdminDashboard } from "@/hooks/useAdminDashboard";
import AdminDemandForecast from "@/app/components/AdminDemandForecast";
import { 
  FileText, 
  Hammer, 
  Layers, 
  Truck, 
  Package, 
  ShoppingCart,
  TrendingUp, 
  Activity, 
  AlertCircle, 
  Users, 
  Calendar, 
  Filter,
  X,
  ArrowUpRight,
  ClipboardList
} from "lucide-react";

interface UserWithProfile {
  email?: string;
  profile?: {
    email?: string;
  };
}

/* =========================================================
   PAGE COMPONENT
========================================================= */
export default function AdminDashboard() {
  const { user } = useUser();
  const router = useRouter();

  const typedUser = user as UserWithProfile | null;
  const email = typedUser?.email ?? typedUser?.profile?.email ?? null;

  // --- Core Dashboard State via React Query (Live Updates) ---
  const { data, isLoading } = useAdminDashboard({ subscribeToUpdates: false });

  // Provide a safe default when data is not yet available
  const safeData: AdminDashboardData = data ?? {
    pendingQuotes: 0,
    unreadMessages: 0,
    paidAwaitingProduction: 0,
    pendingStoreOrdersCount: 0,
    pendingCustomRequestsCount: 0,
    totalFurnitureCatalogCount: 0,
    currentUsersCount: 0,
    activeOrdersCount: 0,
    activeInquiriesCount: 0,
    completedOrdersCount: 0,
    completedInquiriesCount: 0,
    activeProduction: 0,
    partiallyPaidQueue: { readyForPickupCount: 0, readyForDeliveryCount: 0 },
    fullyPaidQueue: { readyForPickupCount: 0, readyForDeliveryCount: 0 },
    recentActivity: [],
  };
  
  // --- Chronological Filter States ---
  const [selectedMonth, setSelectedMonth] = useState<string>("ALL");
  const [selectedYear, setSelectedYear] = useState<string>("ALL");

  // --- Dynamic Option Mappings Derived From Activity Logs ---
  const { availableYears, availableMonths } = useMemo(() => {
    const yearsSet = new Set<string>();
    const monthsMap = new Map<number, string>();

    safeData.recentActivity.forEach((log) => {
      if (!log.createdAt) return;
      const date = new Date(log.createdAt);
      if (isNaN(date.getTime())) return;

      yearsSet.add(date.getFullYear().toString());
      monthsMap.set(date.getMonth(), date.toLocaleString("default", { month: "long" }));
    });

    const sortedYears = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
    const sortedMonths = Array.from(monthsMap.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([, monthName]) => monthName);

    return {
      availableYears: sortedYears,
      availableMonths: sortedMonths
    };
  }, [safeData.recentActivity]);

  // --- Reactive Sorting & Filter Evaluation (Ensures Newest Stays on Top) ---
  const filteredActivity = useMemo(() => {
    return safeData.recentActivity
      .filter((log) => {
        if (!log.createdAt) return true;
        const date = new Date(log.createdAt);
        if (isNaN(date.getTime())) return true;

        const logYear = date.getFullYear().toString();
        const logMonth = date.toLocaleString("default", { month: "long" });

        const matchesYear = selectedYear === "ALL" || logYear === selectedYear;
        const matchesMonth = selectedMonth === "ALL" || logMonth === selectedMonth;

        return matchesYear && matchesMonth;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [safeData.recentActivity, selectedMonth, selectedYear]);

  const isFiltering = selectedMonth !== "ALL" || selectedYear !== "ALL";

  const clearFilters = () => {
    setSelectedMonth("ALL");
    setSelectedYear("ALL");
  };

  return (
    <main className="admin-dashboard mx-auto min-h-screen max-w-screen-2xl space-y-8 bg-[var(--bg)] p-4 font-sans text-[var(--text)] antialiased sm:space-y-9 sm:p-6 lg:p-8 print:bg-white print:text-black">
      
      {/* =========================================================
          SECTION 0: HEADER
          ========================================================= */}
      <header className="flex flex-col gap-4 border-b border-[var(--border)] pb-6 sm:pb-7 md:flex-row md:items-end md:justify-between print:border-black/20">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-medium text-[var(--primary)] print:bg-amber-50">
            <ClipboardList size={14} />
            Admin workspace
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text)] print:text-black sm:text-3xl">
              Operations dashboard
            </h1>
            <p className="mt-1.5 text-sm text-[var(--text-muted)] print:text-black/60">
              {email ? `Logged in as: ${email}` : "System status monitor active"}
            </p>
          </div>
        </div>

        <div className="flex w-fit items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs print:shadow-none">
          <span className="relative flex h-2 w-2 print:hidden">
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--success)]"></span>
          </span>
          <span className="font-medium text-[var(--text-muted)] print:text-black/70">
            Database status <span className="ml-1 font-semibold text-[var(--success)] print:text-emerald-700">Synced</span>
          </span>
        </div>
      </header>

      {/* =========================================================
          SECTION 1: ACTION ITEMS & METRICS
          ========================================================= */}
      <section aria-labelledby="action-items-title" className="space-y-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h2 id="action-items-title" className="text-lg font-semibold tracking-tight text-[var(--text)] print:text-black">
              Work queues
            </h2>
          </div>
          <p className="text-sm text-[var(--text-muted)]">Current order, inquiry, and production workload.</p>
        </div>
        
        {isLoading && !data ? (
          <div className="grid grid-cols-1 gap-4 print:hidden sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-36 rounded-2xl border border-white/[0.1] bg-white/[0.03] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <DashboardCard
              label="Active orders"
              description="Orders still in progress"
              value={safeData.activeOrdersCount}
              href="/admin/orders"
              tone={safeData.activeOrdersCount > 0 ? "warning" : "default"}
              icon={ShoppingCart}
            />
            <DashboardCard
              label="Active inquiries"
              description="Customer requests needing review"
              value={safeData.activeInquiriesCount}
              href="/admin/inquiry"
              tone={safeData.activeInquiriesCount > 0 ? "warning" : "default"}
              icon={AlertCircle}
            />
            <DashboardCard
              label="Orders staged"
              description="Paid orders awaiting production"
              value={safeData.pendingStoreOrdersCount}
              href="/admin/orders"
              tone={safeData.pendingStoreOrdersCount > 0 ? "warning" : "default"}
              icon={Hammer}
            />
            <DashboardCard
              label="Inquiries staged"
              description="Deposit-paid requests awaiting production"
              value={safeData.pendingCustomRequestsCount}
              href="/admin/inquiry"
              tone={safeData.pendingCustomRequestsCount > 0 ? "warning" : "default"}
              icon={FileText}
            />
            <DashboardCard
              label="In production"
              description="Items currently being built"
              value={safeData.activeProduction}
              tone={safeData.activeProduction > 0 ? "warning" : "default"}
              icon={Activity}
            />
          </div>
        )}
      </section>

      <section aria-labelledby="store-overview-title" className="space-y-5">
        <div>
          <h2 id="store-overview-title" className="text-lg font-semibold tracking-tight text-[var(--text)] print:text-black">
            Store overview
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">Catalog and customer totals.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DashboardCard
            label="Total products"
            description="Active catalog listings"
            value={safeData.totalFurnitureCatalogCount}
            href="/admin/furniture"
            icon={Layers}
          />
          <DashboardCard
            label="Customers"
            description="Registered user accounts"
            value={safeData.currentUsersCount}
            icon={Users}
          />
        </div>
      </section>

      {/* =========================================================
          SECTION 2: LOGISTICS WORKFLOW PILLOWS
          ========================================================= */}
      <div className="space-y-5">
        <div className="flex items-center space-x-2">
          <Truck size={14} className="text-white/50 print:text-black/50" />
          <h2 className="text-lg font-semibold tracking-tight text-white print:text-black">Fulfillment & logistics</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
          
          {/* PARTIAL PAYMENTS WORK QUEUE */}
          <div className="admin-panel bg-white/[0.01] border border-white/[0.1] print:border-black/20 rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition duration-200 relative print:shadow-none">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-yellow-500 print:shadow-none" />
                <h3 className="text-sm font-semibold text-white/90 print:text-black/80">Partial payment balances</h3>
              </div>
              
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="admin-subpanel bg-white/[0.01] border border-white/[0.06] print:border-black/10 rounded-xl p-4 flex flex-col justify-between hover:bg-white/[0.02] transition duration-200">
                  <p className="text-xs text-white/50 print:text-black/60 flex items-center gap-2 font-semibold tracking-wide">
                    <Truck size={15} className="text-yellow-500 shrink-0" /> <span>Shipments awaiting payment</span>
                  </p>
                  <p className="mt-3 text-3xl font-semibold tabular-nums text-white print:text-black">{isLoading ? "..." : safeData.partiallyPaidQueue.readyForDeliveryCount}</p>
                  <span className="mt-2 block text-xs font-normal text-white/50 print:text-black/50">Full payment is required before dispatch.</span>
                </div>
                
                <div className="admin-subpanel bg-white/[0.01] border border-white/[0.06] print:border-black/10 rounded-xl p-4 flex flex-col justify-between hover:bg-white/[0.02] transition duration-200">
                  <p className="text-xs text-white/50 print:text-black/60 flex items-center gap-2 font-semibold tracking-wide">
                    <Package size={15} className="text-purple-400 print:text-purple-700 shrink-0" /> <span>Pickups awaiting payment</span>
                  </p>
                  <p className="mt-3 text-3xl font-semibold tabular-nums text-white print:text-black">{isLoading ? "..." : safeData.partiallyPaidQueue.readyForPickupCount}</p>
                  <span className="mt-2 block text-xs font-normal text-white/50 print:text-black/50">Collect the remaining balance at pickup.</span>
                </div>
              </div>
            </div>
            <p className="mt-4 border-t border-white/[0.06] pt-3 text-xs font-normal leading-relaxed text-white/50 print:border-black/10 print:text-black/50">
              Production is complete; orders remain here until the balance is paid and dispatch is approved.
            </p>
          </div>

          {/* FULLY PAID DISPATCH PIPELINE */}
          <div className="admin-panel bg-white/[0.01] border border-white/[0.1] print:border-black/20 rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition duration-200 print:shadow-none">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 print:shadow-none" />
                <h3 className="text-sm font-semibold text-white/90 print:text-black/80">Paid orders ready to dispatch</h3>
              </div>
              
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="admin-subpanel bg-white/[0.01] border border-white/[0.06] print:border-black/10 rounded-xl p-4 flex flex-col justify-between hover:bg-white/[0.02] transition duration-200">
                  <p className="text-xs text-white/50 print:text-black/60 flex items-center gap-2 font-semibold tracking-wide">
                    <Truck size={15} className="text-emerald-400 print:text-emerald-700 shrink-0" /> <span>Delivery and transit</span>
                  </p>
                  <p className="mt-3 text-3xl font-semibold tabular-nums text-white print:text-black">{isLoading ? "..." : safeData.fullyPaidQueue.readyForDeliveryCount}</p>
                  <span className="mt-2 block text-xs font-normal text-white/50 print:text-black/50">Cleared for delivery or already in transit.</span>
                </div>
                
                <div className="admin-subpanel bg-white/[0.01] border border-white/[0.06] print:border-black/10 rounded-xl p-4 flex flex-col justify-between hover:bg-white/[0.02] transition duration-200">
                  <p className="text-xs text-white/50 print:text-black/60 flex items-center gap-2 font-semibold tracking-wide">
                    <Package size={15} className="text-blue-400 print:text-blue-700 shrink-0" /> <span>Ready for pickup</span>
                  </p>
                  <p className="mt-3 text-3xl font-semibold tabular-nums text-white print:text-black">{isLoading ? "..." : safeData.fullyPaidQueue.readyForPickupCount}</p>
                  <span className="mt-2 block text-xs font-normal text-white/50 print:text-black/50">Ready for customer collection.</span>
                </div>
              </div>
            </div>
            <p className="mt-4 border-t border-white/[0.06] pt-3 text-xs font-normal leading-relaxed text-white/50 print:border-black/10 print:text-black/50">
              Items leave this queue automatically when their status changes to completed.
            </p>
          </div>

        </div>
      </div>

      {/* =========================================================
          SECTION 3: REAL-TIME ACTIVITY & NAVIGATION LINKS
          ========================================================= */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3 lg:gap-5">
        
        {/* RECENT ACTIVITY STREAM (NEWEST AT THE VERY TOP) */}
        <div className="admin-panel space-y-5 rounded-2xl border border-white/[0.1] bg-white/[0.01] p-4 print:border-black/20 print:shadow-none sm:p-5 lg:col-span-2">
          
          <div className="flex flex-col gap-4 border-b border-white/[0.06] pb-4 print:border-black/10">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center space-x-2.5 min-w-0">
                <Activity size={16} className="text-emerald-400 print:text-emerald-700 shrink-0" />
                <h2 className="text-base font-semibold tracking-tight text-white print:text-black">
                  Recent activity
                </h2>
              </div>
              
              {isFiltering && (
                <button 
                  onClick={clearFilters}
                  className="flex min-h-10 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-white/80 transition-colors hover:bg-white/10 print:hidden"
                >
                  <X size={14} /> Reset filters
                </button>
              )}
            </div>

            {/* DATE CONTROLS */}
            <div className="admin-subpanel flex flex-col gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.01] p-3 print:hidden print:border-black/10 sm:p-3.5">
              {/* Year Selector row */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                <span className="text-[11px] font-bold text-white/40 uppercase tracking-wider flex items-center gap-1 shrink-0 w-16">
                  <Calendar size={12} className="text-white/20" /> Year
                </span>
                <button
                  onClick={() => setSelectedYear("ALL")}
                  className={`min-h-10 shrink-0 rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                    selectedYear === "ALL" 
                      ? "border-white/[0.08] bg-white/10 text-white" 
                      : "border-transparent text-white/50 hover:bg-white/[0.04] hover:text-white/80"
                  }`}
                >
                  All
                </button>
                {availableYears.map((year) => (
                  <button
                    key={year}
                    onClick={() => setSelectedYear(year)}
                    className={`min-h-10 shrink-0 rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                      selectedYear === year 
                        ? "border-[#D4A97A]/30 bg-[#D4A97A]/10 text-[#D4A97A]" 
                        : "border-transparent text-white/50 hover:bg-white/[0.04] hover:text-white/80"
                    }`}
                  >
                    {year}
                  </button>
                ))}
              </div>

              {/* Month Selector row */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 border-t border-white/[0.04] pt-2.5 scrollbar-none">
                <span className="text-[11px] font-bold text-white/40 uppercase tracking-wider flex items-center gap-1 shrink-0 w-16">
                  <Filter size={11} className="text-white/20" /> Month
                </span>
                <button
                  onClick={() => setSelectedMonth("ALL")}
                  className={`min-h-10 shrink-0 rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                    selectedMonth === "ALL" 
                      ? "border-white/[0.08] bg-white/10 text-white" 
                      : "border-transparent text-white/50 hover:bg-white/[0.04] hover:text-white/80"
                  }`}
                >
                  All
                </button>
                {availableMonths.map((month) => (
                  <button
                    key={month}
                    onClick={() => setSelectedMonth(month)}
                    className={`min-h-10 shrink-0 rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                      selectedMonth === month 
                        ? "border-[#D4A97A]/30 bg-[#D4A97A]/10 text-[#D4A97A]" 
                        : "border-transparent text-white/50 hover:bg-white/[0.04] hover:text-white/80"
                    }`}
                  >
                    {month}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* DYNAMIC ACTIVITY CONTAINER */}
          <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-white/[0.06] scrollbar-track-transparent print:max-h-none sm:max-h-[400px]">
            {isLoading && safeData.recentActivity.length === 0 ? (
              <p className="py-4 text-xs font-medium text-white/50 animate-pulse">Updating activity items…</p>
            ) : filteredActivity.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.005] py-10 text-center print:border-black/20 sm:py-12">
                <Filter size={24} className="text-white/20 mx-auto mb-3" />
                <p className="text-sm font-medium text-white/60 print:text-black/50">No activity records match these filters.</p>
              </div>
            ) : (
              filteredActivity.map((log) => (
                <div 
                  key={log.id} 
                  className="admin-subpanel group flex min-w-0 flex-col gap-3 break-inside-avoid rounded-xl border border-white/[0.06] bg-white/[0.01] p-3 transition-colors duration-150 hover:border-white/[0.12] hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between sm:p-3.5 print:border-black/10"
                >
                  <div className="space-y-1.5 min-w-0 flex-1 sm:pr-4">
                    <div className="flex items-center space-x-2.5 flex-wrap gap-y-1">
                      <span className={`rounded-md px-2 py-1 text-[10px] font-medium ${
                        log.type === "catalog_order" ? "bg-blue-500/10 text-blue-400 border border-blue-500/20 print:text-blue-800 print:border-blue-300" :
                        log.type === "custom_inquiry" ? "bg-purple-500/10 text-purple-400 border border-purple-500/20 print:text-purple-800 print:border-purple-300" :
                        "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 print:text-emerald-800 print:border-emerald-300"
                      }`}>
                        {log.type === "catalog_order" ? "Store Order" : log.type === "custom_inquiry" ? "Custom Request" : "Payment"}
                      </span>
                      <span className="break-words whitespace-normal text-sm font-medium tracking-tight text-white/90 print:text-black">{log.title}</span>
                    </div>
                    <p className="break-words whitespace-normal text-xs font-normal leading-relaxed text-white/55 print:text-black/60">{log.description}</p>
                  </div>

                  <div className="flex w-full shrink-0 flex-col items-start gap-1 border-t border-white/[0.04] pt-2 text-left sm:w-auto sm:items-end sm:border-t-0 sm:pt-0 sm:text-right sm:justify-center print:border-black/10">
                    {log.amount !== undefined && log.amount > 0 ? (
                      <p className="font-bold text-[#D4A97A] print:text-amber-800 text-xs sm:text-sm font-mono">₱{log.amount.toLocaleString()}</p>
                    ) : (
                      <p className="text-[11px] font-medium text-white/45 print:text-black/40">No balance</p>
                    )}
                    <p className="text-[11px] font-medium tracking-tight text-white/50 print:text-black/50">
                      {new Date(log.createdAt).toLocaleDateString([], { month: "short", day: "2-digit" })} &bull; {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* QUICK MANAGEMENT ACCESS */}
        <div className="space-y-5">
          
          {/* QUICK CHANNELS PANEL */}
          <div className="admin-panel space-y-4 rounded-2xl border border-white/[0.1] bg-white/[0.01] p-4 print:break-inside-avoid print:border-black/20 print:shadow-none sm:p-5">
            <h2 className="text-base font-semibold tracking-tight text-white print:text-black">
              Management shortcuts
            </h2>
            
            <div className="space-y-2">
              <ShortcutButton 
                label="Product Catalog" 
                icon={Layers} 
                onClick={() => router.push("/admin/furniture")} 
              />

              <ShortcutButton 
                label="Custom Requests" 
                icon={FileText} 
                onClick={() => router.push("/admin/inquiry")}
                badge={safeData.activeInquiriesCount > 0 ? { text: `${safeData.activeInquiriesCount} Active`, variant: "warning" } : undefined}
              />

              <ShortcutButton 
                label="Store Checkout Orders" 
                icon={Package} 
                onClick={() => router.push("/admin/orders")}
                badge={safeData.activeOrdersCount > 0 ? { text: `${safeData.activeOrdersCount} Active`, variant: "info" } : undefined}
              />

              <ShortcutButton 
                label="Financial Reports" 
                icon={TrendingUp} 
                onClick={() => router.push("/admin/reports")} 
              />
            </div>

            <div className="border-t border-white/[0.04] pt-4 text-center text-[11px] font-medium text-white/40 print:border-black/10 print:text-black/40">
              Secure Administrative Access
            </div>
          </div>
        </div>

      </div>
      <AdminDemandForecast />
    </main>
  );
}

/* =========================================================
   SUB-COMPONENT: DASHBOARD CARD
========================================================= */
function DashboardCard({
  label,
  description,
  value,
  href,
  tone = "default",
  icon: IconComponent,
}: {
  label: string;
  description: string;
  value: number;
  href?: string;
  tone?: "default" | "warning";
  icon: React.ComponentType<{ size?: number; className?: string }>;
}) {
  const containerStyles = tone === "warning"
    ? "border-[#D4A97A]/45 print:border-amber-600/40 bg-[#D4A97A]/[0.07] print:bg-white"
    : "border-white/[0.12] print:border-black/10 bg-white/[0.04] print:bg-white";

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white print:text-black">{label}</p>
          <p className="mt-1 text-xs leading-relaxed text-white/60 print:text-black/60">{description}</p>
        </div>
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
          tone === "warning"
            ? "bg-[#D4A97A]/15 text-[#D4A97A]"
            : "bg-[#29483D] text-[#F7F2E9]"
        }`}>
          <IconComponent size={17} />
        </span>
      </div>
      <div className="mt-5 flex items-end justify-between gap-2">
        <span className="text-3xl font-semibold leading-none tracking-tight text-white print:text-black tabular-nums">{value}</span>
        {href && (
          <ArrowUpRight size={16} className="text-white/45 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 print:hidden" aria-hidden="true" />
        )}
      </div>
    </>
  );

  const className = `admin-metric-card group flex min-h-36 flex-col justify-between rounded-xl border p-4 text-left shadow-sm transition duration-150 break-inside-avoid sm:p-5 ${containerStyles} ${
    href ? "cursor-pointer hover:border-[var(--accent)] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C47F2A]" : ""
  }`;

  return href ? (
    <Link href={href} className={className} data-tone={tone} aria-label={`${label}: ${value}. ${description}`}>
      {content}
    </Link>
  ) : (
    <div className={className} data-tone={tone}>{content}</div>
  );
}

/* =========================================================
   SUB-COMPONENT: SHORTCUT LINK BUTTON
========================================================= */
function ShortcutButton({
  label,
  icon: Icon,
  onClick,
  badge
}: {
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  onClick: () => void;
  badge?: { text: string; variant: "warning" | "info" };
}) {
  return (
    <button 
      onClick={onClick}
      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.01] px-3 py-2.5 text-white/80 shadow-sm transition-colors duration-150 hover:border-white/[0.15] hover:bg-white/[0.03] hover:text-white print:border-black/10 print:text-black/80 print:shadow-none sm:px-4"
    >
      <div className="flex items-center space-x-3 min-w-0">
        <Icon size={16} className="shrink-0 text-white/50 transition-colors group-hover:text-[#D4A97A] print:text-black/40 print:group-hover:text-amber-800" />
        <span className="truncate text-sm font-medium">{label}</span>
      </div>
      <div className="flex items-center space-x-2 shrink-0">
        {badge && (
          <span className={`rounded-md border px-2 py-1 text-[10px] font-medium ${
            badge.variant === "warning" 
              ? "bg-[#D4A97A]/10 border-[#D4A97A]/30 text-[#D4A97A] print:bg-amber-100 print:border-amber-300 print:text-amber-800" 
              : "bg-blue-500/10 border-blue-500/30 text-blue-400 print:bg-blue-100 print:border-blue-300 print:text-blue-800"
          }`}>
            {badge.text}
          </span>
        )}
        <ArrowUpRight size={13} className="text-white/20 print:text-black/20 group-hover:text-white print:group-hover:text-black transition-all duration-200 transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </div>
    </button>
  );
}