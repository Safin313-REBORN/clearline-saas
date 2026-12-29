export type UrgencyTier = "urgent" | "upcoming" | "safe";

const MS_PER_DAY = 86_400_000;

/**
 * Returns today's ISO date (YYYY-MM-DD) in UTC so SSR and client agree on day math.
 * Anchored deterministically when evaluated for a calendar day.
 */
export function getTodayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

function parseUTC(isoDate: string): number {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  return Date.UTC(y || 2026, (m || 1) - 1, d || 1);
}

export function addDaysISO(offsetDays: number, baseISO?: string): string {
  const base = parseUTC(baseISO ?? getTodayUTC());
  const next = new Date(base + offsetDays * MS_PER_DAY);
  return next.toISOString().slice(0, 10);
}

export function daysUntil(isoDate: string, fromISO?: string): number {
  const target = parseUTC(isoDate);
  const start = parseUTC(fromISO ?? getTodayUTC());
  return Math.round((target - start) / MS_PER_DAY);
}

export function getUrgencyTier(daysRemaining: number): UrgencyTier {
  if (daysRemaining <= 7) return "urgent";
  if (daysRemaining <= 30) return "upcoming";
  return "safe";
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const monthLabel = months[(m || 1) - 1] ?? "Jan";
  return `${monthLabel} ${String(d || 1).padStart(2, "0")}, ${y || 2026}`;
}

export function formatMonthShort(offsetMonths: number, baseISO?: string): string {
  const [y, m] = (baseISO ?? getTodayUTC()).slice(0, 10).split("-").map(Number);
  const d = new Date(Date.UTC(y || 2026, (m || 1) - 1 + offsetMonths, 1));
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  return `${months[d.getUTCMonth()]} '${String(d.getUTCFullYear()).slice(-2)}`;
}

export function formatCurrency(amount: number, decimals = 2): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

export function formatDaysLabel(daysRemaining: number): string {
  if (daysRemaining < 0) return `${Math.abs(daysRemaining)}d overdue`;
  if (daysRemaining === 0) return "Due today";
  if (daysRemaining === 1) return "1d left";
  return `${daysRemaining}d left`;
}
