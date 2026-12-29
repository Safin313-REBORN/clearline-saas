import React from "react";
import { cn } from "@/lib/cn";

export function FieldLabel({
  htmlFor,
  children,
  hint,
  className,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-2 mb-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className="text-[12.5px] font-medium text-ink-primary"
      >
        {children}
      </label>
      {hint && (
        <span className="text-[11px] text-ink-muted tabular-mono">{hint}</span>
      )}
    </div>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 text-[12px] text-status-urgentText font-medium">
      {message}
    </p>
  );
}

const CONTROL_BASE =
  "w-full h-9 px-3 text-[13.5px] bg-surface text-ink-primary border border-hairline rounded-control shadow-hairline placeholder:text-ink-muted transition-colors hover:border-border-strong focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand disabled:bg-subtle disabled:text-ink-muted";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { error?: boolean }
>(({ className, error, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      CONTROL_BASE,
      error && "border-status-urgentText focus:border-status-urgentText focus:ring-status-urgentText",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean }
>(({ className, error, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      CONTROL_BASE,
      "pr-8 cursor-pointer",
      error && "border-status-urgentText focus:border-status-urgentText focus:ring-status-urgentText",
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(CONTROL_BASE, "h-auto min-h-[76px] py-2 leading-relaxed", className)}
    {...props}
  />
));
Textarea.displayName = "Textarea";
