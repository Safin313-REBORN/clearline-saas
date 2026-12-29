"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, FileDown, Paperclip, Pencil } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormFields";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/StatePrimitives";
import { useAppUI } from "@/lib/app-ui";
import { ApiError, apiFetch, downloadClaimPdf } from "@/lib/api";
import { daysUntil, formatCurrency, formatDaysLabel, formatShortDate, getUrgencyTier } from "@/lib/date";
import type { ApiWarranty, Paginated } from "@/types/api";

export default function WarrantiesPage() {
  const { openCreateDrawer, openEditWarranty, pushToast } = useAppUI();
  const [search, setSearch] = useState("");

  const qs = new URLSearchParams({ limit: "100" });
  if (search.trim()) qs.set("search", search.trim());

  const query = useQuery({
    queryKey: ["warranties", search],
    queryFn: () => apiFetch<Paginated<ApiWarranty>>(`/api/v1/warranties?${qs.toString()}`),
  });

  async function handleDownloadPdf(id: string) {
    try {
      const name = await downloadClaimPdf(id);
      pushToast("Claim PDF generated", name, "success");
    } catch (err) {
      pushToast("PDF download failed", err instanceof ApiError ? err.message : "Error", "danger");
    }
  }

  const items = query.data?.items ?? [];

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[20px] font-semibold text-ink-primary tracking-[-0.02em]">
            Warranties &amp; Receipts Vault
          </h2>
          <p className="text-[13px] text-ink-secondary mt-0.5">
            Archive serial numbers, magic-byte-verified receipts, and download ReportLab Claim PDFs.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => openCreateDrawer("warranty")}>
          <Plus className="w-3.5 h-3.5" />
          Add Warranty
        </Button>
      </div>

      {query.isError && (
        <ErrorBanner
          message={query.error instanceof ApiError ? query.error.message : "Failed to load warranties."}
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
              placeholder="Search item, brand, serial number..."
              className="pl-8 h-8 text-[13px]"
            />
          </div>
          <span className="tabular-mono text-[12px] text-ink-muted">{query.data?.total ?? 0} records</span>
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
              title="No warranties archived"
              description="Save product serial numbers and upload proof of purchase to generate instant claim packet PDFs."
              actionLabel="Add Warranty & Receipt"
              onAction={() => openCreateDrawer("warranty")}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="bg-canvas border-b border-hairline text-[10.5px] uppercase tracking-[0.06em] font-medium text-ink-muted">
                  <th className="py-2.5 px-5">Item &amp; Merchant</th>
                  <th className="py-2.5 px-3">Serial Number</th>
                  <th className="py-2.5 px-3">Purchased</th>
                  <th className="py-2.5 px-3">Return Window</th>
                  <th className="py-2.5 px-3">Warranty Expiry</th>
                  <th className="py-2.5 px-3 text-right">Value</th>
                  <th className="py-2.5 px-5 text-right">Claim PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-[13px]">
                {items.map((w) => {
                  const days = daysUntil(w.warranty_expiry_date);
                  const retDays = w.return_window_end ? daysUntil(w.return_window_end) : -1;
                  return (
                    <tr key={w.id} className="hover:bg-canvas/60">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-ink-primary">{w.item_name}</span>
                          {w.receipt_storage_key && (
                            <Paperclip className="w-3.5 h-3.5 text-brand shrink-0" aria-label="Receipt uploaded" />
                          )}
                        </div>
                        <p className="text-[12px] text-ink-muted">
                          {w.brand || "Asset"} · {w.merchant || "Retail"}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 tabular-mono text-[12px] text-ink-secondary whitespace-nowrap">
                        {w.serial_number}
                      </td>
                      <td className="py-3.5 px-3 tabular-mono text-[12px] text-ink-secondary whitespace-nowrap">
                        {formatShortDate(w.purchase_date)}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {w.return_window_end && retDays >= 0 ? (
                          <StatusBadge variant={getUrgencyTier(retDays)} label={`${retDays}d left`} />
                        ) : (
                          <span className="tabular-mono text-[12px] text-ink-muted">Closed</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <StatusBadge
                          variant={days < 0 ? "neutral" : getUrgencyTier(days)}
                          label={days < 0 ? "Expired" : formatDaysLabel(days)}
                        />
                        <p className="tabular-mono text-[11px] text-ink-muted mt-0.5">
                          {formatShortDate(w.warranty_expiry_date)}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 text-right tabular-mono font-semibold text-ink-primary whitespace-nowrap">
                        {formatCurrency(w.purchase_price_cents / 100, 0)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button variant="secondary" size="sm" onClick={() => handleDownloadPdf(w.id)}>
                            <FileDown className="w-3.5 h-3.5 text-brand" />
                            PDF
                          </Button>
                          <button
                            type="button"
                            onClick={() => openEditWarranty(w)}
                            aria-label={`Edit ${w.item_name}`}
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
