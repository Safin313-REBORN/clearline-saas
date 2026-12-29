import React from "react";
import { cn } from "@/lib/cn";
import type { UrgencyTier } from "@/lib/date";

type BadgeVariant = UrgencyTier | "neutral" | "brand";

const BADGE_STYLES: Record<BadgeVariant, { wrapper: string; dot: string }> = {
  safe: {
    wrapper: "text-status-safeText bg-status-safeBg border-status-safeBorder",
    dot: "bg-status-safeText",
  },
  upcoming: {
    wrapper: "text-status-upcomingText bg-status-upcomingBg border-status-upcomingBorder",
    dot: "bg-status-upcomingText",
  },
  urgent: {
    wrapper: "text-status-urgentText bg-status-urgentBg border-status-urgentBorder",
    dot: "bg-status-urgentText",
  },
  neutral: {
    wrapper: "text-ink-secondary bg-subtle border-hairline",
    dot: "bg-ink-muted",
  },
  brand: {
    wrapper: "text-brand bg-brand-tint border-brand-border",
    dot: "bg-brand",
  },
};

interface StatusBadgeProps {
  variant: BadgeVariant;
  label: string;
  hideDot?: boolean;
  className?: string;
}

export function StatusBadge({
  variant,
  label,
  hideDot = false,
  className,
}: StatusBadgeProps) {
  const styles = BADGE_STYLES[variant];
  return (
    <span
      className={cn(
        "tabular-mono inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium border rounded-[4px] whitespace-nowrap leading-4",
        styles.wrapper,
        className
      )}
    >
      {!hideDot && (
        <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", styles.dot)} />
      )}
      {label}
    </span>
  );
}
