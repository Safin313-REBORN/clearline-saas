import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ClearlineLogo } from "@/components/brand/ClearlineLogo";
import { buttonClasses } from "@/components/ui/Button";
import { Footer } from "@/components/marketing/Footer";

interface LegalPageShellProps {
  eyebrow: string;
  title: string;
  updated: string;
  subtitle: string;
  children: React.ReactNode;
}

export function LegalPageShell({
  eyebrow,
  title,
  updated,
  subtitle,
  children,
}: LegalPageShellProps) {
  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <header className="sticky top-0 z-30 h-16 bg-surface/95 border-b border-hairline">
        <div className="max-w-[1200px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <Link href="/" aria-label="Clearline home">
            <ClearlineLogo />
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink-primary transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to home
            </Link>
            <Link
              href="/login"
              className="text-[13px] font-medium text-ink-secondary hover:text-ink-primary transition-colors"
            >
              Sign in
            </Link>
            <Link href="/app" className={buttonClasses({ variant: "primary", size: "sm" })}>
              Open Vault
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="max-w-[820px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="pb-8 border-b border-hairline">
            <p className="tabular-mono text-[11px] uppercase tracking-[0.08em] font-medium text-brand mb-2.5">
              {eyebrow}
            </p>
            <h1 className="text-[30px] sm:text-[36px] font-semibold text-ink-primary leading-[1.15] tracking-[-0.025em]">
              {title}
            </h1>
            <p className="mt-3 text-[15px] text-ink-secondary leading-[1.6]">{subtitle}</p>
            <p className="mt-3 tabular-mono text-[11.5px] text-ink-muted">
              Last updated: {updated}
            </p>
          </div>

          <div className="mt-8 bg-surface border border-hairline rounded-panel shadow-hairline divide-y divide-hairline">
            {children}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
