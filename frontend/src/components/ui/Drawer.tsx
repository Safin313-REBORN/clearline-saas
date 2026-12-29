"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
  widthClass?: string;
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  footer,
  children,
  widthClass = "max-w-[520px]",
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end no-print"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0 bg-[#0F172A]/25"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={cn(
          "relative z-10 flex flex-col w-full h-full bg-surface border-l border-border-strong shadow-overlay",
          widthClass
        )}
      >
        <div className="px-6 py-4 border-b border-hairline flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold text-ink-primary tracking-[-0.02em] leading-6">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[12.5px] text-ink-secondary mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="p-1.5 rounded-control text-ink-muted hover:text-ink-primary hover:bg-subtle transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="px-6 py-4 border-t border-hairline bg-canvas shrink-0 flex items-center justify-between gap-3">
            {footer}
          </div>
        )}
      </aside>
    </div>
  );
}
