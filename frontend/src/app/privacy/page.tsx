import type { Metadata } from "next";
import { LegalPageShell } from "@/components/marketing/LegalPageShell";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Clearline handles obligation records, encrypted receipt blobs, session cookies, and user-initiated account deletion.",
  alternates: { canonical: "/privacy" },
};

const SECTIONS = [
  {
    heading: "1. Data We Collect",
    body: [
      "Clearline stores only the obligation metadata, warranty serial numbers, receipt attachments, document expiry dates, and household workspace roles that you explicitly enter.",
      "We do not connect to bank accounts via Plaid or open-banking aggregators, do not scan email inboxes, and do not sell, broker, or share user data with advertising networks.",
    ],
  },
  {
    heading: "2. Session Security & Cookies",
    body: [
      "Authenticated sessions use short-lived JWT access tokens kept in memory paired with a rotating refresh cookie marked HttpOnly, Secure, and SameSite.",
      "Basic security telemetry (IP address and user agent truncated to 255 characters) is recorded alongside refresh tokens solely to support rate limiting and token-reuse detection.",
    ],
  },
  {
    heading: "3. Receipt & Attachment Storage",
    body: [
      "Uploaded receipts (PNG, JPEG, and PDF only) are validated by strict magic-byte signatures and Pillow integrity decoding prior to storage.",
      "Receipts are persisted durably per warranty record using PostgreSQL blob storage or configured S3-compatible object storage—never on ephemeral container disk.",
    ],
  },
  {
    heading: "4. Retention & Deletion Rights",
    body: [
      "You may download a complete JSON, CSV, and receipt ZIP archive at any time from Billing & Export regardless of plan tier.",
      "Account deletion immediately cascades across your user record, household vault, subscriptions, warranties, receipt blobs, documents, alert logs, and refresh tokens.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalPageShell
      eyebrow="LEGAL & GOVERNANCE"
      title="Privacy Policy"
      updated="2026-12-29"
      subtitle="Clearline is built for minimal data collection, zero bank-credential linking, and unrestricted user portability."
    >
      {SECTIONS.map((section) => (
        <section key={section.heading} className="p-6 sm:p-8 space-y-3">
          <h2 className="text-[17px] font-semibold text-ink-primary tracking-[-0.015em]">
            {section.heading}
          </h2>
          {section.body.map((paragraph, idx) => (
            <p key={idx} className="text-[14.5px] text-ink-secondary leading-[1.65]">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
    </LegalPageShell>
  );
}
