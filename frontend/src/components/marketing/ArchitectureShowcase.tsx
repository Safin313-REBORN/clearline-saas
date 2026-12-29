"use client";

import React, { useState } from "react";
import { FileText, Check } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { ClaimPacketModal } from "@/components/shared/ClaimPacketModal";
import { addDaysISO, formatCurrency, formatShortDate, getTodayUTC } from "@/lib/date";
import type { WarrantyRecord } from "@/types/vault";

const SAMPLE_CLAIM_WARRANTY: WarrantyRecord = {
  id: "demo-macbook",
  productName: "MacBook Pro 14\" M4 Pro",
  manufacturer: "Apple Inc.",
  category: "Computing",
  merchant: "Apple Store Fifth Ave",
  serialNumber: "C02YW49PQ05D",
  orderNumber: "W1284920314",
  purchaseDate: addDaysISO(-358, getTodayUTC()),
  purchasePrice: 2399.0,
  returnWindowEnd: addDaysISO(-344, getTodayUTC()),
  warrantyExpiryDate: addDaysISO(6, getTodayUTC()),
  coverageType: "Manufacturer",
  claimStatus: "active",
  owner: "Elena Novak",
  receipt: {
    name: "apple_receipt_W1284920314.pdf",
    sizeBytes: 184320,
    mimeType: "application/pdf",
    uploadedAt: addDaysISO(-358, getTodayUTC()),
  },
  notes: "Structured evidence packet compiled directly from Clearline warranty ledger.",
};

export function ArchitectureShowcase() {
  const [canceledIds, setCanceledIds] = useState<Record<string, boolean>>({});
  const [claimOpen, setClaimOpen] = useState(false);

  const subRows = [
    {
      id: "b1-linear",
      vendor: "Linear Plus (Trial)",
      cadence: "Annual · 30d/7d/1d",
      nextDate: "2d left",
      urgency: "urgent" as const,
      annual: 96.0,
    },
    {
      id: "b1-adobe",
      vendor: "Adobe Photography",
      cadence: "Annual · 30d/14d/7d",
      nextDate: "5d left",
      urgency: "urgent" as const,
      annual: 239.88,
    },
    {
      id: "b1-ft",
      vendor: "Financial Times",
      cadence: "Monthly · 14d/7d",
      nextDate: "19d left",
      urgency: "upcoming" as const,
      annual: 540.0,
    },
  ];

  const warrantyRows = [
    {
      id: "b2-mbp",
      item: "MacBook Pro 14\" M4",
      serial: "C02YW49PQ05D",
      purchased: formatShortDate(addDaysISO(-358, getTodayUTC())),
      returnWindow: "Closed",
      expiry: "6d left",
      urgency: "urgent" as const,
    },
    {
      id: "b2-breville",
      item: "Breville Dual Boiler",
      serial: "BRV-2411-94821",
      purchased: formatShortDate(addDaysISO(-14, getTodayUTC())),
      returnWindow: "16d left",
      expiry: "716d left",
      urgency: "upcoming" as const,
    },
    {
      id: "b2-bosch",
      item: "Bosch 800 Dishwasher",
      serial: "FD9804002918",
      purchased: formatShortDate(addDaysISO(-340, getTodayUTC())),
      returnWindow: "Closed",
      expiry: "25d left",
      urgency: "upcoming" as const,
    },
  ];

  const docRows = [
    {
      id: "b3-auto",
      doc: "Auto Insurance Policy",
      ref: "POL-****-4419",
      leadTime: "30d lead",
      window: "6d left",
      urgency: "urgent" as const,
      role: "Co-Admin",
    },
    {
      id: "b3-lease",
      doc: "Apartment Lease Notice",
      ref: "UNIT-4B-2026",
      leadTime: "60d lead",
      window: "22d left",
      urgency: "upcoming" as const,
      role: "Owner",
    },
    {
      id: "b3-pass",
      doc: "US Passport Book",
      ref: "A****4921",
      leadTime: "180d lead",
      window: "190d left",
      urgency: "safe" as const,
      role: "Auditor",
    },
  ];

  return (
    <section id="product" className="bg-canvas border-b border-hairline scroll-mt-16">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="max-w-2xl mb-12">
          <p className="tabular-mono text-[11px] uppercase tracking-[0.08em] font-medium text-brand mb-2.5">
            CORE ARCHITECTURE
          </p>
          <h2 className="text-[26px] sm:text-[32px] font-semibold text-ink-primary leading-[1.15]">
            Three structured ledgers. One deadline engine.
          </h2>
        </div>

        <div className="divide-y divide-hairline border-t border-hairline">
          {/* Band 1: Subscriptions & Trial Kill Switch */}
          <div className="py-10 sm:py-12 grid grid-cols-1 lg:grid-cols-[0.78fr_1.22fr] gap-8 lg:gap-10 items-start">
            <div className="min-w-0">
              <p className="tabular-mono text-[11px] text-ink-muted uppercase tracking-[0.06em]">
                01 / RECURRING COMMITMENTS
              </p>
              <h3 className="text-[21px] font-semibold text-ink-primary tracking-[-0.02em] mt-2">
                Subscription &amp; Free-Trial Kill Switch
              </h3>
              <p className="text-[14.5px] text-ink-secondary leading-[1.6] mt-3">
                Track monthly, quarterly, and annual commitments alongside trial end dates.
                Multi-stage alert rules escalate at 30, 14, 7, and 1 day before billing
                cycles execute.
              </p>
              <ul className="mt-4 space-y-2 text-[13px] text-ink-secondary">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-brand shrink-0" />
                  Automatic annualized spend roll-ups
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-brand shrink-0" />
                  No Plaid or bank login required
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-brand shrink-0" />
                  Direct cancellation links and audit notes
                </li>
              </ul>
            </div>

            <div className="bg-surface border border-hairline rounded-panel shadow-hairline overflow-hidden min-w-0">
              {/* Mobile stacked card layout */}
              <div className="sm:hidden divide-y divide-hairline">
                {subRows.map((row) => {
                  const isCanceled = Boolean(canceledIds[row.id]);
                  return (
                    <div key={row.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-medium text-ink-primary truncate">
                            {row.vendor}
                          </p>
                          <p className="tabular-mono text-[11px] text-ink-secondary mt-0.5">
                            {row.cadence}
                          </p>
                        </div>
                        <StatusBadge
                          variant={isCanceled ? "neutral" : row.urgency}
                          label={isCanceled ? "Queued" : row.nextDate}
                        />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="tabular-mono text-[13px] font-semibold text-ink-primary">
                          {formatCurrency(row.annual)}/yr
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCanceledIds((prev) => ({
                              ...prev,
                              [row.id]: !prev[row.id],
                            }))
                          }
                          className="text-[12.5px] font-medium text-brand hover:underline"
                        >
                          {isCanceled ? "Restore" : "Cancel"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Desktop/tablet ledger table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[440px]">
                  <thead>
                    <tr className="bg-canvas border-b border-hairline text-[10.5px] uppercase tracking-[0.06em] font-medium text-ink-muted">
                      <th className="py-2.5 px-4">Service</th>
                      <th className="py-2.5 px-3">Alert Ladder</th>
                      <th className="py-2.5 px-3">Cutoff</th>
                      <th className="py-2.5 px-3 text-right">Annual</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline text-[13px]">
                    {subRows.map((row) => {
                      const isCanceled = Boolean(canceledIds[row.id]);
                      return (
                        <tr key={row.id} className="hover:bg-canvas/60">
                          <td className="py-3 px-4 font-medium text-ink-primary whitespace-nowrap">
                            {row.vendor}
                          </td>
                          <td className="py-3 px-3 tabular-mono text-[11.5px] text-ink-secondary whitespace-nowrap">
                            {row.cadence}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <StatusBadge
                              variant={isCanceled ? "neutral" : row.urgency}
                              label={isCanceled ? "Queued" : row.nextDate}
                            />
                          </td>
                          <td className="py-3 px-3 tabular-mono text-right text-ink-primary whitespace-nowrap">
                            {formatCurrency(row.annual)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                setCanceledIds((prev) => ({
                                  ...prev,
                                  [row.id]: !prev[row.id],
                                }))
                              }
                              className="text-[12px] font-medium text-brand hover:underline"
                            >
                              {isCanceled ? "Restore" : "Cancel"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Band 2: Receipt & Warranty Evidence Vault */}
          <div className="py-10 sm:py-12 grid grid-cols-1 lg:grid-cols-[0.78fr_1.22fr] gap-8 lg:gap-10 items-start">
            <div className="min-w-0">
              <p className="tabular-mono text-[11px] text-ink-muted uppercase tracking-[0.06em]">
                02 / PROOF OF PURCHASE
              </p>
              <h3 className="text-[21px] font-semibold text-ink-primary tracking-[-0.02em] mt-2">
                Receipt &amp; Warranty Evidence Vault
              </h3>
              <p className="text-[14.5px] text-ink-secondary leading-[1.6] mt-3">
                Store serial numbers, merchant order IDs, purchase receipts, retail return
                windows, and manufacturer coverage dates in one structured record ready for
                1-click PDF claim compilation.
              </p>
              <div className="mt-5">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setClaimOpen(true)}
                >
                  <FileText className="w-3.5 h-3.5 text-brand" />
                  Preview sample Claim Packet PDF
                </Button>
              </div>
            </div>

            <div className="bg-surface border border-hairline rounded-panel shadow-hairline overflow-hidden min-w-0">
              {/* Mobile stacked card layout */}
              <div className="sm:hidden divide-y divide-hairline">
                {warrantyRows.map((row) => (
                  <div key={row.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-medium text-ink-primary truncate">
                          {row.item}
                        </p>
                        <p className="tabular-mono text-[11px] text-ink-secondary mt-0.5">
                          S/N {row.serial}
                        </p>
                      </div>
                      <StatusBadge variant={row.urgency} label={row.expiry} />
                    </div>
                    <div className="flex items-center justify-between text-[11.5px] tabular-mono text-ink-muted pt-1">
                      <span>Bought {row.purchased}</span>
                      <span>Return: {row.returnWindow}</span>
                    </div>
                  </div>
                ))}
              </div>
              {/* Desktop/tablet ledger table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[520px]">
                  <thead>
                    <tr className="bg-canvas border-b border-hairline text-[10.5px] uppercase tracking-[0.06em] font-medium text-ink-muted">
                      <th className="py-2.5 px-4">Asset</th>
                      <th className="py-2.5 px-3">Serial Number</th>
                      <th className="py-2.5 px-3">Purchased</th>
                      <th className="py-2.5 px-3">Return</th>
                      <th className="py-2.5 px-4 text-right">Warranty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline text-[13px]">
                    {warrantyRows.map((row) => (
                      <tr key={row.id} className="hover:bg-canvas/60">
                        <td className="py-3 px-4 font-medium text-ink-primary whitespace-nowrap">
                          {row.item}
                        </td>
                        <td className="py-3 px-3 tabular-mono text-[11.5px] text-ink-secondary whitespace-nowrap">
                          {row.serial}
                        </td>
                        <td className="py-3 px-3 tabular-mono text-[11.5px] text-ink-secondary whitespace-nowrap">
                          {row.purchased}
                        </td>
                        <td className="py-3 px-3 tabular-mono text-[11.5px] text-ink-muted whitespace-nowrap">
                          {row.returnWindow}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <StatusBadge variant={row.urgency} label={row.expiry} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Band 3: Household & Document Governance */}
          <div className="pt-10 sm:pt-12 grid grid-cols-1 lg:grid-cols-[0.78fr_1.22fr] gap-8 lg:gap-10 items-start">
            <div className="min-w-0">
              <p className="tabular-mono text-[11px] text-ink-muted uppercase tracking-[0.06em]">
                03 / SHARED GOVERNANCE
              </p>
              <h3 className="text-[21px] font-semibold text-ink-primary tracking-[-0.02em] mt-2">
                Household &amp; Document Governance
              </h3>
              <p className="text-[14.5px] text-ink-secondary leading-[1.6] mt-3">
                Monitor passport 6-month travel buffers, lease notice periods, insurance
                policy renewals, and licenses with scoped role-based vault access for
                spouses, family members, or CPAs.
              </p>
              <ul className="mt-4 space-y-2 text-[13px] text-ink-secondary">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-brand shrink-0" />
                  Custom renewal lead times (30d to 180d)
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-brand shrink-0" />
                  Granular Owner, Co-Admin, Member &amp; Auditor roles
                </li>
              </ul>
            </div>

            <div className="bg-surface border border-hairline rounded-panel shadow-hairline overflow-hidden min-w-0">
              {/* Mobile stacked card layout */}
              <div className="sm:hidden divide-y divide-hairline">
                {docRows.map((row) => (
                  <div key={row.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-medium text-ink-primary truncate">
                          {row.doc}
                        </p>
                        <p className="tabular-mono text-[11px] text-ink-secondary mt-0.5">
                          {row.ref} · {row.leadTime}
                        </p>
                      </div>
                      <StatusBadge variant={row.urgency} label={row.window} />
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11.5px] text-ink-muted">Shared Access</span>
                      <StatusBadge variant="neutral" label={row.role} hideDot />
                    </div>
                  </div>
                ))}
              </div>
              {/* Desktop/tablet ledger table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[480px]">
                  <thead>
                    <tr className="bg-canvas border-b border-hairline text-[10.5px] uppercase tracking-[0.06em] font-medium text-ink-muted">
                      <th className="py-2.5 px-4">Document</th>
                      <th className="py-2.5 px-3">Masked Ref</th>
                      <th className="py-2.5 px-3">Lead Time</th>
                      <th className="py-2.5 px-3">Expiry</th>
                      <th className="py-2.5 px-4 text-right">Access Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline text-[13px]">
                    {docRows.map((row) => (
                      <tr key={row.id} className="hover:bg-canvas/60">
                        <td className="py-3 px-4 font-medium text-ink-primary whitespace-nowrap">
                          {row.doc}
                        </td>
                        <td className="py-3 px-3 tabular-mono text-[11.5px] text-ink-secondary whitespace-nowrap">
                          {row.ref}
                        </td>
                        <td className="py-3 px-3 tabular-mono text-[11.5px] text-ink-muted whitespace-nowrap">
                          {row.leadTime}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <StatusBadge variant={row.urgency} label={row.window} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <StatusBadge variant="neutral" label={row.role} hideDot />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ClaimPacketModal
        warranty={claimOpen ? SAMPLE_CLAIM_WARRANTY : null}
        onClose={() => setClaimOpen(false)}
      />
    </section>
  );
}
