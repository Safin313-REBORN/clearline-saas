"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

const PLANS = [
  {
    id: "starter",
    name: "Free Starter",
    tagline: "For evaluating Clearline with essential commitments.",
    monthlyPrice: "$0",
    annualPrice: "$0",
    billingNote: "Free indefinitely · No card required",
    cta: "Start Free",
    featured: false,
    highlights: [
      "Up to 5 tracked records total",
      "Email deadline alerts (7d & 1d)",
      "Basic receipt file attachments",
      "Full JSON & CSV export",
    ],
  },
  {
    id: "personal",
    name: "Personal",
    tagline: "Complete obligation ledger for an individual vault.",
    monthlyPrice: "$6",
    annualPrice: "$49",
    billingNoteAnnual: "Billed annually ($4.08/mo · Save 32%)",
    billingNoteMonthly: "Billed monthly · Cancel anytime",
    cta: "Open Personal Vault",
    featured: true,
    highlights: [
      "Unlimited subscriptions, trials & warranties",
      "Multi-stage alerts (30d / 14d / 7d / 1d)",
      "1-click printable Warranty Claim Packet PDF",
      "Calendar ICS feed & SMS escalations",
    ],
  },
  {
    id: "household",
    name: "Household",
    tagline: "Shared vault governance for families and partners.",
    monthlyPrice: "$12",
    annualPrice: "$99",
    billingNoteAnnual: "Billed annually ($8.25/mo · Save 31%)",
    billingNoteMonthly: "Billed monthly · Cancel anytime",
    cta: "Open Household Vault",
    featured: false,
    highlights: [
      "Everything in Personal",
      "Up to 6 members with RBAC roles",
      "Shared household & read-only CPA scopes",
      "50 GB encrypted receipt & document archive",
    ],
  },
];

const MATRIX_ROWS: Array<{
  label: string;
  starter: string | boolean;
  personal: string | boolean;
  household: string | boolean;
}> = [
  { label: "Tracked obligations (subs, warranties, docs)", starter: "5 records", personal: "Unlimited", household: "Unlimited" },
  { label: "Encrypted receipt & invoice archive", starter: "250 MB", personal: "10 GB", household: "50 GB" },
  { label: "Alert stages (30d / 14d / 7d / 1d)", starter: "7d & 1d only", personal: true, household: true },
  { label: "1-click Claim Packet PDF generator", starter: false, personal: true, household: true },
  { label: "Calendar ICS & SMS escalation", starter: false, personal: true, household: true },
  { label: "Role-based household access (RBAC)", starter: "1 seat", personal: "1 seat", household: "Up to 6 seats" },
  { label: "Zero bank-credential architecture", starter: true, personal: true, household: true },
  { label: "Instant JSON / CSV / ZIP full export", starter: true, personal: true, household: true },
];

function MatrixCell({ value }: { value: string | boolean }) {
  if (typeof value === "boolean") {
    return value ? (
      <Check className="w-4 h-4 text-brand mx-auto" aria-label="Included" />
    ) : (
      <Minus className="w-4 h-4 text-border-strong mx-auto" aria-label="Not included" />
    );
  }
  return <span className="tabular-mono text-[12.5px] text-ink-primary">{value}</span>;
}

export function PricingSection() {
  const [annual, setAnnual] = useState(true);

  return (
    <section id="pricing" className="bg-canvas border-b border-hairline scroll-mt-16">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
          <div className="max-w-xl">
            <p className="tabular-mono text-[11px] uppercase tracking-[0.08em] font-medium text-brand mb-2.5">
              TRANSPARENT PRICING
            </p>
            <h2 className="text-[26px] sm:text-[32px] font-semibold text-ink-primary leading-[1.15]">
              Predictable annual cost. Zero hidden tiers.
            </h2>
          </div>

          <div
            className="inline-flex items-center p-1 bg-surface border border-hairline rounded-control shadow-hairline self-start sm:self-auto"
            role="group"
            aria-label="Billing frequency"
          >
            <button
              type="button"
              onClick={() => setAnnual(false)}
              className={cn(
                "px-3.5 py-1.5 text-[13px] font-medium rounded-[4px] transition-colors",
                !annual ? "bg-brand text-white" : "text-ink-secondary hover:text-ink-primary"
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setAnnual(true)}
              className={cn(
                "px-3.5 py-1.5 text-[13px] font-medium rounded-[4px] transition-colors flex items-center gap-2",
                annual ? "bg-brand text-white" : "text-ink-secondary hover:text-ink-primary"
              )}
            >
              Annual
              <span
                className={cn(
                  "tabular-mono text-[10.5px] px-1.5 py-0.5 rounded-[3px]",
                  annual
                    ? "bg-white/15 text-white"
                    : "bg-brand-tint text-brand border border-brand-border"
                )}
              >
                -32%
              </span>
            </button>
          </div>
        </div>

        {/* 3-Column Architectural Pricing Table */}
        <div className="grid grid-cols-1 lg:grid-cols-3 border border-hairline rounded-panel shadow-hairline overflow-hidden bg-surface divide-y lg:divide-y-0 lg:divide-x divide-hairline">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={cn(
                "p-6 sm:p-8 flex flex-col justify-between",
                plan.featured && "border-t-2 lg:border-t-2 border-t-brand bg-canvas/40"
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[17px] font-semibold text-ink-primary tracking-[-0.02em]">
                    {plan.name}
                  </h3>
                  {plan.featured && (
                    <span className="tabular-mono text-[10px] uppercase tracking-[0.06em] font-medium text-brand bg-brand-tint border border-brand-border px-2 py-0.5 rounded-[4px]">
                      Standard
                    </span>
                  )}
                </div>
                <p className="text-[13.5px] text-ink-secondary mt-1.5 leading-relaxed">
                  {plan.tagline}
                </p>

                <div className="mt-6 pb-6 border-b border-hairline">
                  <div className="flex items-baseline gap-1.5">
                    <span className="tabular-mono text-[34px] font-semibold text-ink-primary leading-none">
                      {annual ? plan.annualPrice : plan.monthlyPrice}
                    </span>
                    <span className="tabular-mono text-[13px] text-ink-muted">
                      {plan.id === "starter" ? "" : annual ? "/yr" : "/mo"}
                    </span>
                  </div>
                  <p className="text-[12px] text-ink-muted mt-2">
                    {plan.id === "starter"
                      ? plan.billingNote
                      : annual
                        ? plan.billingNoteAnnual
                        : plan.billingNoteMonthly}
                  </p>
                </div>

                <ul className="mt-6 space-y-3 text-[13px] text-ink-secondary">
                  {plan.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8">
                <Link
                  href="/app"
                  className={buttonClasses({
                    variant: plan.featured ? "primary" : "secondary",
                    size: "md",
                    className: "w-full",
                  })}
                >
                  {plan.cta}
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* Architectural Feature Matrix */}
        <div className="mt-8 bg-surface border border-hairline rounded-panel shadow-hairline overflow-hidden">
          <div className="px-5 py-3 bg-canvas border-b border-hairline">
            <h3 className="tabular-mono text-[11px] uppercase tracking-[0.06em] font-medium text-ink-secondary">
              FEATURE SPECIFICATION MATRIX
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-hairline text-[12px] font-semibold text-ink-primary">
                  <th className="py-3 px-5 w-[46%]">Capability</th>
                  <th className="py-3 px-4 text-center">Starter</th>
                  <th className="py-3 px-4 text-center text-brand">Personal</th>
                  <th className="py-3 px-4 text-center">Household</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-[13px]">
                {MATRIX_ROWS.map((row) => (
                  <tr key={row.label} className="hover:bg-canvas/50">
                    <td className="py-3 px-5 text-ink-secondary">{row.label}</td>
                    <td className="py-3 px-4 text-center">
                      <MatrixCell value={row.starter} />
                    </td>
                    <td className="py-3 px-4 text-center bg-brand-tint/20">
                      <MatrixCell value={row.personal} />
                    </td>
                    <td className="py-3 px-4 text-center">
                      <MatrixCell value={row.household} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
