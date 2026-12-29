import type { Metadata } from "next";
import { LegalPageShell } from "@/components/marketing/LegalPageShell";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms governing Clearline Free Starter, Personal, and Household plans, billing renewals, and informational tracking boundaries.",
  alternates: { canonical: "/terms" },
};

const SECTIONS = [
  {
    heading: "1. Service Scope",
    body: [
      "Clearline provides a personal and household obligation ledger for tracking recurring subscriptions, free-trial cutoffs, product warranties, receipts, and critical document renewals.",
      "Alert reminders and Claim Packet PDF exports are informational workflow aids. Users remain responsible for verifying vendor cancellation confirmations and filing warranty claims within manufacturer terms.",
    ],
  },
  {
    heading: "2. Plans & Limits",
    body: [
      "Free Starter permits up to 5 active tracked items across subscriptions, warranties, and documents combined, enforced server-side.",
      "Personal and Household tiers expand tracking limits and shared vault governance. Monthly and annual billing cycles renew transparently until canceled through the billing portal.",
    ],
  },
  {
    heading: "3. Acceptable Use & Uploads",
    body: [
      "You retain ownership of every record and receipt uploaded to your vault. You agree not to upload malicious executables, deceptive files, or content exceeding the 10 MB per-receipt limit.",
      "Abusive traffic patterns, credential stuffing, and unauthorized cross-account probing are blocked via sliding-window rate limits and session revocation controls.",
    ],
  },
  {
    heading: "4. Availability & Data Export",
    body: [
      "Clearline does not lock user records into proprietary formats. Even if a paid subscription lapses or is canceled, your ability to export your full archive remains free and unobstructed.",
    ],
  },
];

export default function TermsPage() {
  return (
    <LegalPageShell
      eyebrow="LEGAL & GOVERNANCE"
      title="Terms of Service"
      updated="2026-12-29"
      subtitle="Straightforward terms for operating your Clearline obligation ledger and household vault."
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
