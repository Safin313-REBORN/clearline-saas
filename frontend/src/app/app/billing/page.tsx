"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Archive, CreditCard, CheckCircle2 } from "lucide-react";
import { Card, CardHeader, CardBody } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorBanner } from "@/components/ui/StatePrimitives";
import { useAuth } from "@/lib/auth";
import { useAppUI } from "@/lib/app-ui";
import { FREE_PLAN_ITEM_LIMIT } from "@/lib/constants";
import { ApiError, apiFetch, downloadVaultArchive } from "@/lib/api";
import type { BillingSessionResponse, BillingStatusResponse, DashboardSummary } from "@/types/api";

export default function BillingExportPage() {
  const { user } = useAuth();
  const { pushToast } = useAppUI();
  const [notice, setNotice] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const statusQuery = useQuery({
    queryKey: ["billing", "status"],
    queryFn: () => apiFetch<BillingStatusResponse>("/api/v1/billing/status"),
  });
  const summaryQuery = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: () => apiFetch<DashboardSummary>("/api/v1/dashboard/summary"),
  });

  async function startCheckout(plan: "personal" | "household", interval: "monthly" | "annual") {
    setNotice(null);
    try {
      const res = await apiFetch<BillingSessionResponse>("/api/v1/billing/checkout-session", {
        method: "POST",
        body: JSON.stringify({ plan, interval }),
      });
      if (res.mode === "stripe") {
        window.location.href = res.url;
      } else {
        setNotice(res.message);
      }
    } catch (err) {
      pushToast("Checkout error", err instanceof ApiError ? err.message : "Error", "danger");
    }
  }

  async function openPortal() {
    setNotice(null);
    try {
      const res = await apiFetch<BillingSessionResponse>("/api/v1/billing/portal-session", {
        method: "POST",
      });
      if (res.mode === "stripe") {
        window.location.href = res.url;
      } else {
        setNotice(res.message);
      }
    } catch (err) {
      pushToast("Portal error", err instanceof ApiError ? err.message : "Error", "danger");
    }
  }

  async function handleArchiveExport() {
    setExporting(true);
    try {
      const filename = await downloadVaultArchive();
      pushToast("Archive exported", filename, "success");
    } catch (err) {
      pushToast("Export failed", err instanceof ApiError ? err.message : "Error", "danger");
    } finally {
      setExporting(false);
    }
  }

  const tier = statusQuery.data?.plan_tier ?? user?.plan_tier ?? "free";
  const count = summaryQuery.data?.counts.total ?? 0;
  const freeLimit = statusQuery.data?.free_plan_limit ?? FREE_PLAN_ITEM_LIMIT;
  const stripeReady = Boolean(statusQuery.data?.stripe_configured);

  return (
    <div className="space-y-6 min-w-0">
      <div>
        <h2 className="text-[20px] font-semibold text-ink-primary tracking-[-0.02em]">
          Billing &amp; Data Export
        </h2>
        <p className="text-[13px] text-ink-secondary mt-0.5">
          Manage subscription tier and download your complete JSON + CSV + receipts archive.
        </p>
      </div>

      {notice && (
        <ErrorBanner
          title="Stripe Test / Sandbox Mode"
          message={notice}
          onDismiss={() => setNotice(null)}
        />
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-[15px] font-semibold text-ink-primary capitalize">
              {tier} Plan
            </h3>
            <StatusBadge
              variant={stripeReady ? "safe" : "upcoming"}
              label={stripeReady ? "Stripe Connected" : "Stripe Test Mode (Keys Unset)"}
            />
          </div>
          <Button variant="secondary" size="sm" onClick={openPortal}>
            <CreditCard className="w-3.5 h-3.5" />
            Billing Portal
          </Button>
        </CardHeader>
        <CardBody className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-canvas border border-hairline rounded-control">
              <p className="text-[12px] text-ink-muted">Tracked Obligations</p>
              <p className="tabular-mono text-[22px] font-semibold text-ink-primary mt-1">
                {tier === "free" ? `${count} / ${freeLimit}` : count}
              </p>
              <p className="text-[11.5px] text-ink-muted mt-1">
                {tier === "free"
                  ? "Free Starter enforces a 5-item server-side cap."
                  : "Unlimited subscriptions, warranties & documents."}
              </p>
            </div>
            <div className="p-4 bg-canvas border border-hairline rounded-control flex flex-col justify-between gap-3">
              <div>
                <p className="text-[12px] font-semibold text-ink-primary">Upgrade Plan</p>
                <p className="text-[12px] text-ink-secondary mt-0.5">
                  Personal ($49/yr) or Household ($99/yr) with verified Stripe webhooks.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" size="sm" onClick={() => startCheckout("personal", "annual")}>
                  Personal $49/yr
                </Button>
                <Button variant="secondary" size="sm" onClick={() => startCheckout("household", "annual")}>
                  Household $99/yr
                </Button>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <h3 className="text-[15px] font-semibold text-ink-primary">Complete Vault Archive (.zip)</h3>
            <p className="text-[12.5px] text-ink-secondary mt-0.5">
              Streams <code className="tabular-mono">vault.json</code>, CSV ledgers, and uploaded receipts directly from PostgreSQL &amp; storage.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11.5px] text-status-safeText tabular-mono">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Zero lock-in
          </span>
        </CardHeader>
        <CardBody className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-control bg-canvas border border-hairline flex items-center justify-center text-brand shrink-0">
              <Archive className="w-4 h-4" />
            </span>
            <div>
              <p className="text-[13.5px] font-semibold text-ink-primary">
                clearline-archive.zip
              </p>
              <p className="text-[12.5px] text-ink-secondary">
                Includes subscriptions.csv, warranties.csv, documents.csv, vault.json, and receipt artifacts.
              </p>
            </div>
          </div>
          <Button variant="primary" size="sm" onClick={handleArchiveExport} disabled={exporting}>
            <Download className="w-3.5 h-3.5" />
            {exporting ? "Streaming..." : "Download Archive"}
          </Button>
        </CardBody>
      </Card>
    </div>
  );
}
