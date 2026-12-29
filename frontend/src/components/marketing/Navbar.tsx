"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { ClearlineLogo } from "@/components/brand/ClearlineLogo";
import { buttonClasses } from "@/components/ui/Button";

const NAV_LINKS = [
  { href: "#product", label: "Product" },
  { href: "#security", label: "Security" },
  { href: "#pricing", label: "Pricing" },
  { href: "#changelog", label: "Changelog" },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 h-16 bg-surface border-b border-hairline">
      <div className="max-w-[1200px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
        <div className="flex items-center gap-8 min-w-0">
          <Link href="/" className="shrink-0" aria-label="Clearline home">
            <ClearlineLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-[13.5px] font-medium text-ink-secondary hover:text-ink-primary transition-colors whitespace-nowrap"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-3 shrink-0">
          <Link
            href="/sign-in"
            className="text-[13.5px] font-medium text-ink-secondary hover:text-ink-primary px-3 py-1.5 transition-colors whitespace-nowrap"
          >
            Sign in
          </Link>
          <Link href="/app" className={buttonClasses({ variant: "primary", size: "sm" })}>
            Open Vault
          </Link>
        </div>

        <button
          type="button"
          className="md:hidden p-2 rounded-control border border-hairline text-ink-primary hover:bg-subtle transition-colors"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-surface border-b border-hairline px-4 py-4 space-y-3 shadow-hairline">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2 text-[14px] font-medium text-ink-secondary hover:text-ink-primary hover:bg-subtle rounded-control"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="pt-3 border-t border-hairline flex flex-col gap-2">
            <Link
              href="/sign-in"
              onClick={() => setMobileOpen(false)}
              className={buttonClasses({ variant: "secondary", size: "md", className: "w-full" })}
            >
              Sign in
            </Link>
            <Link
              href="/app"
              onClick={() => setMobileOpen(false)}
              className={buttonClasses({ variant: "primary", size: "md", className: "w-full" })}
            >
              Open Vault
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
