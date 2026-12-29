"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { formatCurrency } from "@/lib/date";
import { cn } from "@/lib/cn";

export function LeakageCalculator() {
  const [activeSubs, setActiveSubs] = useState(14);
  const [unusedSubs, setUnusedSubs] = useState(2);
  const [avgMonthlyCost, setAvgMonthlyCost] = useState(24);
  const [trialConversions, setTrialConversions] = useState(2);
  const [annualHardwareSpend, setAnnualHardwareSpend] = useState(2800);
  const [unclaimedWarrantyPct, setUnclaimedWarrantyPct] = useState(8);
  const [planTier, setPlanTier] = useState<"personal" | "household">("personal");

  const metrics = useMemo(() => {
    const unusedSubLoss = unusedSubs * avgMonthlyCost * 12;
    const trialLoss = trialConversions * 79;
    const warrantyLoss = (annualHardwareSpend * unclaimedWarrantyPct) / 100;
    const totalAnnualLeakage = unusedSubLoss + trialLoss + warrantyLoss;
    const planCost = planTier === "personal" ? 49 : 99;
    const netSavings = Math.max(0, totalAnnualLeakage - planCost);
    const roiMultiple = planCost > 0 ? totalAnnualLeakage / planCost : 0;
    const breakEvenDays =
      totalAnnualLeakage > 0 ? Math.max(1, Math.ceil((planCost / totalAnnualLeakage) * 365)) : 365;

    return {
      unusedSubLoss,
      trialLoss,
      warrantyLoss,
      totalAnnualLeakage,
      planCost,
      netSavings,
      roiMultiple,
      breakEvenDays,
    };
  }, [unusedSubs, avgMonthlyCost, trialConversions, annualHardwareSpend, unclaimedWarrantyPct, planTier]);

  return (
    <section id="calculator" className="bg-surface border-b border-hairline scroll-mt-16">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="max-w-2xl mb-10">
          <p className="tabular-mono text-[11px] uppercase tracking-[0.08em] font-medium text-brand mb-2.5">
            EXPOSURE &amp; BREAK-EVEN MODEL
          </p>
          <h2 className="text-[26px] sm:text-[32px] font-semibold text-ink-primary leading-[1.15]">
            Quantify annual leakage before choosing a plan.
          </h2>
          <p className="mt-3 text-[15px] text-ink-secondary leading-relaxed">
            Adjust the assumptions below to reflect your household spend. Estimates are
            computed locally using standard annualization formulas.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 border border-hairline rounded-panel shadow-hairline overflow-hidden bg-surface">
          {/* Left Inputs Column */}
          <div className="p-6 sm:p-8 space-y-6 border-b lg:border-b-0 lg:border-r border-hairline">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-hairline">
              <span className="text-[13px] font-semibold text-ink-primary whitespace-nowrap">
                Input Assumptions
              </span>
              <div className="inline-flex border border-hairline rounded-control overflow-hidden bg-canvas p-0.5 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setPlanTier("personal")}
                  className={cn(
                    "px-2.5 py-1 text-[12px] font-medium rounded-[4px] transition-colors whitespace-nowrap",
                    planTier === "personal"
                      ? "bg-surface text-ink-primary border border-hairline shadow-hairline"
                      : "text-ink-secondary hover:text-ink-primary"
                  )}
                >
                  Personal ($49/yr)
                </button>
                <button
                  type="button"
                  onClick={() => setPlanTier("household")}
                  className={cn(
                    "px-2.5 py-1 text-[12px] font-medium rounded-[4px] transition-colors whitespace-nowrap",
                    planTier === "household"
                      ? "bg-surface text-ink-primary border border-hairline shadow-hairline"
                      : "text-ink-secondary hover:text-ink-primary"
                  )}
                >
                  Household ($99/yr)
                </button>
              </div>
            </div>

            <div className="space-y-5">
              <div>
                <div className="flex justify-between text-[13px] mb-2">
                  <label htmlFor="calc-active-subs" className="text-ink-primary font-medium">
                    Active recurring subscriptions
                  </label>
                  <span className="tabular-mono text-ink-primary font-semibold">{activeSubs}</span>
                </div>
                <input
                  id="calc-active-subs"
                  type="range"
                  min={3}
                  max={40}
                  value={activeSubs}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setActiveSubs(next);
                    if (unusedSubs > next) setUnusedSubs(next);
                  }}
                  className="cl-range"
                />
              </div>

              <div>
                <div className="flex justify-between text-[13px] mb-2">
                  <label htmlFor="calc-unused-subs" className="text-ink-primary font-medium">
                    Unused / forgotten subscriptions
                  </label>
                  <span className="tabular-mono text-ink-primary font-semibold">{unusedSubs}</span>
                </div>
                <input
                  id="calc-unused-subs"
                  type="range"
                  min={0}
                  max={Math.min(12, activeSubs)}
                  value={unusedSubs}
                  onChange={(e) => setUnusedSubs(Number(e.target.value))}
                  className="cl-range"
                />
              </div>

              <div>
                <div className="flex justify-between text-[13px] mb-2">
                  <label htmlFor="calc-avg-cost" className="text-ink-primary font-medium">
                    Average monthly cost per unused service
                  </label>
                  <span className="tabular-mono text-ink-primary font-semibold">
                    {formatCurrency(avgMonthlyCost, 0)}/mo
                  </span>
                </div>
                <input
                  id="calc-avg-cost"
                  type="range"
                  min={5}
                  max={100}
                  step={1}
                  value={avgMonthlyCost}
                  onChange={(e) => setAvgMonthlyCost(Number(e.target.value))}
                  className="cl-range"
                />
              </div>

              <div>
                <div className="flex justify-between text-[13px] mb-2">
                  <label htmlFor="calc-trials" className="text-ink-primary font-medium">
                    Unintentional trial conversions / year ($79 avg)
                  </label>
                  <span className="tabular-mono text-ink-primary font-semibold">
                    {trialConversions}
                  </span>
                </div>
                <input
                  id="calc-trials"
                  type="range"
                  min={0}
                  max={10}
                  value={trialConversions}
                  onChange={(e) => setTrialConversions(Number(e.target.value))}
                  className="cl-range"
                />
              </div>

              <div>
                <div className="flex justify-between text-[13px] mb-2">
                  <label htmlFor="calc-hardware" className="text-ink-primary font-medium">
                    Annual major purchases (electronics, appliances)
                  </label>
                  <span className="tabular-mono text-ink-primary font-semibold">
                    {formatCurrency(annualHardwareSpend, 0)}
                  </span>
                </div>
                <input
                  id="calc-hardware"
                  type="range"
                  min={0}
                  max={15000}
                  step={200}
                  value={annualHardwareSpend}
                  onChange={(e) => setAnnualHardwareSpend(Number(e.target.value))}
                  className="cl-range"
                />
              </div>

              <div>
                <div className="flex justify-between text-[13px] mb-2">
                  <label htmlFor="calc-warranty-pct" className="text-ink-primary font-medium">
                    Unclaimed warranty / missed return exposure
                  </label>
                  <span className="tabular-mono text-ink-primary font-semibold">
                    {unclaimedWarrantyPct}%
                  </span>
                </div>
                <input
                  id="calc-warranty-pct"
                  type="range"
                  min={0}
                  max={25}
                  value={unclaimedWarrantyPct}
                  onChange={(e) => setUnclaimedWarrantyPct(Number(e.target.value))}
                  className="cl-range"
                />
              </div>
            </div>
          </div>

          {/* Right Financial Statement Column */}
          <div className="p-6 sm:p-8 bg-canvas flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-hairline">
                <span className="tabular-mono text-[11.5px] uppercase tracking-[0.06em] font-medium text-ink-secondary">
                  ESTIMATED ANNUAL STATEMENT
                </span>
                <span className="tabular-mono text-[11px] text-ink-muted">USD · 12-mo basis</span>
              </div>

              <dl className="divide-y divide-hairline mt-2 text-[13.5px]">
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-ink-secondary">Unused recurring subscriptions</dt>
                  <dd className="tabular-mono font-medium text-ink-primary">
                    {formatCurrency(metrics.unusedSubLoss)}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-ink-secondary">Unintentional free-trial renewals</dt>
                  <dd className="tabular-mono font-medium text-ink-primary">
                    {formatCurrency(metrics.trialLoss)}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-ink-secondary">Missed warranties &amp; return windows</dt>
                  <dd className="tabular-mono font-medium text-ink-primary">
                    {formatCurrency(metrics.warrantyLoss)}
                  </dd>
                </div>
                <div className="py-3.5 flex justify-between gap-4 font-semibold">
                  <dt className="text-ink-primary">Gross estimated annual leakage</dt>
                  <dd className="tabular-mono text-ink-primary">
                    {formatCurrency(metrics.totalAnnualLeakage)}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-ink-secondary">
                    Less: Clearline {planTier === "personal" ? "Personal" : "Household"} (annual)
                  </dt>
                  <dd className="tabular-mono text-ink-secondary">
                    -{formatCurrency(metrics.planCost)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="pt-5 border-t border-border-strong space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-surface border border-hairline rounded-control p-3.5">
                  <p className="text-[11px] uppercase tracking-[0.05em] text-ink-muted font-medium">
                    Net Annual Savings
                  </p>
                  <p className="tabular-mono text-[20px] font-semibold text-brand mt-1">
                    {formatCurrency(metrics.netSavings, 0)}
                  </p>
                </div>
                <div className="bg-surface border border-hairline rounded-control p-3.5">
                  <p className="text-[11px] uppercase tracking-[0.05em] text-ink-muted font-medium">
                    Break-Even Period
                  </p>
                  <p className="tabular-mono text-[20px] font-semibold text-ink-primary mt-1">
                    {metrics.breakEvenDays}d
                  </p>
                </div>
                <div className="bg-surface border border-hairline rounded-control p-3.5">
                  <p className="text-[11px] uppercase tracking-[0.05em] text-ink-muted font-medium">
                    Return Multiple
                  </p>
                  <p className="tabular-mono text-[20px] font-semibold text-ink-primary mt-1">
                    {metrics.roiMultiple.toFixed(1)}×
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-[12px] text-ink-muted">
                  Free Starter tracks up to 5 obligations at $0.
                </p>
                <Link
                  href="/app"
                  className={buttonClasses({ variant: "primary", size: "md" })}
                >
                  Open Vault
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
