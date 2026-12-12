/**
 * Formats a numeric price as USD currency (e.g. `45` -> `"$45.00"`).
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Formats an ISO timestamp into a readable local date & time string.
 */
export function formatEventDateTime(isoDateTime: string): string {
  const date = new Date(isoDateTime);
  if (Number.isNaN(date.getTime())) {
    return isoDateTime;
  }

  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

/**
 * Returns `true` when the event's scheduled start time has already passed.
 */
export function isEventPast(isoDateTime: string): boolean {
  const timestamp = Date.parse(isoDateTime);
  if (Number.isNaN(timestamp)) {
    return false;
  }
  return timestamp <= Date.now();
}
