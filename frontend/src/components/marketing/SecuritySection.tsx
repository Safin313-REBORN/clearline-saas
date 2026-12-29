import React from "react";
import { Lock, KeyRound, ShieldOff, Download } from "lucide-react";

const SPECS = [
  {
    icon: Lock,
    code: "SPEC-01",
    title: "AES-256-GCM Storage",
    detail:
      "Uploaded receipts, warranty invoices, and document metadata are encrypted at rest with authenticated AES-256-GCM ciphers and unique per-record nonces.",
  },
  {
    icon: KeyRound,
    code: "SPEC-02",
    title: "Argon2id Authentication",
    detail:
      "Passwords are stretched with memory-hard Argon2id hashing parameters resistant to GPU brute-force attacks. Hardware security keys and TOTP are supported.",
  },
  {
    icon: ShieldOff,
    code: "SPEC-03",
    title: "Zero Bank Credentials",
    detail:
      "Clearline never asks for banking logins, Plaid OAuth tokens, or open-banking scraping access. Your financial accounts stay completely decoupled from your ledger.",
  },
  {
    icon: Download,
    code: "SPEC-04",
    title: "Instant Full-Data Export",
    detail:
      "Export your entire structured ledger and attached evidence archive as portable JSON, CSV, or ZIP at any time with zero lock-in or exit fees.",
  },
];

export function SecuritySection() {
  return (
    <section id="security" className="bg-surface border-b border-hairline scroll-mt-16">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="tabular-mono text-[11px] uppercase tracking-[0.08em] font-medium text-brand mb-2.5">
              SECURITY &amp; ENCRYPTION SPECIFICATION
            </p>
            <h2 className="text-[26px] sm:text-[32px] font-semibold text-ink-primary leading-[1.15]">
              Engineered for high-trust personal record keeping.
            </h2>
          </div>
          <p className="text-[13px] text-ink-muted tabular-mono shrink-0">
            Architecture baseline · v1.4
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border border-hairline rounded-panel shadow-hairline overflow-hidden divide-y md:divide-y-0 md:grid-flow-row bg-surface">
          {SPECS.map((spec, idx) => {
            const Icon = spec.icon;
            return (
              <div
                key={spec.code}
                className={`p-6 flex flex-col gap-3 border-hairline ${
                  idx % 2 === 1 ? "md:border-l" : ""
                } ${idx >= 2 ? "md:border-t lg:border-t-0" : ""} ${
                  idx > 0 ? "lg:border-l" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-8 h-8 rounded-control bg-canvas border border-hairline flex items-center justify-center text-brand">
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="tabular-mono text-[10.5px] text-ink-muted tracking-[0.05em]">
                    {spec.code}
                  </span>
                </div>
                <h3 className="text-[15px] font-semibold text-ink-primary tracking-[-0.015em] mt-1">
                  {spec.title}
                </h3>
                <p className="text-[13px] text-ink-secondary leading-[1.6]">
                  {spec.detail}
                </p>
              </div>
            );
          })}
        </div>

        {/* Portable Export Format Strip */}
        <div className="mt-6 border border-hairline rounded-panel bg-canvas overflow-hidden">
          <div className="px-4 py-2.5 border-b border-hairline flex flex-wrap items-center justify-between gap-2">
            <span className="tabular-mono text-[11px] font-medium text-ink-secondary">
              clearline-vault-export.json
            </span>
            <span className="tabular-mono text-[11px] text-ink-muted">
              Deterministic open schema · JSON / CSV / ZIP manifest
            </span>
          </div>
          <pre className="p-4 text-[12px] leading-[1.6] tabular-mono text-ink-secondary overflow-x-auto">
{`{
  "schema": "clearline.vault.v1",
  "encryption": { "at_rest": "AES-256-GCM", "auth_kdf": "Argon2id", "bank_links": "none" },
  "exports": ["subscriptions.csv", "warranties.csv", "documents.csv", "receipts/*.pdf"],
  "portability": "unrestricted_instant_download"
}`}
          </pre>
        </div>
      </div>
    </section>
  );
}
