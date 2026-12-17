"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Home,
  Box,
  ShoppingCart,
  MessageSquare,
  BarChart2,
  LogOut,
  Globe,
  Bell,
  LucideIcon,
  ChevronRight,
  Menu,
  X,
} from "lucide-react";

import { supabase } from "@/lib/supabase";
import { useUser } from "@/hooks/useUser";
import { useAdminDashboard } from "@/hooks/useAdminDashboard";

type NavItem = {
  label: string;
  path: string;
  icon: LucideIcon;
  exact?: boolean;
};

type NavGroup = {
  title: string;
  items: NavItem[];
};

const NAVIGATION: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", path: "/admin", icon: Home, exact: true },
    ],
  },
  {
    title: "Management",
    items: [
      { label: "Furniture", path: "/admin/furniture", icon: Box },
      { label: "Orders", path: "/admin/orders", icon: ShoppingCart },
      { label: "Inquiries", path: "/admin/inquiry", icon: MessageSquare },
    ],
  },
  {
    title: "Analytics",
    items: [
      { label: "Reports", path: "/admin/reports", icon: BarChart2 },
    ],
  },
  {
    title: "System",
    items: [
      { label: "Main Site", path: "/", icon: Globe },
    ],
  },
];

export default function AdminSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const { authUser, role } = useUser();
  const { data: dashboardData } = useAdminDashboard();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navigateTo = (path: string) => {
    setMobileOpen(false);
    router.push(path);
  };

  const isActive = (item: NavItem) => {
    if (item.exact) return pathname === item.path;
    return pathname.startsWith(item.path);
  };

  const handleLogout = async () => {
    setMobileOpen(false);
    await supabase.auth.signOut();
    router.push("/auth/login");
  };

  const initials = authUser?.email
    ? authUser.email.slice(0, 2).toUpperCase()
    : "AD";

  const renderContent = () => (
    <>
      <div className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-5 md:px-3 md:py-4 lg:px-5 lg:py-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--primary)] text-xs font-bold tracking-wide text-[var(--primary-foreground)]">
              W
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold tracking-[0.1em] text-[var(--text)] md:hidden lg:block">
                WOODFORGE
              </h1>
              <p className="mt-0.5 text-[11px] font-medium text-[var(--text-muted)] md:hidden lg:block">
                Admin workspace
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)] transition-colors hover:text-[var(--text)] md:hidden"
            aria-label="Close sidebar"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <nav aria-label="Admin navigation" className="admin-sidebar-nav min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-5 md:py-4 lg:space-y-5 lg:px-4 lg:py-5">
        {NAVIGATION.map((group) => (
          <div key={group.title} className="space-y-2">
            <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)] md:hidden lg:block">
              {group.title}
            </p>

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                const badgeCount =
                  item.path === "/admin/orders"
                    ? dashboardData?.activeOrdersCount
                    : item.path === "/admin/inquiry"
                      ? dashboardData?.activeInquiriesCount
                      : undefined;
                const accessibleLabel = badgeCount
                  ? `${item.label}, ${badgeCount} active`
                  : item.label;

                return (
                  <button
                    key={item.path}
                    onClick={() => navigateTo(item.path)}
                    aria-current={active ? "page" : undefined}
                    title={accessibleLabel}
                    aria-label={accessibleLabel}
                    className={`group relative flex min-h-11 w-full items-center rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150 outline-none md:justify-center md:px-2 md:py-2.5 lg:justify-between lg:px-3 ${
                      active
                        ? "bg-[var(--surface-alt)] font-semibold text-[var(--text)]"
                        : "text-[var(--text-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]"
                    }`}
                  >
                    <span
                      className={`absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full transition-colors duration-150 ${
                        active
                          ? "bg-[var(--primary)]"
                          : "bg-transparent opacity-0"
                      }`}
                    />

                    <div className="flex min-w-0 items-center gap-3 md:gap-0 lg:gap-3">
                      <Icon
                        size={16}
                        className={`shrink-0 transition-colors duration-150 ${
                          active
                            ? "text-[var(--primary)]"
                            : "text-[var(--text-muted)] group-hover:text-[var(--text)]"
                        }`}
                      />
                      <span className="truncate tracking-wide md:hidden lg:block">
                        {item.label}
                      </span>
                    </div>

                    {badgeCount !== undefined && badgeCount > 0 && (
                      <span
                        aria-hidden="true"
                        className="ml-auto inline-flex h-5 min-w-7 items-center justify-center gap-1 rounded-full bg-[#D0A66B] px-1.5 text-[10px] font-semibold tabular-nums text-[#213A32] md:absolute md:right-0 md:top-0 md:h-5 md:min-w-7 md:px-1.5 lg:static lg:ml-auto lg:h-5 lg:min-w-7 lg:px-1.5"
                      >
                        <Bell size={10} strokeWidth={2.5} />
                        {badgeCount > 99 ? "99+" : badgeCount}
                      </span>
                    )}

                    {!active && (
                      <ChevronRight
                        size={14}
                        className="ml-2 shrink-0 text-[var(--text-muted)] opacity-0 transition-opacity duration-150 group-hover:opacity-100 md:hidden lg:block"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-[var(--border)] bg-[var(--surface)] p-4 md:p-2.5 lg:p-4">
        <div className="flex items-center gap-3 rounded-xl bg-[var(--surface-alt)] px-3 py-2.5 md:flex-col md:items-center md:gap-2 md:px-2 md:py-2 lg:flex-row lg:justify-start lg:px-3 lg:py-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-xs font-semibold text-[var(--primary-foreground)]">
            {initials}
          </div>

          <div className="min-w-0 flex-1 md:hidden lg:block">
            <p className="truncate text-xs font-medium text-[var(--text)]">
              {authUser?.email ?? "Administrator"}
            </p>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary)]" />
              <p className="truncate text-[10px] font-medium text-[var(--text-muted)]">
                {role ?? "System Admin"}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-2 flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--danger)] transition-colors duration-150 outline-none hover:bg-[var(--danger-tint)] md:justify-center md:px-1 md:py-2 lg:justify-start lg:px-3"
        >
          <LogOut size={14} />
          <span className="md:hidden lg:block">Log out</span>
        </button>
      </div>
    </>
  );

  return (
    <>
      <style jsx global>{`
        .admin-shell ::-webkit-scrollbar,
        .admin-sidebar::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        .admin-shell ::-webkit-scrollbar-track {
          background: #E8E0D4;
        }
        .admin-sidebar::-webkit-scrollbar-track {
          background: #213A32;
        }
        .admin-shell ::-webkit-scrollbar-thumb,
        .admin-sidebar::-webkit-scrollbar-thumb {
          background: rgba(38, 53, 45, 0.28);
          border-radius: 9999px;
        }
        .admin-sidebar::-webkit-scrollbar-thumb {
          background: rgba(247, 242, 233, 0.32);
        }
        .admin-shell ::-webkit-scrollbar-thumb:hover,
        .admin-sidebar::-webkit-scrollbar-thumb:hover {
          background: #B78245;
        }
        .admin-shell,
        .admin-sidebar {
          scrollbar-width: thin;
          scrollbar-color: rgba(38, 53, 45, 0.28) #E8E0D4;
        }
        .admin-sidebar {
          scrollbar-color: rgba(247, 242, 233, 0.3) #213A32;
        }
        @media (min-width: 768px) {
          .admin-sidebar-nav {
            scrollbar-width: none;
          }
          .admin-sidebar-nav::-webkit-scrollbar {
            display: none;
          }
        }
        @media (min-width: 768px) and (max-height: 700px) {
          .admin-sidebar > div:first-child {
            padding-block: 0.625rem;
          }
          .admin-sidebar-nav {
            padding-block: 0.5rem;
          }
          .admin-sidebar-nav > :not([hidden]) ~ :not([hidden]) {
            margin-top: 0.625rem;
          }
          .admin-sidebar-nav > div > :not([hidden]) ~ :not([hidden]) {
            margin-top: 0.25rem;
          }
          .admin-sidebar-nav > div > div > button {
            padding-block: 0.375rem;
          }
          .admin-sidebar > div:last-child {
            padding: 0.5rem;
          }
          .admin-sidebar > div:last-child > div {
            padding-block: 0.375rem;
          }
          .admin-sidebar > div:last-child > button {
            margin-top: 0.375rem;
            padding-block: 0.375rem;
          }
        }
      `}</style>

      <button
        type="button"
        onClick={() => setMobileOpen((open) => !open)}
        className="fixed right-4 top-4 z-50 flex min-h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text)] shadow-lg md:hidden"
        aria-label={mobileOpen ? "Close admin menu" : "Open admin menu"}
        aria-expanded={mobileOpen}
        aria-controls="admin-mobile-sidebar"
      >
        {mobileOpen ? <X size={16} /> : <Menu size={16} />}
        <span>{mobileOpen ? "Close" : "Menu"}</span>
      </button>

      <button
        type="button"
        aria-label="Close admin menu"
        aria-hidden="true"
        inert={!mobileOpen}
        tabIndex={-1}
        className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity duration-200 md:hidden ${
          mobileOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={() => setMobileOpen(false)}
      />

      <aside id="admin-mobile-sidebar" aria-label="Admin sidebar" aria-hidden={!mobileOpen} inert={!mobileOpen} className={`admin-sidebar fixed inset-y-0 left-0 z-50 flex h-screen w-72 flex-col border-r border-[var(--border)] bg-[var(--surface)] shadow-2xl transition-transform duration-300 select-none antialiased md:hidden ${
        mobileOpen ? "translate-x-0" : "-translate-x-full"
      }`}>
        {renderContent()}
      </aside>

      <aside aria-label="Admin sidebar" className="admin-sidebar hidden h-screen w-20 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] select-none antialiased md:flex lg:w-64">
        {renderContent()}
      </aside>
    </>
  );
}