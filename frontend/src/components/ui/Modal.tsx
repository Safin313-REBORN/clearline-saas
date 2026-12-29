"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
  hideHeader?: boolean;
  printPacket?: boolean;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = "max-w-[640px]",
  children,
  hideHeader = false,
  printPacket = false,
}: ModalProps) {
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
      className={cn(
        "fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-6 overflow-y-auto",
        printPacket ? "print-only-packet" : "no-print"
      )}
      role="dialog"
      aria-modal="true"
      aria-label={title ?? "Dialog"}
    >
      <div
        className="fixed inset-0 bg-[#0F172A]/25 no-print"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={cn(
          "relative z-10 w-full my-6 sm:my-10 bg-surface border border-border-strong rounded-panel shadow-overlay overflow-hidden",
          printPacket && "print-only-packet",
          maxWidthClass
        )}
      >
        {!hideHeader && (
          <div className="px-6 py-4 border-b border-hairline flex items-start justify-between gap-4 no-print">
            <div className="min-w-0">
              {title && (
                <h2 className="text-[16px] font-semibold text-ink-primary tracking-[-0.02em]">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-[12.5px] text-ink-secondary mt-0.5">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 rounded-control text-ink-muted hover:text-ink-primary hover:bg-subtle transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
