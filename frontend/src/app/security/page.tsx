import type { Metadata } from "next";
import { LegalPageShell } from "@/components/marketing/LegalPageShell";
import { StatusBadge } from "@/components/ui/StatusBadge";

export const metadata: Metadata = {
  title: "Security Disclosure & Data Export Guarantee",
  description:
    "Cryptographic specifications, session hardening, responsible disclosure procedure, data export guarantee, and live system status for Clearline.",
  alternates: { canonical: "/security" },
};

export default function SecurityPage() {
  return (
    <LegalPageShell
      eyebrow="SECURITY & TRUST"
      title="Security Disclosure"
      updated="2026-12-29"
      subtitle="Transparent architectural controls protecting credentials, receipts, shared vaults, and long-term data portability."
    >
      <section className="p-6 sm:p-8 space-y-3">
        <h2 className="text-[17px] font-semibold text-ink-primary tracking-[-0.015em]">
          Cryptographic &amp; Auth Controls
        </h2>
        <div className="overflow-x-auto pt-2">
          <table className="w-full text-left border-collapse text-[13px]">
            <tbody className="divide-y divide-hairline">
              <tr>
                <td className="py-2.5 pr-4 font-medium text-ink-primary">Password Hashing</td>
                <td className="py-2.5 tabular-mono text-ink-secondary">
                  Argon2id (t=3, m=64 MiB, p=4)
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-ink-primary">Access &amp; Refresh Sessions</td>
                <td className="py-2.5 tabular-mono text-ink-secondary">
                  15m JWT + rotating HttpOnly/Secure cookie with reuse revocation
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-ink-primary">CSRF &amp; Origin Defense</td>
                <td className="py-2.5 tabular-mono text-ink-secondary">
                  Strict CORS allowlist + Origin/Referer check on session mutation
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-ink-primary">File Validation</td>
                <td className="py-2.5 tabular-mono text-ink-secondary">
                  Magic-byte check + Pillow integrity/pixel cap (25 MP, 8192 px max)
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-ink-primary">Bank Linking</td>
                <td className="py-2.5 tabular-mono text-ink-secondary">
                  None — zero third-party bank credentials stored
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="p-6 sm:p-8 space-y-3">
        <h2 className="text-[17px] font-semibold text-ink-primary tracking-[-0.015em]">
          Responsible Vulnerability Disclosure
        </h2>
        <p className="text-[14.5px] text-ink-secondary leading-[1.65]">
          If you identify a security vulnerability affecting Clearline, send reproduction
          steps and impact notes to{" "}
          <span className="tabular-mono text-ink-primary">security@clearline.example</span>.
          Please avoid accessing or modifying accounts you do not own. Reports are
          acknowledged within 24 business hours.
        </p>
      </section>

      <section id="data-export" className="p-6 sm:p-8 space-y-3 scroll-mt-20">
        <h2 className="text-[17px] font-semibold text-ink-primary tracking-[-0.015em]">
          Data Export Guarantee
        </h2>
        <p className="text-[14.5px] text-ink-secondary leading-[1.65]">
          Every Clearline account retains unrestricted, zero-fee export rights to its full
          ledger. From Billing &amp; Export, you can download a ZIP archive containing
          structured <span className="tabular-mono">vault.json</span>, spreadsheet-ready{" "}
          <span className="tabular-mono">subscriptions.csv</span>,{" "}
          <span className="tabular-mono">warranties.csv</span>,{" "}
          <span className="tabular-mono">documents.csv</span>, and all stored receipt files.
        </p>
      </section>

      <section id="status" className="p-6 sm:p-8 space-y-4 scroll-mt-20">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[17px] font-semibold text-ink-primary tracking-[-0.015em]">
            System Status
          </h2>
          <StatusBadge variant="safe" label="OPERATIONAL" />
        </div>
        <div className="divide-y divide-hairline border border-hairline rounded-control text-[13px]">
          <div className="px-4 py-2.5 flex items-center justify-between">
            <span className="text-ink-primary font-medium">Web Application (Vercel)</span>
            <span className="tabular-mono text-[#166534]">Operational</span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between">
            <span className="text-ink-primary font-medium">Core Ledger API (Render)</span>
            <span className="tabular-mono text-[#166534]">Operational</span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between">
            <span className="text-ink-primary font-medium">PostgreSQL &amp; Durable Receipts</span>
            <span className="tabular-mono text-[#166534]">Operational</span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between">
            <span className="text-ink-primary font-medium">Daily Renewal Alert Cron</span>
            <span className="tabular-mono text-ink-secondary">08:00 UTC Schedule</span>
          </div>
        </div>
      </section>
    </LegalPageShell>
  );
}
