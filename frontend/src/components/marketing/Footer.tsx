"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ClearlineLogo } from "@/components/brand/ClearlineLogo";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";

type LegalKey = "privacy" | "terms" | "security" | "export" | "status";

const LEGAL_DOCS: Record<LegalKey, { title: string; updated: string; body: string[] }> = {
  privacy: {
    title: "Privacy Policy",
    updated: "2026-12-01",
    body: [
      "Clearline stores only the obligation records, receipt artifacts, and household preferences you explicitly submit. We do not connect to bank accounts, scrape email inboxes, or sell behavioral telemetry.",
      "Receipt files and structured ledger metadata are segregated per vault and protected using AES-256-GCM authenticated encryption at rest and TLS 1.3 in transit.",
      "You may permanently delete your account and associated encrypted archive directly from Billing & Export at any time.",
    ],
  },
  terms: {
    title: "Terms of Service",
    updated: "2026-12-01",
    body: [
      "Clearline provides informational tracking, deadline reminders, and structured claim packet formatting. Users remain responsible for verifying vendor cancellation confirmations and warranty terms.",
      "Annual and monthly subscriptions renew transparently unless canceled before the billing date. Free Starter remains free indefinitely for up to 5 tracked records.",
    ],
  },
  security: {
    title: "Security Disclosure",
    updated: "2026-12-01",
    body: [
      "Authentication uses Argon2id memory-hard password hashing paired with optional WebAuthn passkeys and TOTP MFA.",
      "If you discover a vulnerability in Clearline, please report it responsibly to security@clearline.example with reproduction steps. We acknowledge reports within 24 business hours.",
    ],
  },
  export: {
    title: "Data Export Guarantee",
    updated: "2026-12-01",
    body: [
      "Clearline guarantees unrestricted, zero-fee access to your complete ledger. At any point—including on expired or canceled plans—you can download structured JSON, spreadsheet-ready CSV tables, and a ZIP manifest of uploaded receipts.",
      "No proprietary export format is ever imposed.",
    ],
  },
  status: {
    title: "System Status",
    updated: "2026-12-29",
    body: [
      "All Clearline interface subsystems are operational in this Phase 1 frontend environment.",
      "Reminder dispatch queues, encrypted vault storage APIs, and webhook verification endpoints are scheduled for Phase 2 backend integration.",
    ],
  },
};

export function Footer() {
  const [activeDoc, setActiveDoc] = useState<LegalKey | null>(null);

  return (
    <footer className="bg-canvas text-ink-secondary">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-hairline">
          <div className="space-y-3">
            <ClearlineLogo size="sm" />
            <p className="text-[13px] text-ink-muted leading-relaxed max-w-[260px]">
              Institutional-grade obligation tracking for personal and household
              subscriptions, warranties, and critical document renewals.
            </p>
            <StatusBadge variant="safe" label="SYSTEMS OPERATIONAL" />
          </div>

          <div>
            <h4 className="tabular-mono text-[11px] uppercase tracking-[0.06em] font-medium text-ink-primary mb-3">
              Product
            </h4>
            <ul className="space-y-2 text-[13px]">
              <li>
                <a href="#product" className="hover:text-ink-primary transition-colors">
                  Core Architecture
                </a>
              </li>
              <li>
                <a href="#calculator" className="hover:text-ink-primary transition-colors">
                  Leakage Calculator
                </a>
              </li>
              <li>
                <a href="#pricing" className="hover:text-ink-primary transition-colors">
                  Pricing &amp; Matrix
                </a>
              </li>
              <li>
                <a href="#changelog" className="hover:text-ink-primary transition-colors">
                  Changelog
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="tabular-mono text-[11px] uppercase tracking-[0.06em] font-medium text-ink-primary mb-3">
              Workspace
            </h4>
            <ul className="space-y-2 text-[13px]">
              <li>
                <Link href="/app" className="hover:text-ink-primary transition-colors">
                  Open Vault
                </Link>
              </li>
              <li>
                <Link href="/app/subscriptions" className="hover:text-ink-primary transition-colors">
                  Subscriptions Ledger
                </Link>
              </li>
              <li>
                <Link href="/app/warranties" className="hover:text-ink-primary transition-colors">
                  Warranties &amp; Receipts
                </Link>
              </li>
              <li>
                <Link href="/sign-in" className="hover:text-ink-primary transition-colors">
                  Sign in
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="tabular-mono text-[11px] uppercase tracking-[0.06em] font-medium text-ink-primary mb-3">
              Legal &amp; Trust
            </h4>
            <ul className="space-y-2 text-[13px]">
              {(
                [
                  { key: "privacy", label: "Privacy Policy" },
                  { key: "terms", label: "Terms of Service" },
                  { key: "security", label: "Security Disclosure" },
                  { key: "export", label: "Data Export Guarantee" },
                  { key: "status", label: "Status" },
                ] as Array<{ key: LegalKey; label: string }>
              ).map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => setActiveDoc(item.key)}
                    className="hover:text-ink-primary transition-colors text-left"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12px] text-ink-muted">
          <p className="tabular-mono">© 2026 Clearline Software Inc. All rights reserved.</p>
          <p className="tabular-mono">AES-256-GCM · Argon2id · Zero bank links</p>
        </div>
      </div>

      <Modal
        open={activeDoc !== null}
        onClose={() => setActiveDoc(null)}
        title={activeDoc ? LEGAL_DOCS[activeDoc].title : ""}
        subtitle={
          activeDoc ? `Last updated ${LEGAL_DOCS[activeDoc].updated}` : undefined
        }
        maxWidthClass="max-w-[540px]"
      >
        <div className="p-6 space-y-4 text-[13.5px] text-ink-secondary leading-[1.65]">
          {activeDoc &&
            LEGAL_DOCS[activeDoc].body.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
        </div>
      </Modal>
    </footer>
  );
}
