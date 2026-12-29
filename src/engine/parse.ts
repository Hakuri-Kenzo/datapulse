/** Reads the number formats people type into spreadsheets. Null when it is not a number. */
export function parseNumber(raw: string): number | null {
  let s = raw.trim();
  if (!s) return null;
  let sign = 1;
  if (/^\(.*\)$/.test(s)) {
    sign = -1;
    s = s.slice(1, -1).trim();
  }
  s = s.replace(/^([+-]?)\s*(?:USD|EUR|GBP|NPR|INR|Rs\.?|[$€£₹¥])\s*/i, "$1").replace(/\s*(?:USD|EUR|GBP|NPR|INR|[€%])$/i, "");
  if (/^[+-]?\d{1,3}(\.\d{3})+,\d+$/.test(s)) s = s.replace(/\./g, "").replace(",", "."); // 1.234,56
  else if (/^[+-]?\d{1,3}(,\d{2,3})*(\.\d+)?$/.test(s)) s = s.replace(/,/g, ""); // 1,234.56 and 1,23,456
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return null;
  return sign * Number(s);
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export type DateStyle = "iso" | "numeric" | "words";

export interface ParsedDate {
  /** yyyy-mm-dd */
  iso: string;
  style: DateStyle;
}

const pad = (n: number) => String(n).padStart(2, "0");

function build(year: number, month: number, day: number, style: DateStyle): ParsedDate | null {
  if (year < 100) year += year < 70 ? 2000 : 1900;
  const d = new Date(Date.UTC(year, month - 1, day));
  const real = d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
  return real && year >= 1900 && year <= 2200 ? { iso: `${year}-${pad(month)}-${pad(day)}`, style } : null;
}

export function parseDate(raw: string, dayFirst: boolean): ParsedDate | null {
  const s = raw.trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ]\d{1,2}:\d{2}.*)?$/.exec(s);
  if (m) return build(+m[1], +m[2], +m[3], "iso");
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?: \d{1,2}:\d{2}.*)?$/.exec(s);
  if (m) return dayFirst ? build(+m[3], +m[2], +m[1], "numeric") : build(+m[3], +m[1], +m[2], "numeric");
  m = /^(\d{1,2})[ -]([a-z]{3,9})\.?,?[ -](\d{4}|\d{2})$/i.exec(s);
  if (m) {
    const month = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1;
    return month ? build(+m[3], month, +m[1], "words") : null;
  }
  m = /^([a-z]{3,9})\.? (\d{1,2}),? (\d{4})$/i.exec(s);
  if (m) {
    const month = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1;
    return month ? build(+m[3], month, +m[2], "words") : null;
  }
  return null;
}

/** 25/03 can only be day first and 03/25 month first. When nothing settles it, day first. */
export function guessDayFirst(values: string[]): boolean {
  let day = 0;
  let month = 0;
  for (const v of values) {
    const m = /^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/.exec(v.trim());
    if (!m) continue;
    if (+m[1] > 12) day++;
    if (+m[2] > 12) month++;
  }
  return day >= month;
}

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());

/** Common ways of writing "nothing". */
export const isBlank = (s: string) => /^\s*(?:n\/?a|null|none|nan|#n\/a|-|–)?\s*$/i.test(s);

export const tidy = (s: string) => s.trim().replace(/\s+/g, " ");
