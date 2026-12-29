"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Pencil } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/FormFields";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/StatePrimitives";
import { useAppUI } from "@/lib/app-ui";
import { ApiError, apiFetch } from "@/lib/api";
import { daysUntil, formatCurrency, formatDaysLabel, formatShortDate, getUrgencyTier } from "@/lib/date";
import type { ApiSubscription, Paginated } from "@/types/api";

export default function SubscriptionsPage() {
  const queryClient = useQueryClient();
  const { openCreateDrawer, openEditSubscription, pushToast } = useAppUI();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const qs = new URLSearchParams({ limit: "100" });
  if (search.trim()) qs.set("search", search.trim());
  if (statusFilter !== "all") qs.set("status", statusFilter);

  const query = useQuery({
    queryKey: ["subscriptions", search, statusFilter],
    queryFn: () => apiFetch<Paginated<ApiSubscription>>(`/api/v1/subscriptions?${qs.toString()}`),
  });

  const cancelMut = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/subscriptions/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "canceled", auto_renew: false }),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["subscriptions"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      pushToast("Marked canceled", undefined, "success");
    },
  });

  const items = query.data?.items ?? [];

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[20px] font-semibold text-ink-primary tracking-[-0.02em]">
            Subscriptions &amp; Free-Trial Kill Switch
          </h2>
          <p className="text-[13px] text-ink-secondary mt-0.5">
            Track recurring commitments, billing cycles, and trial cutoff dates.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => openCreateDrawer("subscription")}>
          <Plus className="w-3.5 h-3.5" />
          Add Subscription
        </Button>
      </div>

      {query.isError && (
        <ErrorBanner
          message={query.error instanceof ApiError ? query.error.message : "Failed to load subscriptions."}
          onRetry={() => query.refetch()}
        />
      )}

      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center items-stretch gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search vendor or category..."
              className="pl-8 h-8 text-[13px]"
            />
          </div>
          <div className="w-full sm:w-[180px]">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 text-[13px]"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="canceled">Canceled</option>
            </Select>
          </div>
        </CardHeader>

        {query.isLoading ? (
          <div className="p-5 space-y-2.5">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-12 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No subscriptions found"
              description="Record recurring monthly or annual commitments to track cashflow and receive cutoff reminders."
              actionLabel="Add Subscription"
              onAction={() => openCreateDrawer("subscription")}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead>
                <tr className="bg-canvas border-b border-hairline text-[10.5px] uppercase tracking-[0.06em] font-medium text-ink-muted">
                  <th className="py-2.5 px-5">Vendor</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Next Cutoff</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                  <th className="py-2.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-[13px]">
                {items.map((sub) => {
                  const targetDate =
                    sub.billing_cycle === "trial" && sub.trial_end_date
                      ? sub.trial_end_date
                      : sub.next_billing_date;
                  const days = daysUntil(targetDate);
                  return (
                    <tr key={sub.id} className="hover:bg-canvas/60">
                      <td className="py-3.5 px-5 font-semibold text-ink-primary">{sub.vendor_name}</td>
                      <td className="py-3.5 px-3 text-ink-secondary whitespace-nowrap">{sub.category}</td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <p className="tabular-mono text-[12.5px] text-ink-primary">
                          {formatShortDate(targetDate)}
                        </p>
                        {sub.status !== "canceled" && (
                          <p className="tabular-mono text-[11px] text-ink-muted">
                            {formatDaysLabel(days)}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {sub.status === "canceled" ? (
                          <StatusBadge variant="neutral" label="Canceled" />
                        ) : sub.status === "paused" ? (
                          <StatusBadge variant="neutral" label="Paused" />
                        ) : sub.billing_cycle === "trial" ? (
                          <StatusBadge variant="urgent" label="Free Trial" />
                        ) : (
                          <StatusBadge variant={getUrgencyTier(days)} label={formatDaysLabel(days)} />
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <p className="tabular-mono font-semibold text-ink-primary">
                          {formatCurrency(sub.amount_cents / 100)}
                        </p>
                        <p className="tabular-mono text-[11px] text-ink-muted capitalize">
                          {sub.billing_cycle}
                        </p>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {sub.status !== "canceled" && (
                            <button
                              type="button"
                              onClick={() => cancelMut.mutate(sub.id)}
                              className="text-[12px] font-medium text-status-urgentText hover:bg-status-urgentBg px-2 py-1 rounded-[4px]"
                            >
                              Cancel
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditSubscription(sub)}
                            aria-label={`Edit ${sub.vendor_name}`}
                            className="p-1.5 rounded-[4px] text-ink-muted hover:text-ink-primary hover:bg-subtle"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
