import { isBlank, parseDate, parseNumber, tidy } from "./parse";
import type { ColumnProfile, Dataset } from "./types";

/** Which column plays which part in the analysis. -1 means none. */
export interface Roles {
  date: number;
  value: number;
  group: number;
}

export function guessRoles(profiles: ColumnProfile[]): Roles {
  const pick = (list: ColumnProfile[], hints: RegExp) => (list.find((p) => hints.test(p.name)) ?? list[0])?.index ?? -1;
  const numbers = profiles.filter((p) => p.type === "number");
  const groups = profiles.filter((p) => p.type === "category" && p.distinct > 1);
  return {
    date: pick(profiles.filter((p) => p.type === "date"), /date|day|month/i),
    value: numbers.find((p) => /revenue|sales|amount|total|mrr/i.test(p.name))?.index ?? pick(numbers, /value|price|spend|cost/i),
    group: pick(groups, /category|region|channel|plan|segment|type/i),
  };
}

export interface Fact {
  row: number;
  date: string | null;
  value: number;
  group: string;
}

/** One analysed row: rows without a usable value are left out of every total. */
export function toFacts(ds: Dataset, profiles: ColumnProfile[], roles: Roles): Fact[] {
  const dayFirst = profiles[roles.date]?.dayFirst ?? true;
  return ds.rows.flatMap((r, row) => {
    const value = roles.value >= 0 ? parseNumber(r[roles.value]) : 1;
    if (value === null) return [];
    const date = roles.date >= 0 ? (parseDate(r[roles.date], dayFirst)?.iso ?? null) : null;
    const group = roles.group >= 0 && !isBlank(r[roles.group]) ? tidy(r[roles.group]) : "Unknown";
    return [{ row, date, value, group }];
  });
}

export const sum = (facts: Fact[]) => facts.reduce((total, f) => total + f.value, 0);

const DAY = 86400000;
export const shiftDate = (iso: string, days: number) => new Date(Date.parse(iso) + days * DAY).toISOString().slice(0, 10);

export interface Range {
  from: string;
  to: string;
}

export function dateSpan(facts: Fact[]): Range | null {
  let from = "";
  let to = "";
  for (const { date } of facts) {
    if (!date) continue;
    if (!from || date < from) from = date;
    if (!to || date > to) to = date;
  }
  return from ? { from, to } : null;
}

export const inRange = (facts: Fact[], range: Range | null) =>
  range ? facts.filter((f) => f.date !== null && f.date >= range.from && f.date <= range.to) : facts;

/** The equally long period just before, for like-for-like comparison. */
export function previousRange({ from, to }: Range): Range {
  const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
  return { from: shiftDate(from, -days), to: shiftDate(from, -1) };
}

export type Grain = "day" | "week" | "month";

export function pickGrain(range: Range): Grain {
  const days = (Date.parse(range.to) - Date.parse(range.from)) / DAY;
  return days <= 45 ? "day" : days <= 200 ? "week" : "month";
}

export function bucketOf(iso: string, grain: Grain): string {
  if (grain === "day") return iso;
  if (grain === "month") return iso.slice(0, 7);
  const day = (new Date(iso).getUTCDay() + 6) % 7;
  return shiftDate(iso, -day); // Monday of that week
}

function nextBucket(key: string, grain: Grain): string {
  if (grain === "day") return shiftDate(key, 1);
  if (grain === "week") return shiftDate(key, 7);
  const [y, m] = key.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

export const bucketLabel = (key: string, grain: Grain) =>
  new Date(grain === "month" ? `${key}-01` : key).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    ...(grain === "month" ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" }),
  });

export type SeriesPoint = { key: string; label: string; total: number } & Record<string, string | number>;

/** Totals per time bucket with empty buckets kept, so gaps in the data stay visible. */
export function timeSeries(facts: Fact[], range: Range, grain: Grain, names: string[]): SeriesPoint[] {
  const points = new Map<string, SeriesPoint>();
  const last = bucketOf(range.to, grain);
  for (let key = bucketOf(range.from, grain); key <= last; key = nextBucket(key, grain)) {
    points.set(key, { key, label: bucketLabel(key, grain), total: 0, ...Object.fromEntries(names.map((_, i) => [`s${i}`, 0])) });
  }
  const other = names.indexOf(OTHER);
  for (const f of facts) {
    const point = f.date && points.get(bucketOf(f.date, grain));
    if (!point) continue;
    point.total += f.value;
    const at = names.indexOf(f.group);
    const slot = at >= 0 ? at : other;
    if (slot >= 0) point[`s${slot}`] = Number(point[`s${slot}`]) + f.value;
  }
  return [...points.values()];
}

export const OTHER = "All others";

export function byGroup(facts: Fact[]): { name: string; total: number; count: number }[] {
  const groups = new Map<string, { name: string; total: number; count: number }>();
  for (const f of facts) {
    const g = groups.get(f.group) ?? { name: f.group, total: 0, count: 0 };
    g.total += f.value;
    g.count += 1;
    groups.set(f.group, g);
  }
  return [...groups.values()].sort((a, b) => b.total - a.total);
}

export type Measure = "sum" | "average" | "count";

export interface Pivot {
  columns: string[];
  rows: { name: string; cells: (number | null)[]; total: number }[];
  totals: (number | null)[];
  grand: number;
}

/** Group by month (or quarter), like a spreadsheet pivot table. */
export function pivot(facts: Fact[], by: "month" | "quarter", measure: Measure): Pivot {
  const keyOf = (iso: string) => (by === "month" ? iso.slice(0, 7) : `${iso.slice(0, 4)} Q${Math.ceil(Number(iso.slice(5, 7)) / 3)}`);
  const dated = facts.filter((f) => f.date);
  const columns = [...new Set(dated.map((f) => keyOf(f.date!)))].sort();
  const cell = (list: Fact[]) => (!list.length ? null : measure === "count" ? list.length : measure === "sum" ? sum(list) : sum(list) / list.length);
  const index = new Map<string, Fact[]>();
  const push = (key: string, f: Fact) => {
    const list = index.get(key);
    if (list) list.push(f);
    else index.set(key, [f]);
  };
  for (const f of dated) {
    const column = keyOf(f.date!);
    push(`${f.group}\u0001${column}`, f);
    push(`${f.group}\u0001`, f);
    push(`\u0001${column}`, f);
  }
  const names = [...new Set(dated.map((f) => f.group))];
  return {
    columns: columns.map((c) => (by === "month" ? bucketLabel(c, "month") : c)),
    rows: names
      .map((name) => ({ name, cells: columns.map((c) => cell(index.get(`${name}\u0001${c}`) ?? [])), total: cell(index.get(`${name}\u0001`) ?? []) ?? 0 }))
      .sort((a, b) => b.total - a.total),
    totals: columns.map((c) => cell(index.get(`\u0001${c}`) ?? [])),
    grand: cell(dated) ?? 0,
  };
}
