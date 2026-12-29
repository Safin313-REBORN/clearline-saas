"use client";

import React, { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  CreditCard,
  ShieldCheck,
  FileText,
  Plus,
  Download,
  CornerDownLeft,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useAppUI } from "@/lib/app-ui";
import { apiFetch, downloadVaultArchive } from "@/lib/api";
import { formatCurrency, formatShortDate } from "@/lib/date";
import type { ApiDocument, ApiSubscription, ApiWarranty, Paginated } from "@/types/api";

export function CommandPalette() {
  const router = useRouter();
  const {
    commandOpen,
    setCommandOpen,
    openCreateDrawer,
    openEditSubscription,
    openEditWarranty,
    openEditDocument,
    pushToast,
  } = useAppUI();
  const [query, setQuery] = useState("");

  const subsQuery = useQuery({
    queryKey: ["subscriptions", "all"],
    queryFn: () => apiFetch<Paginated<ApiSubscription>>("/api/v1/subscriptions?limit=100"),
    enabled: commandOpen,
  });
  const warsQuery = useQuery({
    queryKey: ["warranties", "all"],
    queryFn: () => apiFetch<Paginated<ApiWarranty>>("/api/v1/warranties?limit=100"),
    enabled: commandOpen,
  });
  const docsQuery = useQuery({
    queryKey: ["documents", "all"],
    queryFn: () => apiFetch<Paginated<ApiDocument>>("/api/v1/documents?limit=100"),
    enabled: commandOpen,
  });

  const closeAndReset = useCallback(() => {
    setCommandOpen(false);
    setQuery("");
  }, [setCommandOpen]);

  const handleExport = useCallback(async () => {
    try {
      const name = await downloadVaultArchive();
      pushToast("Vault exported", `${name} downloaded.`, "success");
    } catch {
      pushToast("Export failed", "Could not download vault archive.", "danger");
    }
    closeAndReset();
  }, [pushToast, closeAndReset]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const subs = (subsQuery.data?.items ?? [])
      .filter(
        (s) =>
          !q || s.vendor_name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((s) => ({
        id: s.id,
        title: s.vendor_name,
        meta: `${formatCurrency(s.amount_cents / 100)} · ${s.billing_cycle}`,
        icon: CreditCard,
        onSelect: () => {
          openEditSubscription(s);
          closeAndReset();
        },
      }));

    const wars = (warsQuery.data?.items ?? [])
      .filter(
        (w) =>
          !q ||
          w.item_name.toLowerCase().includes(q) ||
          w.serial_number.toLowerCase().includes(q) ||
          w.merchant.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((w) => ({
        id: w.id,
        title: w.item_name,
        meta: `S/N ${w.serial_number}`,
        icon: ShieldCheck,
        onSelect: () => {
          openEditWarranty(w);
          closeAndReset();
        },
      }));

    const docs = (docsQuery.data?.items ?? [])
      .filter(
        (d) =>
          !q ||
          d.doc_title.toLowerCase().includes(q) ||
          d.issuer.toLowerCase().includes(q) ||
          d.identifier_masked.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .map((d) => ({
        id: d.id,
        title: d.doc_title,
        meta: `Exp ${formatShortDate(d.expiry_date)}`,
        icon: FileText,
        onSelect: () => {
          openEditDocument(d);
          closeAndReset();
        },
      }));

    return [...subs, ...wars, ...docs];
  }, [
    query,
    subsQuery.data,
    warsQuery.data,
    docsQuery.data,
    openEditSubscription,
    openEditWarranty,
    openEditDocument,
    closeAndReset,
  ]);

  const quickActions = [
    {
      label: "Add Subscription or Free Trial",
      icon: Plus,
      onClick: () => {
        openCreateDrawer("subscription");
        closeAndReset();
      },
    },
    {
      label: "Add Warranty & Receipt",
      icon: Plus,
      onClick: () => {
        openCreateDrawer("warranty");
        closeAndReset();
      },
    },
    {
      label: "Add Critical Document",
      icon: Plus,
      onClick: () => {
        openCreateDrawer("document");
        closeAndReset();
      },
    },
    {
      label: "Export Complete Vault (ZIP)",
      icon: Download,
      onClick: handleExport,
    },
    {
      label: "Go to Alert Logs",
      icon: CornerDownLeft,
      onClick: () => {
        router.push("/app/alerts");
        closeAndReset();
      },
    },
  ];

  return (
    <Modal open={commandOpen} onClose={closeAndReset} hideHeader maxWidthClass="max-w-[580px]">
      <div className="bg-surface">
        <div className="px-4 h-12 border-b border-hairline flex items-center gap-3">
          <Search className="w-4 h-4 text-ink-muted shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search subscriptions, serial numbers, documents..."
            className="w-full h-full bg-transparent text-[14px] text-ink-primary placeholder:text-ink-muted focus:outline-none"
          />
          <kbd className="tabular-mono text-[10.5px] text-ink-muted bg-subtle border border-hairline px-1.5 py-0.5 rounded-[4px] shrink-0">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2 space-y-3">
          <div>
            <p className="px-2.5 py-1.5 text-[10.5px] uppercase tracking-[0.06em] font-medium text-ink-muted">
              Quick Actions
            </p>
            <div className="space-y-0.5">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.label}
                    type="button"
                    onClick={act.onClick}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-control text-[13px] font-medium text-ink-primary hover:bg-subtle transition-colors text-left"
                  >
                    <Icon className="w-3.5 h-3.5 text-brand shrink-0" />
                    <span>{act.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-hairline pt-2">
            <p className="px-2.5 py-1.5 text-[10.5px] uppercase tracking-[0.06em] font-medium text-ink-muted">
              Vault Records ({results.length})
            </p>
            {results.length === 0 ? (
              <p className="px-2.5 py-4 text-[13px] text-ink-muted text-center">
                No matching records found.
              </p>
            ) : (
              <div className="space-y-0.5">
                {results.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onSelect}
                      className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-control hover:bg-subtle transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                        <span className="text-[13px] font-medium text-ink-primary truncate">
                          {item.title}
                        </span>
                      </span>
                      <span className="tabular-mono text-[11.5px] text-ink-muted shrink-0">
                        {item.meta}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
