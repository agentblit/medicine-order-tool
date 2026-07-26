export const MEDICINE_ANONYMOUS_USER_ID = "anonymous";

/** Convert major currency units (e.g. 12.5) to minor units (cents). */
export function amountToCents(amount: number): number {
  return Math.round(amount * 100);
}

/** Convert minor currency units (cents) to major units. */
export function centsToAmount(cents: number): number {
  return Math.round(cents) / 100;
}

/** Format cents for display, e.g. 1250 -> "12.50". */
export function formatAmount(cents: number): string {
  return centsToAmount(cents).toFixed(2);
}
