import React from "react";

const ENTRIES = [
  {
    version: "v1.4.0",
    date: "2026-12-14",
    title: "Structured Warranty Claim Packet PDF & Receipt Dropzone",
    notes:
      "Compile manufacturer claim evidence—including serial numbers, merchant order references, and attached receipt files—into a print-ready PDF summary in one click.",
  },
  {
    version: "v1.3.2",
    date: "2026-11-02",
    title: "Multi-Stage Trial Kill Switch Escalations",
    notes:
      "Added independent 30d, 14d, 7d, and 1d alert ladders for free-trial cutoffs, plus deterministic Calendar ICS subscription feeds.",
  },
  {
    version: "v1.2.0",
    date: "2026-09-18",
    title: "Household Role Governance & Read-Only Auditor Scope",
    notes:
      "Introduced four RBAC access roles (Owner, Co-Admin, Member, Auditor) with instant JSON/CSV archive downloads.",
  },
];

export function ChangelogSection() {
  return (
    <section id="changelog" className="bg-surface border-b border-hairline scroll-mt-16">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-[0.42fr_0.58fr] gap-8 lg:gap-12">
          <div>
            <p className="tabular-mono text-[11px] uppercase tracking-[0.08em] font-medium text-brand mb-2.5">
              RELEASE LEDGER
            </p>
            <h2 className="text-[24px] sm:text-[28px] font-semibold text-ink-primary leading-[1.2]">
              Changelog
            </h2>
            <p className="mt-2.5 text-[14px] text-ink-secondary leading-relaxed">
              Recent structural updates to Clearline’s ledger, claim workflows, and
              portability tooling.
            </p>
          </div>

          <div className="divide-y divide-hairline border-t border-b border-hairline">
            {ENTRIES.map((entry) => (
              <article key={entry.version} className="py-5">
                <div className="flex flex-wrap items-center gap-3 mb-1.5">
                  <span className="tabular-mono text-[11.5px] font-medium text-brand bg-brand-tint border border-brand-border px-2 py-0.5 rounded-[4px]">
                    {entry.version}
                  </span>
                  <span className="tabular-mono text-[12px] text-ink-muted">
                    {entry.date}
                  </span>
                </div>
                <h3 className="text-[15px] font-semibold text-ink-primary">
                  {entry.title}
                </h3>
                <p className="text-[13.5px] text-ink-secondary mt-1 leading-relaxed">
                  {entry.notes}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
