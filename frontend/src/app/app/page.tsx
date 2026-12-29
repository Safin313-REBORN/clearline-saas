"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CreditCard, ShieldCheck, FileText, Plus, ArrowUpRight, Download } from "lucide-react";
import { Card, CardHeader, CardBody } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/StatePrimitives";
import { CashflowChart } from "@/components/app/CashflowChart";
import { useAppUI } from "@/lib/app-ui";
import { ApiError, apiFetch, downloadClaimPdf } from "@/lib/api";
import { formatCurrency, formatDaysLabel, formatShortDate, getUrgencyTier } from "@/lib/date";
import { cn } from "@/lib/cn";
import type { DashboardSummary, TimelineItem } from "@/types/api";

type FilterTab = "all" | "urgent" | "subscription" | "warranty" | "document";

export default function AppOverviewPage() {
  const queryClient = useQueryClient();
  const { openCreateDrawer, pushToast } = useAppUI();
  const [filter, setFilter] = useState<FilterTab>("all");

  const summaryQuery = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: () => apiFetch<DashboardSummary>("/api/v1/dashboard/summary"),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/subscriptions/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "canceled", auto_renew: false }),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["subscriptions"] }),
      ]);
      pushToast("Marked canceled", "Removed from recurring spend.", "success");
    },
    onError: (err) => {
      pushToast("Update failed", err instanceof ApiError ? err.message : "Error", "danger");
    },
  });

  const filteredTimeline = useMemo(() => {
    const items = summaryQuery.data?.urgent_timeline ?? [];
    return items.filter((item) => {
      if (filter === "all") return true;
      if (filter === "urgent") return item.days_remaining <= 14;
      return item.entity_type === filter;
    });
  }, [summaryQuery.data, filter]);

  async function handleClaimPdf(item: TimelineItem) {
    try {
      const name = await downloadClaimPdf(item.record_id);
      pushToast("Claim PDF downloaded", name, "success");
    } catch (err) {
      pushToast("PDF failed", err instanceof ApiError ? err.message : "Error", "danger");
    }
  }

  if (summaryQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <Card key={n} className="p-5 space-y-3">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-7 w-32" />
              <Skeleton className="h-3 w-24" />
            </Card>
          ))}
        </div>
        <Card className="p-5 space-y-3">
          <Skeleton className="h-5 w-48" />
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-12 w-full" />
          ))}
        </Card>
      </div>
    );
  }

  if (summaryQuery.isError || !summaryQuery.data) {
    return (
      <ErrorBanner
        title="Could not load vault summary"
        message={
          summaryQuery.error instanceof ApiError
            ? summaryQuery.error.message
            : "Failed to reach the Clearline API."
        }
        onRetry={() => summaryQuery.refetch()}
      />
    );
  }

  const s = summaryQuery.data;
  const chartData = s.cashflow_projection.map((pt) => ({
    month: pt.month,
    recurring: pt.recurring_cents / 100,
    annual: pt.annual_cents / 100,
    total: pt.total_cents / 100,
  }));

  if (s.counts.total === 0) {
    return (
      <EmptyState
        title="Your encrypted vault is empty"
        description="Add your first subscription, product warranty receipt, or critical document to track renewal deadlines and cashflow projections."
        actionLabel="Add Subscription"
        onAction={() => openCreateDrawer("subscription")}
        secondaryLabel="Add Warranty"
        onSecondary={() => openCreateDrawer("warranty")}
      />
    );
  }

  const urgentCount = s.urgent_timeline.filter((d) => d.days_remaining <= 7).length;

  return (
    <div className="space-y-6 min-w-0">
      <section
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        aria-label="Key vault metrics"
      >
        <Card className="p-5">
          <p className="text-[12px] font-medium text-ink-secondary">Monthly Recurring Commit</p>
          <p className="tabular-mono text-[26px] font-semibold text-ink-primary mt-2 leading-none">
            {formatCurrency(s.monthly_recurring_cents / 100)}
          </p>
          <p className="tabular-mono text-[11.5px] text-ink-muted mt-2.5">
            {s.counts.subscriptions}{" "}
            {s.counts.subscriptions === 1 ? "subscription" : "subscriptions"} tracked
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-[12px] font-medium text-ink-secondary">Annualized Spend</p>
          <p className="tabular-mono text-[26px] font-semibold text-ink-primary mt-2 leading-none">
            {formatCurrency(s.annualized_spend_cents / 100)}
          </p>
          <p className="tabular-mono text-[11.5px] text-ink-muted mt-2.5">
            Forward 12-month run rate
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-[12px] font-medium text-ink-secondary">Active Warranties Value</p>
          <p className="tabular-mono text-[26px] font-semibold text-brand mt-2 leading-none">
            {formatCurrency(s.active_warranty_value_cents / 100, 0)}
          </p>
          <p className="tabular-mono text-[11.5px] text-ink-muted mt-2.5">
            {s.counts.warranties} {s.counts.warranties === 1 ? "asset" : "assets"} archived
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-medium text-ink-secondary">Deadlines in Next 14 Days</p>
            {urgentCount > 0 && <StatusBadge variant="urgent" label={`${urgentCount} urgent`} hideDot />}
          </div>
          <p
            className={cn(
              "tabular-mono text-[26px] font-semibold mt-2 leading-none",
              s.deadlines_next_14_days > 0 ? "text-status-urgentText" : "text-ink-primary"
            )}
          >
            {s.deadlines_next_14_days}
          </p>
          <p className="tabular-mono text-[11.5px] text-ink-muted mt-2.5">
            {s.plan_tier === "free"
              ? `Free plan: ${s.counts.total}/${s.free_plan_limit} items`
              : `${s.counts.documents} documents monitored`}
          </p>
        </Card>
      </section>

      <Card>
        <CardHeader className="flex-col md:flex-row md:items-center items-start gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-primary tracking-[-0.015em]">
              Action Required — Deadline Timeline
            </h2>
            <p className="text-[12.5px] text-ink-secondary mt-0.5">
              Live chronological queue queried from PostgreSQL.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 bg-canvas p-0.5 border border-hairline rounded-control shrink-0">
            {(
              [
                { key: "all", label: "All" },
                { key: "urgent", label: "Next 14d" },
                { key: "subscription", label: "Subs" },
                { key: "warranty", label: "Warranties" },
                { key: "document", label: "Docs" },
              ] as Array<{ key: FilterTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={cn(
                  "px-2.5 py-1 text-[12px] font-medium rounded-[4px] transition-colors whitespace-nowrap",
                  filter === tab.key
                    ? "bg-surface text-ink-primary border border-hairline shadow-hairline"
                    : "text-ink-secondary hover:text-ink-primary"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </CardHeader>

        <div className="divide-y divide-hairline">
          {filteredTimeline.length === 0 ? (
            <div className="px-5 py-10 text-center text-[13px] text-ink-muted">
              No deadlines match this filter.
            </div>
          ) : (
            filteredTimeline.map((item) => {
              const tier = getUrgencyTier(item.days_remaining);
              const stripColor =
                tier === "urgent"
                  ? "bg-status-urgentText"
                  : tier === "upcoming"
                    ? "bg-status-upcomingText"
                    : "bg-status-safeText";
              const Icon =
                item.entity_type === "subscription"
                  ? CreditCard
                  : item.entity_type === "warranty"
                    ? ShieldCheck
                    : FileText;

              return (
                <div
                  key={item.id}
                  className="relative pl-5 pr-4 sm:pr-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-canvas/70 transition-colors"
                >
                  <span className={cn("absolute left-0 top-0 bottom-0 w-[3px]", stripColor)} />
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-control bg-canvas border border-hairline flex items-center justify-center text-ink-secondary shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13.5px] font-semibold text-ink-primary">
                          {item.title}
                        </span>
                        <StatusBadge variant={tier} label={formatDaysLabel(item.days_remaining)} />
                      </div>
                      <p className="text-[12px] text-ink-secondary mt-0.5 truncate">
                        {item.subtitle} ·{" "}
                        <span className="tabular-mono text-ink-muted">{item.reference}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 sm:gap-4 shrink-0 pl-11 lg:pl-0">
                    <div className="flex items-center gap-4">
                      <div className="text-left lg:text-right">
                        <p className="tabular-mono text-[11px] uppercase tracking-[0.04em] text-ink-muted">
                          {item.action_label}
                        </p>
                        <p className="tabular-mono text-[12.5px] text-ink-secondary">
                          {formatShortDate(item.due_date)}
                        </p>
                      </div>
                      <div className="text-right min-w-[76px]">
                        <p className="tabular-mono text-[13.5px] font-semibold text-ink-primary">
                          {item.amount_cents !== null ? formatCurrency(item.amount_cents / 100) : "—"}
                        </p>
                      </div>
                    </div>

                    {item.entity_type === "subscription" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-status-urgentText hover:bg-status-urgentBg hover:text-status-urgentText border border-hairline"
                        disabled={cancelMutation.isPending}
                        onClick={() => cancelMutation.mutate(item.record_id)}
                      >
                        Mark Canceled
                      </Button>
                    )}
                    {item.entity_type === "warranty" && (
                      <Button variant="secondary" size="sm" onClick={() => handleClaimPdf(item)}>
                        <Download className="w-3.5 h-3.5 text-brand" />
                        Claim PDF
                      </Button>
                    )}
                    {item.entity_type === "document" && (
                      <Link
                        href="/app/documents"
                        className={buttonClasses({ variant: "secondary", size: "sm" })}
                      >
                        Review
                      </Link>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      <Card>
        <CardHeader className="flex-col md:flex-row md:items-center items-start gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-primary tracking-[-0.015em]">
              6-Month Cashflow Projection
            </h2>
            <p className="text-[12.5px] text-ink-secondary mt-0.5">
              Projected recurring monthly run rate combined with annual and trial cutoffs.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] text-ink-secondary shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#94A3B8]" />
              Monthly Base
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-brand" />
              Annual / Trial
            </span>
          </div>
        </CardHeader>
        <CardBody>
          <CashflowChart data={chartData} />
          <div className="mt-4 pt-4 border-t border-hairline flex flex-wrap items-center justify-between gap-3 text-[12px] text-ink-muted">
            <span className="tabular-mono">
              6-month projected outflow:{" "}
              <strong className="text-ink-primary">
                {formatCurrency(chartData.reduce((sum, p) => sum + p.total, 0))}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => openCreateDrawer("subscription")}
              className="inline-flex items-center gap-1 text-brand font-medium hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              Add recurring commitment
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
