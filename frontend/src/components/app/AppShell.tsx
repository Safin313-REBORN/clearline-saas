"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutGrid,
  CreditCard,
  ShieldCheck,
  FileText,
  Bell,
  Users,
  Download,
  Search,
  Plus,
  Menu,
  X,
  ChevronDown,
  LogOut,
  ExternalLink,
} from "lucide-react";
import { ClearlineLogo } from "@/components/brand/ClearlineLogo";
import { Button } from "@/components/ui/Button";
import { ToastViewport } from "@/components/ui/Toast";
import { Skeleton } from "@/components/ui/StatePrimitives";
import { CommandPalette } from "@/components/app/CommandPalette";
import { RecordDrawer } from "@/components/app/RecordDrawer";
import { useAuth } from "@/lib/auth";
import { useAppUI } from "@/lib/app-ui";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { DashboardSummary } from "@/types/api";

const NAV_ITEMS = [
  { href: "/app", label: "Overview", icon: LayoutGrid, matchExact: true },
  { href: "/app/subscriptions", label: "Subscriptions", icon: CreditCard },
  { href: "/app/warranties", label: "Warranties & Receipts", icon: ShieldCheck },
  { href: "/app/documents", label: "Critical Documents", icon: FileText },
  { href: "/app/alerts", label: "Alert Schedule", icon: Bell },
  { href: "/app/household", label: "Household Vault", icon: Users },
  { href: "/app/billing", label: "Billing & Export", icon: Download },
];

function getPageTitle(pathname: string): string {
  if (pathname === "/app") return "Overview";
  if (pathname.startsWith("/app/subscriptions")) return "Subscriptions";
  if (pathname.startsWith("/app/warranties")) return "Warranties & Receipts";
  if (pathname.startsWith("/app/documents")) return "Critical Documents";
  if (pathname.startsWith("/app/alerts")) return "Alert Schedule";
  if (pathname.startsWith("/app/household")) return "Household Vault";
  if (pathname.startsWith("/app/billing")) return "Billing & Export";
  return "Vault";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();
  const { openCreateDrawer, setCommandOpen, toasts, dismissToast } = useAppUI();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/sign-in");
    }
  }, [isLoading, user, router]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setCommandOpen]);

  const summaryQuery = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: () => apiFetch<DashboardSummary>("/api/v1/dashboard/summary"),
    enabled: Boolean(user),
  });

  if (isLoading || !user) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-3 text-center">
          <ClearlineLogo className="mx-auto" />
          <Skeleton className="h-2.5 w-48 mx-auto mt-4" />
          <p className="text-[12.5px] text-ink-muted tabular-mono">
            Verifying encrypted session...
          </p>
        </div>
      </div>
    );
  }

  const counts = summaryQuery.data?.counts;
  const initials = user.full_name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  function countForHref(href: string): number | null {
    if (!counts) return null;
    if (href === "/app/subscriptions") return counts.subscriptions;
    if (href === "/app/warranties") return counts.warranties;
    if (href === "/app/documents") return counts.documents;
    return null;
  }

  async function handleSignOut() {
    setAccountOpen(false);
    await logout();
    router.push("/sign-in");
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-surface">
      <div className="h-14 px-4 border-b border-hairline flex items-center justify-between gap-2 shrink-0">
        <Link href="/" className="shrink-0" aria-label="Clearline home">
          <ClearlineLogo size="sm" badge="VAULT" />
        </Link>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-control text-ink-muted hover:text-ink-primary hover:bg-subtle"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5" aria-label="Vault sections">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.matchExact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          const count = countForHref(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={cn(
                "flex items-center justify-between gap-2 px-2.5 py-2 rounded-control text-[13px] font-medium transition-colors",
                active
                  ? "bg-brand-tint text-brand border border-brand-border"
                  : "text-ink-secondary border border-transparent hover:bg-subtle hover:text-ink-primary"
              )}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {count !== null && (
                <span
                  className={cn(
                    "tabular-mono text-[11px] px-1.5 py-0.5 rounded-[4px] leading-none",
                    active ? "text-brand bg-surface" : "text-ink-muted bg-subtle"
                  )}
                >
                  {count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-hairline bg-canvas shrink-0">
        <div className="px-2.5 py-2 rounded-control bg-surface border border-hairline">
          <p className="text-[12px] font-medium text-ink-primary truncate">{user.full_name}</p>
          <p className="tabular-mono text-[10.5px] text-ink-muted truncate mt-0.5 uppercase">
            {user.plan_tier} plan · {counts ? `${counts.total} items` : "Syncing..."}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas flex">
      <aside className="hidden lg:block w-[240px] shrink-0 border-r border-hairline fixed inset-y-0 left-0 z-30 no-print">
        {sidebarContent}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-[#0F172A]/25"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[260px] max-w-[85vw] h-full border-r border-border-strong shadow-overlay">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 lg:pl-[240px] flex flex-col">
        <header className="sticky top-0 z-20 h-14 bg-surface border-b border-hairline px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden p-1.5 rounded-control border border-hairline text-ink-primary hover:bg-subtle shrink-0"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-[15px] font-semibold text-ink-primary tracking-[-0.015em] truncate">
              {getPageTitle(pathname)}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="h-8 px-2.5 sm:px-3 bg-canvas border border-hairline hover:border-border-strong rounded-control text-[12.5px] text-ink-muted flex items-center gap-2 transition-colors"
              aria-label="Open command search"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Search ledger...</span>
              <kbd className="hidden md:inline tabular-mono text-[10px] text-ink-muted bg-surface border border-hairline px-1.5 py-0.5 rounded-[3px]">
                ⌘K
              </kbd>
            </button>

            <Button variant="primary" size="sm" onClick={() => openCreateDrawer("subscription")}>
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Record</span>
            </Button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                className="h-8 pl-2 pr-1.5 rounded-control border border-hairline bg-surface hover:bg-subtle flex items-center gap-1.5 transition-colors"
                aria-expanded={accountOpen}
                aria-label="Account menu"
              >
                <span className="w-5 h-5 rounded-[4px] bg-brand text-white text-[10.5px] font-semibold tabular-mono flex items-center justify-center">
                  {initials || "CL"}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-ink-muted hidden sm:block" />
              </button>

              {accountOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setAccountOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-1.5 w-[220px] z-20 bg-surface border border-border-strong rounded-panel shadow-overlay py-1 text-[13px]">
                    <div className="px-3 py-2 border-b border-hairline">
                      <p className="font-medium text-ink-primary truncate">{user.full_name}</p>
                      <p className="tabular-mono text-[11px] text-ink-muted truncate">{user.email}</p>
                    </div>
                    <Link
                      href="/"
                      onClick={() => setAccountOpen(false)}
                      className="w-full px-3 py-2 text-left text-ink-secondary hover:bg-subtle hover:text-ink-primary flex items-center gap-2"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Public site
                    </Link>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full px-3 py-2 text-left text-status-urgentText hover:bg-status-urgentBg flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1320px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      <CommandPalette />
      <RecordDrawer />
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
