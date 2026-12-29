"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Pencil } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/FormFields";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/StatePrimitives";
import { useAppUI } from "@/lib/app-ui";
import { ApiError, apiFetch } from "@/lib/api";
import { daysUntil, formatDaysLabel, formatShortDate, getUrgencyTier } from "@/lib/date";
import type { ApiDocument, Paginated } from "@/types/api";

export default function DocumentsPage() {
  const { openCreateDrawer, openEditDocument } = useAppUI();
  const [search, setSearch] = useState("");
  const [docType, setDocType] = useState("all");

  const qs = new URLSearchParams({ limit: "100" });
  if (search.trim()) qs.set("search", search.trim());
  if (docType !== "all") qs.set("doc_type", docType);

  const query = useQuery({
    queryKey: ["documents", search, docType],
    queryFn: () => apiFetch<Paginated<ApiDocument>>(`/api/v1/documents?${qs.toString()}`),
  });

  const items = query.data?.items ?? [];

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[20px] font-semibold text-ink-primary tracking-[-0.02em]">
            Critical Documents &amp; Renewals
          </h2>
          <p className="text-[13px] text-ink-secondary mt-0.5">
            Track passports, insurance policies, leases, licenses, and domain expiries.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => openCreateDrawer("document")}>
          <Plus className="w-3.5 h-3.5" />
          Add Document
        </Button>
      </div>

      {query.isError && (
        <ErrorBanner
          message={query.error instanceof ApiError ? query.error.message : "Failed to load documents."}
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
              placeholder="Search title, issuer, masked ID..."
              className="pl-8 h-8 text-[13px]"
            />
          </div>
          <div className="w-full sm:w-[180px]">
            <Select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="h-8 text-[13px]"
            >
              <option value="all">All types</option>
              <option value="passport">Passport</option>
              <option value="insurance">Insurance</option>
              <option value="license">License</option>
              <option value="lease">Lease</option>
              <option value="domain">Domain</option>
              <option value="other">Other</option>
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
              title="No documents tracked"
              description="Add passports, lease notice windows, or insurance policies to receive staged reminders."
              actionLabel="Add Document"
              onAction={() => openCreateDrawer("document")}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-canvas border-b border-hairline text-[10.5px] uppercase tracking-[0.06em] font-medium text-ink-muted">
                  <th className="py-2.5 px-5">Document &amp; Issuer</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Masked Ref</th>
                  <th className="py-2.5 px-3">Alert Ladder</th>
                  <th className="py-2.5 px-3">Expiry</th>
                  <th className="py-2.5 px-5 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-[13px]">
                {items.map((doc) => {
                  const days = daysUntil(doc.expiry_date);
                  return (
                    <tr key={doc.id} className="hover:bg-canvas/60">
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-ink-primary">{doc.doc_title}</p>
                        <p className="text-[12px] text-ink-muted">{doc.issuer || "Issuer unspecified"}</p>
                      </td>
                      <td className="py-3.5 px-3 capitalize text-ink-secondary whitespace-nowrap">
                        {doc.doc_type}
                      </td>
                      <td className="py-3.5 px-3 tabular-mono text-[12px] text-ink-secondary whitespace-nowrap">
                        {doc.identifier_masked || "—"}
                      </td>
                      <td className="py-3.5 px-3 tabular-mono text-[11.5px] text-ink-muted whitespace-nowrap">
                        {(doc.alert_days_before || [30, 7, 1]).map((d) => `${d}d`).join(" / ")}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <StatusBadge
                          variant={days < 0 ? "neutral" : getUrgencyTier(days)}
                          label={days < 0 ? "Expired" : formatDaysLabel(days)}
                        />
                        <p className="tabular-mono text-[11px] text-ink-muted mt-0.5">
                          {formatShortDate(doc.expiry_date)}
                        </p>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditDocument(doc)}
                          aria-label={`Edit ${doc.doc_title}`}
                          className="p-1.5 rounded-[4px] text-ink-muted hover:text-ink-primary hover:bg-subtle"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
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
