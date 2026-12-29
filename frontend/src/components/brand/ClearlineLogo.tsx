import React from "react";
import { cn } from "@/lib/cn";

interface ClearlineLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  badge?: string;
  markOnly?: boolean;
}

/**
 * Geometric SVG monogram representing an architectural ledger cutoff line.
 * Strict single-accent palette (#0F4C5C) on crisp slate frame.
 */
export function ClearlineLogo({
  className,
  size = "md",
  badge,
  markOnly = false,
}: ClearlineLogoProps) {
  const iconDim = size === "sm" ? 20 : size === "lg" ? 28 : 24;
  const wordSize =
    size === "sm" ? "text-[15px]" : size === "lg" ? "text-[20px]" : "text-[17px]";

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1.5"
          y="1.5"
          width="21"
          height="21"
          rx="4"
          fill="#FFFFFF"
          stroke="#0F172A"
          strokeWidth="1.5"
        />
        {/* Upper ledger bar */}
        <rect x="5" y="6" width="9" height="2" rx="0.5" fill="#94A3B8" />
        {/* Primary datum cutoff line */}
        <rect x="5" y="11" width="14" height="2.25" rx="0.5" fill="#0F4C5C" />
        {/* Lower notch / verified block */}
        <rect x="5" y="16" width="6" height="2" rx="0.5" fill="#0F172A" />
        <rect x="13" y="16" width="6" height="2" rx="0.5" fill="#CBD5E1" />
      </svg>
      {!markOnly && (
        <span className="inline-flex items-baseline gap-2">
          <span
            className={cn(
              "font-semibold tracking-[-0.03em] text-ink-primary leading-none",
              wordSize
            )}
          >
            Clearline
          </span>
          {badge && (
            <span className="tabular-mono text-[10px] font-medium uppercase tracking-[0.08em] text-brand border border-brand-border bg-brand-tint px-1.5 py-0.5 rounded-[4px] leading-none">
              {badge}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
