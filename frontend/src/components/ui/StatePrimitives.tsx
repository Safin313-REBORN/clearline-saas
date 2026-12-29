import React from "react";
import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "bg-subtle border border-hairline rounded-[4px] animate-pulse",
        className
      )}
      aria-hidden="true"
    />
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
  icon,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <div className="bg-surface border border-hairline rounded-panel shadow-hairline px-6 py-12 text-center">
      <div className="w-10 h-10 mx-auto mb-4 rounded-control bg-subtle border border-hairline flex items-center justify-center text-ink-muted">
        {icon ?? <Inbox className="w-5 h-5" />}
      </div>
      <h3 className="text-[15px] font-semibold text-ink-primary tracking-[-0.015em]">
        {title}
      </h3>
      <p className="text-[13.5px] text-ink-secondary max-w-md mx-auto mt-1.5 leading-relaxed">
        {description}
      </p>
      {(actionLabel || secondaryLabel) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {actionLabel && onAction && (
            <Button variant="primary" size="sm" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
          {secondaryLabel && onSecondary && (
            <Button variant="secondary" size="sm" onClick={onSecondary}>
              {secondaryLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export function ErrorBanner({
  title = "Unable to synchronize encrypted ledger",
  message = "The local vault snapshot could not be verified. Check connection status or retry reading your records.",
  onRetry,
  onDismiss,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}) {
  return (
    <div
      role="alert"
      className="bg-status-urgentBg border border-status-urgentBorder rounded-panel p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-3 min-w-0">
        <AlertTriangle className="w-4 h-4 text-status-urgentText shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold text-status-urgentText">{title}</p>
          <p className="text-[12.5px] text-[#7F1D1D] mt-0.5 leading-relaxed">{message}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </Button>
        )}
        {onDismiss && (
          <Button variant="ghost" size="sm" onClick={onDismiss}>
            Dismiss
          </Button>
        )}
      </div>
    </div>
  );
}
