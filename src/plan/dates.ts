/** Calendar days as ISO strings ("2027-01-04"); arithmetic in UTC, so daylight saving never shifts a day. */
const DAY = 86400000;
const toMs = (iso: string) => Date.parse(iso + 'T00:00:00Z');

export const isIsoDate = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toMs(s)) && new Date(toMs(s)).toISOString().slice(0, 10) === s;
export const addDays = (iso: string, n: number) => new Date(toMs(iso) + n * DAY).toISOString().slice(0, 10);
/** b - a in days. */
export const daysBetween = (a: string, b: string) => Math.round((toMs(b) - toMs(a)) / DAY);
/** 0 = Monday … 6 = Sunday. */
export const weekday = (iso: string) => (new Date(toMs(iso)).getUTCDay() + 6) % 7;
export const mondayOf = (iso: string) => addDays(iso, -weekday(iso));

/** Today in the device's time zone. */
export function today(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
