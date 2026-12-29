import React from "react";
import Link from "next/link";
import { ClearlineLogo } from "@/components/brand/ClearlineLogo";
import { StatusBadge } from "@/components/ui/StatusBadge";

export function Footer() {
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
                <Link href="/#product" className="hover:text-ink-primary transition-colors">
                  Core Architecture
                </Link>
              </li>
              <li>
                <Link href="/#calculator" className="hover:text-ink-primary transition-colors">
                  Leakage Calculator
                </Link>
              </li>
              <li>
                <Link href="/#pricing" className="hover:text-ink-primary transition-colors">
                  Pricing &amp; Matrix
                </Link>
              </li>
              <li>
                <Link href="/#changelog" className="hover:text-ink-primary transition-colors">
                  Changelog
                </Link>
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
                <Link href="/login" className="hover:text-ink-primary transition-colors">
                  Sign in
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-ink-primary transition-colors">
                  Create account
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="tabular-mono text-[11px] uppercase tracking-[0.06em] font-medium text-ink-primary mb-3">
              Legal &amp; Trust
            </h4>
            <ul className="space-y-2 text-[13px]">
              <li>
                <Link href="/privacy" className="hover:text-ink-primary transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-ink-primary transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/security" className="hover:text-ink-primary transition-colors">
                  Security Disclosure
                </Link>
              </li>
              <li>
                <Link
                  href="/security#data-export"
                  className="hover:text-ink-primary transition-colors"
                >
                  Data Export Guarantee
                </Link>
              </li>
              <li>
                <Link
                  href="/security#status"
                  className="hover:text-ink-primary transition-colors"
                >
                  Status
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12px] text-ink-muted">
          <p className="tabular-mono">© 2026 Clearline Software Inc. All rights reserved.</p>
          <p className="tabular-mono">Argon2id · Durable Receipts · Zero bank links</p>
        </div>
      </div>
    </footer>
  );
}
