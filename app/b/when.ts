/** Dates and times in words, and the month calendar, the same on every booking page. */

// One formatter per (zone, options) instead of one per call. A calendar formats every day and
// every time on each render, and building an Intl.DateTimeFormat is not cheap.
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(zone: string, opts: Intl.DateTimeFormatOptions) {
  const key = `${zone} ${JSON.stringify(opts)}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", { timeZone: zone, ...opts });
    formatters.set(key, f);
  }
  return f;
}

/**
 * "Monday 28 December". Put together from its parts because browsers disagree about a comma
 * after the weekday, and the page the server sends has to match what the browser would write.
 */
export function dayText(iso: string, zone: string): string {
  const parts = formatter(zone, { weekday: "long", day: "numeric", month: "long" }).formatToParts(new Date(iso));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("weekday")} ${part("day")} ${part("month")}`;
}

/** "20:00" */
export const timeText = (iso: string, zone: string) =>
  formatter(zone, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

/** "20:00 – 20:15" */
export const rangeText = (start: string, end: string, zone: string) => `${timeText(start, zone)} – ${timeText(end, zone)}`;

/** "Mon 21", for a list of times that runs across several days. */
export const shortDayText = (iso: string, zone: string) => formatter(zone, { weekday: "short", day: "numeric" }).format(new Date(iso));

/** "December 2026", from "2026-12" */
export const monthText = (month: string) =>
  formatter("UTC", { month: "long", year: "numeric" }).format(new Date(`${month}-01T12:00:00Z`));

/** "Jan", from "2027-01-02" */
export const shortMonth = (dayKey: string) => formatter("UTC", { month: "short" }).format(new Date(`${dayKey}T12:00:00Z`));

/** The date a moment falls on where the visitor is, as "2026-12-27". */
export const dayKeyOf = (iso: string, zone: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));

/** Times grouped by the visitor's own date, earliest day first. Every time is kept. */
export function groupByDay<S extends { start: string }>(slots: S[], zone: string): [string, S[]][] {
  const map = new Map<string, S[]>();
  for (const s of slots) {
    const key = dayKeyOf(s.start, zone);
    const list = map.get(key);
    if (list) list.push(s);
    else map.set(key, [s]);
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
}

/*
 * The month calendar. It works on date keys ("2026-12-28") and months ("2026-12"), never on
 * moments in time. The times were already put on the visitor's own dates by groupByDay, so
 * nothing here can shift a day by an hour or by a timezone.
 */

export type Cell = { key: string; day: number; inMonth: boolean };

const DAY = 86_400_000;
const keyOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const monthOf = (key: string) => key.slice(0, 7);

/** Whole weeks, Monday first. The gaps at each end are filled from the months either side. */
export function monthGrid(month: string): Cell[] {
  const [year, m] = month.split("-").map(Number);
  const first = Date.UTC(year, m - 1, 1);
  const last = Date.UTC(year, m, 0);
  const mondayBased = (ms: number) => (new Date(ms).getUTCDay() + 6) % 7;

  const cells: Cell[] = [];
  const end = last + (6 - mondayBased(last)) * DAY;
  for (let ms = first - mondayBased(first) * DAY; ms <= end; ms += DAY) {
    const key = keyOf(ms);
    cells.push({ key, day: new Date(ms).getUTCDate(), inMonth: monthOf(key) === month });
  }
  return cells;
}

/** The months that have at least one time in them, earliest first. */
export function monthsOf(dayKeys: string[]): string[] {
  return [...new Set(dayKeys.map(monthOf))].sort();
}

/** Where an arrow leads, or null when there is nothing that way. Never to an empty month. */
export function stepMonth(months: string[], shown: string, by: 1 | -1): string | null {
  const ahead = months.filter((m) => (by === 1 ? m > shown : m < shown));
  return (by === 1 ? ahead[0] : ahead.at(-1)) ?? null;
}
