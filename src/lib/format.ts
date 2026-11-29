const MONTH_YEAR = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
const FULL_DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "2025-01-15" -> "Jan 2025" (UTC, so no timezone shift). */
export function formatMonthYear(isoDate: string): string {
  return MONTH_YEAR.format(new Date(`${isoDate}T00:00:00Z`));
}

/** "Jan 2025 – Oct 2026", or "Jan 2025 – present" when there's no end date. */
export function formatDateRange(start: string, end: string | null): string {
  return `${formatMonthYear(start)} – ${end ? formatMonthYear(end) : "present"}`;
}

/** ISO timestamp -> "28 November 2026". */
export function formatDate(isoTimestamp: string): string {
  return FULL_DATE.format(new Date(isoTimestamp));
}
