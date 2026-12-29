"use client";

import React from "react";
import { Check, Info, AlertTriangle, X } from "lucide-react";
import { cn } from "@/lib/cn";
import type { ToastMessage } from "@/types/vault";

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-[360px] w-[calc(100vw-2rem)] pointer-events-none no-print"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            "pointer-events-auto bg-surface border rounded-panel shadow-overlay px-4 py-3 flex items-start gap-3",
            toast.variant === "success"
              ? "border-status-safeBorder"
              : toast.variant === "danger"
                ? "border-status-urgentBorder"
                : "border-border-strong"
          )}
        >
          <span
            className={cn(
              "w-5 h-5 rounded-[4px] flex items-center justify-center shrink-0 mt-0.5",
              toast.variant === "success"
                ? "bg-status-safeBg text-status-safeText border border-status-safeBorder"
                : toast.variant === "danger"
                  ? "bg-status-urgentBg text-status-urgentText border border-status-urgentBorder"
                  : "bg-subtle text-ink-secondary border border-hairline"
            )}
          >
            {toast.variant === "success" ? (
              <Check className="w-3 h-3" />
            ) : toast.variant === "danger" ? (
              <AlertTriangle className="w-3 h-3" />
            ) : (
              <Info className="w-3 h-3" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-ink-primary">{toast.title}</p>
            {toast.detail && (
              <p className="text-[12px] text-ink-secondary mt-0.5">{toast.detail}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="text-ink-muted hover:text-ink-primary p-0.5 rounded-[4px]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
