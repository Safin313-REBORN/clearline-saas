"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Lock, FileOutput, ShieldCheck } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatCurrency } from "@/lib/date";
import { cn } from "@/lib/cn";

type LedgerTab = "subscriptions" | "warranties" | "documents";

interface PreviewRow {
  id: string;
  name: string;
  detail: string;
  dueLabel: string;
  daysLeft: number;
  amount: number;
  annualized: number;
  defaultChecked: boolean;
}

const PREVIEW_DATA: Record<LedgerTab, PreviewRow[]> = {
  subscriptions: [
    {
      id: "hs-1",
      name: "Linear Plus Trial",
      detail: "Annual trial cutoff",
      dueLabel: "2d left",
      daysLeft: 2,
      amount: 96.0,
      annualized: 96.0,
      defaultChecked: true,
    },
    {
      id: "hs-2",
      name: "Adobe Creative Cloud",
      detail: "Auto-renew annual",
      dueLabel: "5d left",
      daysLeft: 5,
      amount: 239.88,
      annualized: 239.88,
      defaultChecked: true,
    },
    {
      id: "hs-3",
      name: "Financial Times",
      detail: "Post-promo monthly",
      dueLabel: "19d left",
      daysLeft: 19,
      amount: 45.0,
      annualized: 540.0,
      defaultChecked: false,
    },
    {
      id: "hs-4",
      name: "Backblaze Personal",
      detail: "Workstation backup",
      dueLabel: "42d left",
      daysLeft: 42,
      amount: 99.0,
      annualized: 99.0,
      defaultChecked: false,
    },
  ],
  warranties: [
    {
      id: "hw-1",
      name: "MacBook Pro 14\" M4",
      detail: "S/N C02YW49PQ05D",
      dueLabel: "6d left",
      daysLeft: 6,
      amount: 2399.0,
      annualized: 2399.0,
      defaultChecked: true,
    },
    {
      id: "hw-2",
      name: "Breville Dual Boiler",
      detail: "Return window cutoff",
      dueLabel: "16d left",
      daysLeft: 16,
      amount: 1695.0,
      annualized: 1695.0,
      defaultChecked: true,
    },
    {
      id: "hw-3",
      name: "Bosch 800 Dishwasher",
      detail: "S/N FD9804002918",
      dueLabel: "25d left",
      daysLeft: 25,
      amount: 1249.0,
      annualized: 1249.0,
      defaultChecked: true,
    },
    {
      id: "hw-4",
      name: "LG C4 65\" OLED",
      detail: "Extended 3-yr plan",
      dueLabel: "520d left",
      daysLeft: 520,
      amount: 1699.0,
      annualized: 1699.0,
      defaultChecked: false,
    },
  ],
  documents: [
    {
      id: "hd-1",
      name: "Auto Insurance Policy",
      detail: "POL-****-4419",
      dueLabel: "6d left",
      daysLeft: 6,
      amount: 1420.0,
      annualized: 1420.0,
      defaultChecked: true,
    },
    {
      id: "hd-2",
      name: "Lease Notice Window",
      detail: "Unit 4B · 60d lead",
      dueLabel: "22d left",
      daysLeft: 22,
      amount: 0,
      annualized: 0,
      defaultChecked: true,
    },
    {
      id: "hd-3",
      name: "Renters Property Policy",
      detail: "CHB-****-8820",
      dueLabel: "105d left",
      daysLeft: 105,
      amount: 340.0,
      annualized: 340.0,
      defaultChecked: false,
    },
    {
      id: "hd-4",
      name: "US Passport Book",
      detail: "A****4921 · 6m rule",
      dueLabel: "190d left",
      daysLeft: 190,
      amount: 130.0,
      annualized: 130.0,
      defaultChecked: false,
    },
  ],
};

function HeroLedgerWidget() {
  const [activeTab, setActiveTab] = useState<LedgerTab>("subscriptions");
  const [selected, setSelected] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const rows of Object.values(PREVIEW_DATA)) {
      for (const r of rows) initial[r.id] = r.defaultChecked;
    }
    return initial;
  });

  const rows = PREVIEW_DATA[activeTab];

  const footerSummary = useMemo(() => {
    const checkedRows = rows.filter((r) => selected[r.id]);
    const total = checkedRows.reduce((sum, r) => sum + r.annualized, 0);
    if (activeTab === "subscriptions") {
      return {
        label: "Flagged annual leakage avoided",
        value: formatCurrency(total),
        countNote: `${checkedRows.length} of ${rows.length} flagged`,
      };
    }
    if (activeTab === "warranties") {
      return {
        label: "Protected asset value selected",
        value: formatCurrency(total),
        countNote: `${checkedRows.length} receipts linked`,
      };
    }
    return {
      label: "Renewal premiums monitored",
      value: formatCurrency(total),
      countNote: `${checkedRows.length} windows active`,
    };
  }, [activeTab, rows, selected]);

  function toggleRow(id: string) {
    setSelected((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="bg-surface border border-hairline rounded-panel shadow-hairline overflow-hidden min-w-0">
      {/* Ledger Header Bar */}
      <div className="px-4 py-3 bg-canvas border-b border-hairline flex items-center justify-between gap-2">
        <span className="tabular-mono text-[11px] uppercase tracking-[0.06em] font-medium text-ink-secondary">
          LIVE OBLIGATION LEDGER
        </span>
        <span className="tabular-mono text-[11px] text-ink-muted">
          Interactive preview
        </span>
      </div>

      {/* Category Switcher Tabs */}
      <div
        className="grid grid-cols-3 border-b border-hairline bg-surface"
        role="tablist"
        aria-label="Ledger category preview"
      >
        {(
          [
            { key: "subscriptions", label: "Subscriptions" },
            { key: "warranties", label: "Warranties" },
            { key: "documents", label: "Documents" },
          ] as Array<{ key: LedgerTab; label: string }>
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "py-2.5 text-[12.5px] font-medium transition-colors border-b-2 -mb-px",
                active
                  ? "text-brand border-brand bg-brand-tint/40"
                  : "text-ink-secondary border-transparent hover:text-ink-primary hover:bg-subtle/60"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Column Labels */}
      <div className="px-3 sm:px-4 py-2 border-b border-hairline bg-canvas/60 grid grid-cols-[18px_1fr_auto_auto] gap-2.5 sm:gap-3 items-center text-[10.5px] uppercase tracking-[0.05em] font-medium text-ink-muted">
        <span />
        <span>Record</span>
        <span className="text-right">Window</span>
        <span className="text-right w-[56px] sm:w-[72px]">Amount</span>
      </div>

      {/* Rows */}
      <div className="divide-y divide-hairline">
        {rows.map((row) => {
          const checked = Boolean(selected[row.id]);
          const urgency =
            row.daysLeft <= 7 ? "urgent" : row.daysLeft <= 30 ? "upcoming" : "safe";
          return (
            <button
              key={row.id}
              type="button"
              onClick={() => toggleRow(row.id)}
              className={cn(
                "w-full text-left px-3 sm:px-4 py-3 grid grid-cols-[18px_1fr_auto_auto] gap-2.5 sm:gap-3 items-center transition-colors",
                checked ? "bg-surface hover:bg-canvas" : "bg-canvas/50 hover:bg-canvas"
              )}
            >
              <span
                className={cn(
                  "w-4 h-4 rounded-[4px] border flex items-center justify-center transition-colors shrink-0",
                  checked
                    ? "bg-brand border-brand text-white"
                    : "bg-surface border-border-strong"
                )}
                aria-hidden="true"
              >
                {checked && <Check className="w-3 h-3" strokeWidth={2.5} />}
              </span>
              <span className="min-w-0">
                <span
                  className={cn(
                    "block text-[12.5px] sm:text-[13px] font-medium truncate",
                    checked ? "text-ink-primary" : "text-[#475569]"
                  )}
                >
                  {row.name}
                </span>
                <span className="block text-[11px] sm:text-[11.5px] text-[#475569] tabular-mono truncate">
                  {row.detail}
                </span>
              </span>
              <StatusBadge variant={urgency} label={row.dueLabel} />
              <span
                className={cn(
                  "tabular-mono text-[12px] sm:text-[12.5px] font-medium text-right w-[56px] sm:w-[72px]",
                  checked ? "text-ink-primary" : "text-[#475569]"
                )}
              >
                {row.amount > 0 ? formatCurrency(row.amount, 0) : "—"}
              </span>
            </button>
          );
        })}
      </div>

      {/* Live Calculation Footer */}
      <div className="px-4 py-3.5 bg-canvas border-t border-hairline flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11.5px] text-ink-secondary font-medium truncate">
            {footerSummary.label}
          </p>
          <p className="tabular-mono text-[11px] text-ink-muted mt-0.5">
            {footerSummary.countNote} · Click any row to toggle
          </p>
        </div>
        <p className="tabular-mono text-[20px] font-semibold text-brand shrink-0">
          {footerSummary.value}
        </p>
      </div>
    </div>
  );
}

export function HeroSection() {
  return (
    <section className="bg-canvas border-b border-hairline">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-[1.18fr_1fr] gap-10 lg:gap-12 items-center">
          {/* Left 55% Column */}
          <div className="min-w-0">
            <p className="tabular-mono text-[11.5px] uppercase tracking-[0.08em] font-medium text-brand mb-4">
              PERSONAL &amp; HOUSEHOLD OBLIGATION LEDGER
            </p>
            <h1 className="text-[32px] sm:text-[42px] lg:text-[46px] font-semibold text-ink-primary leading-[1.08] tracking-[-0.03em]">
              Stop losing money to silent renewals and expired warranties.
            </h1>
            <p className="mt-5 text-[16px] sm:text-[17px] text-ink-secondary leading-[1.55] max-w-[540px]">
              Clearline tracks recurring subscriptions, free-trial cutoffs, product
              receipts, warranties, and critical documents in one encrypted ledger—with
              staged alerts before money leaves your account.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/app"
                className={buttonClasses({ variant: "primary", size: "lg" })}
              >
                Open Vault
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#calculator"
                className={buttonClasses({ variant: "secondary", size: "lg" })}
              >
                Calculate annual leakage
              </a>
            </div>

            <div className="mt-9 pt-6 border-t border-hairline grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex items-center gap-2 text-[12.5px] text-ink-secondary">
                <Lock className="w-3.5 h-3.5 text-brand shrink-0" />
                <span>AES-256-GCM storage</span>
              </div>
              <div className="flex items-center gap-2 text-[12.5px] text-ink-secondary">
                <ShieldCheck className="w-3.5 h-3.5 text-brand shrink-0" />
                <span>Zero bank credentials</span>
              </div>
              <div className="flex items-center gap-2 text-[12.5px] text-ink-secondary">
                <FileOutput className="w-3.5 h-3.5 text-brand shrink-0" />
                <span>JSON / CSV / ZIP export</span>
              </div>
            </div>
          </div>

          {/* Right 45% Column — Live Interactive Miniature Ledger */}
          <div className="min-w-0">
            <HeroLedgerWidget />
          </div>
        </div>
      </div>
    </section>
  );
}
