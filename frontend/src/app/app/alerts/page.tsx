"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/StatePrimitives";
import { ApiError, apiFetch } from "@/lib/api";
import { formatShortDate } from "@/lib/date";
import type { AlertLog } from "@/types/api";

export default function AlertsPage() {
  const query = useQuery({
    queryKey: ["alerts", "logs"],
    queryFn: () => apiFetch<AlertLog[]>("/api/v1/alerts/logs"),
  });

  const logs = query.data ?? [];

  return (
    <div className="space-y-6 min-w-0">
      <div>
        <h2 className="text-[20px] font-semibold text-ink-primary tracking-[-0.02em]">
          Alert Schedule &amp; Dispatch Logs
        </h2>
        <p className="text-[13px] text-ink-secondary mt-0.5">
          Idempotent 30d / 7d / 1d reminder dispatches executed by{" "}
          <code className="tabular-mono text-[12px] bg-subtle px-1 py-0.5 rounded-[3px]">
            POST /api/v1/internal/run-alerts
          </code>
          .
        </p>
      </div>

      {query.isError && (
        <ErrorBanner
          message={query.error instanceof ApiError ? query.error.message : "Failed to load alert logs."}
          onRetry={() => query.refetch()}
        />
      )}

      <Card>
        <CardHeader>
          <h3 className="text-[14.5px] font-semibold text-ink-primary">
            Recorded Alert Dispatches ({logs.length})
          </h3>
          <span className="tabular-mono text-[11.5px] text-ink-muted">Idempotent ledger</span>
        </CardHeader>

        {query.isLoading ? (
          <div className="p-5 space-y-2.5">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-10 w-full" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No alert dispatches recorded yet"
              description="Reminders appear here once the scheduled alert cron runs for obligations reaching their 30d, 7d, or 1d cutoff."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-canvas border-b border-hairline text-[10.5px] uppercase tracking-[0.06em] font-medium text-ink-muted">
                  <th className="py-2.5 px-5">Entity</th>
                  <th className="py-2.5 px-3">Trigger Date</th>
                  <th className="py-2.5 px-3">Channel</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-5">Idempotency Key</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-[13px]">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-canvas/60">
                    <td className="py-3 px-5 capitalize font-medium text-ink-primary">
                      {log.entity_type}
                    </td>
                    <td className="py-3 px-3 tabular-mono text-[12px] text-ink-secondary">
                      {formatShortDate(log.trigger_date)}
                    </td>
                    <td className="py-3 px-3 uppercase tabular-mono text-[11.5px] text-ink-secondary">
                      {log.channel}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge
                        variant={log.status === "sent" || log.status === "logged_sandbox" ? "safe" : "upcoming"}
                        label={log.status}
                      />
                    </td>
                    <td className="py-3 px-5 tabular-mono text-[11px] text-ink-muted truncate max-w-[260px]">
                      {log.idempotency_key}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
