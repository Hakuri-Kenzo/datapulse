import { guessDayFirst, isBlank, isEmail, parseDate, parseNumber, tidy } from "./parse";
import type { Analysis, ColumnProfile, ColumnType, Dataset, Dimension, Issue, Score } from "./types";

/** A column counts as numeric, dates or emails when this share of its values reads that way. */
const TYPE_SHARE = 0.75;

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

export function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return NaN;
  const at = (sorted.length - 1) * q;
  const low = Math.floor(at);
  return sorted[low] + ((sorted[low + 1] ?? sorted[low]) - sorted[low]) * (at - low);
}

function profileColumn(ds: Dataset, index: number): ColumnProfile {
  const filled = ds.rows.map((r) => r[index]).filter((v) => !isBlank(v));
  const counts = new Map<string, number>();
  for (const v of filled) counts.set(v, (counts.get(v) ?? 0) + 1);
  const dayFirst = guessDayFirst(filled);
  const enough = filled.length * TYPE_SHARE;
  const numbers = filled.map(parseNumber).filter((n): n is number => n !== null);
  const looksLikeId = /(^|[\s_-])(id|no|number|code|ref|invoice|sku)$/i.test(ds.columns[index].trim());

  let type: ColumnType = "text";
  if (!filled.length) type = "empty";
  else if (looksLikeId && counts.size >= filled.length * 0.85) type = "id";
  else if (filled.filter((v) => parseDate(v, dayFirst)).length >= enough) type = "date";
  else if (numbers.length >= enough) type = "number";
  else if (filled.filter(isEmail).length >= enough) type = "email";
  else if (counts.size <= Math.max(12, Math.min(60, filled.length * 0.2))) type = "category";

  const profile: ColumnProfile = {
    name: ds.columns[index],
    index,
    type,
    filled: filled.length,
    missing: ds.rows.length - filled.length,
    distinct: counts.size,
    top: [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6),
    dayFirst,
  };
  if (type === "number") {
    const sorted = numbers.sort((a, b) => a - b);
    profile.min = sorted[0];
    profile.max = sorted[sorted.length - 1];
    profile.mean = sorted.reduce((a, b) => a + b, 0) / sorted.length;
    profile.median = quantile(sorted, 0.5);
  }
  return profile;
}

/** Groups rows by key and returns every row after the first in each group. */
function repeats(keys: (string | null)[]): number[] {
  const seen = new Set<string>();
  const again: number[] = [];
  keys.forEach((key, row) => {
    if (key === null) return;
    if (seen.has(key)) again.push(row);
    else seen.add(key);
  });
  return again;
}

const SEP = "\u0001";

export function analyse(ds: Dataset): Analysis {
  const profiles = ds.columns.map((_, i) => profileColumn(ds, i));
  const issues: Issue[] = [];
  const add = (issue: Omit<Issue, "id">) => {
    if (issue.rows.length || issue.kind === "empty-column") issues.push({ id: `${issue.kind}:${issue.column ?? "rows"}`, ...issue });
  };
  const rowsWhere = (test: (row: string[]) => boolean) => ds.rows.flatMap((row, i) => (test(row) ? [i] : []));

  // Whole rows
  const exact = repeats(ds.rows.map((r) => r.join(SEP)));
  const exactSet = new Set(exact);
  add({
    kind: "duplicate-rows", dimension: "uniqueness", column: null, rows: exact,
    title: `${plural(exact.length, "row")} repeated exactly`,
    detail: "Every cell matches an earlier row, so totals count them twice.",
    fix: "Keep the first copy, remove the rest",
  });

  const idColumn = profiles.find((p) => p.type === "id");
  const idRepeats = idColumn
    ? repeats(ds.rows.map((r, i) => (exactSet.has(i) || isBlank(r[idColumn.index]) ? null : tidy(r[idColumn.index]).toLowerCase())))
    : [];
  if (idColumn)
    add({
      kind: "duplicate-ids", dimension: "uniqueness", column: idColumn.index, rows: idRepeats,
      title: `${plural(idRepeats.length, "row")} reusing an existing ${idColumn.name}`,
      detail: "The ID matches an earlier row but other cells differ. Check which version is right.",
      fix: "Keep the first row for each ID",
    });

  // The same record entered twice under a new ID, or with different spacing and capitals.
  const idRepeatSet = new Set(idRepeats);
  const others = profiles.filter((p) => p.type !== "id" && p.type !== "empty");
  const hasDetail = others.some((p) => p.type === "email" || p.type === "text") || others.length >= 5;
  const near = hasDetail
    ? repeats(
        ds.rows.map((r, i) =>
          exactSet.has(i) || idRepeatSet.has(i)
            ? null
            : others
                .map((p) => {
                  const v = r[p.index];
                  if (p.type === "number") return String(parseNumber(v) ?? tidy(v));
                  if (p.type === "date") return parseDate(v, p.dayFirst)?.iso ?? tidy(v);
                  return tidy(v).toLowerCase();
                })
                .join(SEP),
        ),
      )
    : [];
  add({
    kind: "near-duplicates", dimension: "uniqueness", column: null, rows: near,
    title: `${plural(near.length, "row")} that look like a repeat`,
    detail: "Everything matches an earlier row apart from the ID, spacing, capitals or number format.",
    fix: "Keep the first copy, remove the rest",
  });

  for (const p of profiles) {
    const c = p.index;
    if (p.type === "empty") {
      add({
        kind: "empty-column", dimension: "completeness", column: c, rows: [], advisory: true,
        title: `${p.name} has no values`, detail: "The column can go without losing anything.", fix: "Remove the column",
      });
      continue;
    }

    const missing = rowsWhere((r) => isBlank(r[c]));
    add({
      kind: "missing", dimension: "completeness", column: c, rows: missing,
      title: `${plural(missing.length, "blank")} in ${p.name}`,
      detail: `${((missing.length / ds.rows.length) * 100).toFixed(1)}% of rows have nothing here.`,
      fix: p.type === "number" ? `Fill with the median, ${formatNumber(p.median ?? 0)}` : p.type === "category" ? "Fill with “Unknown”" : undefined,
    });

    const spacing = rowsWhere((r) => !isBlank(r[c]) && r[c] !== tidy(r[c]));
    add({
      kind: "spacing", dimension: "consistency", column: c, rows: spacing,
      title: `Stray spaces in ${p.name}`,
      detail: `${plural(spacing.length, "cell")} with extra spaces, which breaks lookups and grouping.`,
      fix: "Trim and collapse spaces",
    });

    if (p.type === "category") {
      const variants = findVariants(ds, c);
      const rows = rowsWhere((r) => variants.has(tidy(r[c])));
      const example = [...variants][0];
      add({
        kind: "variants", dimension: "consistency", column: c, rows,
        title: `${p.name} is spelled more than one way`,
        detail: example ? `For example “${example[0]}” and “${example[1]}” are counted as different values.` : "",
        fix: "Use the most common spelling",
      });
    }

    if (p.type === "date") {
      const invalid = rowsWhere((r) => !isBlank(r[c]) && !parseDate(r[c], p.dayFirst));
      add({
        kind: "invalid", dimension: "validity", column: c, rows: invalid,
        title: `${plural(invalid.length, "value")} in ${p.name} not a real date`, detail: sample(ds, invalid, c),
      });
      const styles = new Map<string, number[]>();
      ds.rows.forEach((r, i) => {
        const d = isBlank(r[c]) ? null : parseDate(r[c], p.dayFirst);
        if (d) styles.set(d.style, [...(styles.get(d.style) ?? []), i]);
      });
      const minority = [...styles.values()].sort((a, b) => b.length - a.length).slice(1).flat().sort((a, b) => a - b);
      add({
        kind: "mixed-dates", dimension: "consistency", column: c, rows: minority,
        title: `${p.name} mixes date formats`,
        detail: `${sample(ds, minority, c)} Numeric dates are read as ${p.dayFirst ? "day" : "month"} first.`,
        fix: "Write every date as YYYY-MM-DD",
      });
    }

    if (p.type === "email") {
      const invalid = rowsWhere((r) => !isBlank(r[c]) && !isEmail(r[c]));
      add({
        kind: "invalid", dimension: "validity", column: c, rows: invalid,
        title: `${plural(invalid.length, "address", "addresses")} in ${p.name} cannot receive mail`, detail: sample(ds, invalid, c),
      });
    }

    if (p.type === "number") {
      const invalid = rowsWhere((r) => !isBlank(r[c]) && parseNumber(r[c]) === null);
      add({
        kind: "invalid", dimension: "validity", column: c, rows: invalid,
        title: `${plural(invalid.length, "value")} in ${p.name} not a number`, detail: sample(ds, invalid, c),
        fix: "Clear them so they are not counted",
      });
      const values = ds.rows.map((r) => parseNumber(r[c]));
      const real = values.filter((v): v is number => v !== null).sort((a, b) => a - b);
      const negative = values.flatMap((v, i) => (v !== null && v < 0 ? [i] : []));
      if (negative.length < real.length * 0.1)
        add({
          kind: "negative", dimension: "validity", column: c, rows: negative, advisory: true,
          title: `${plural(negative.length, "negative value")} in ${p.name}`,
          detail: "Almost everything else is positive. These may be refunds or typing slips.",
        });
      const q1 = quantile(real, 0.25);
      const q3 = quantile(real, 0.75);
      const reach = 3 * (q3 - q1);
      if (real.length >= 20 && reach > 0) {
        const outliers = values.flatMap((v, i) => (v !== null && v >= 0 && (v > q3 + reach || v < q1 - reach) ? [i] : []));
        if (outliers.length <= real.length * 0.05)
          add({
            kind: "outliers", dimension: "validity", column: c, rows: outliers, advisory: true,
            title: `${plural(outliers.length, "unusual value")} in ${p.name}`,
            detail: `Most values fall between ${formatNumber(q1)} and ${formatNumber(q3)}. ${sample(ds, outliers, c)}`,
          });
      }
    }
  }

  issues.sort((a, b) => Number(a.advisory ?? false) - Number(b.advisory ?? false) || b.rows.length - a.rows.length);
  return { profiles, issues, score: scoreOf(ds, issues) };
}

/** Maps each minority spelling to the most common one, ignoring capitals and spaces. */
export function findVariants(ds: Dataset, column: number): Map<string, string> {
  const groups = new Map<string, Map<string, number>>();
  for (const row of ds.rows) {
    if (isBlank(row[column])) continue;
    const value = tidy(row[column]);
    const key = value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    if (!key) continue;
    const group = groups.get(key) ?? new Map<string, number>();
    group.set(value, (group.get(value) ?? 0) + 1);
    groups.set(key, group);
  }
  const map = new Map<string, string>();
  for (const group of groups.values()) {
    const [winner, ...rest] = [...group].sort((a, b) => b[1] - a[1]);
    for (const [spelling] of rest) map.set(spelling, winner[0]);
  }
  return map;
}

function sample(ds: Dataset, rows: number[], column: number): string {
  if (!rows.length) return "";
  const values = [...new Set(rows.map((r) => ds.rows[r][column].trim()))].slice(0, 3);
  return `Found ${values.map((v) => `“${v}”`).join(", ")}.`;
}

export const formatNumber = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

/** The share of rows with no problem of each kind, and with no problem at all. */
function scoreOf(ds: Dataset, issues: Issue[]): Score {
  const total = Math.max(1, ds.rows.length);
  const share = (found: Issue[]) => {
    const clean = 1 - new Set(found.filter((i) => !i.advisory).flatMap((i) => i.rows)).size / total;
    // Never round a table with problems up to a perfect mark.
    return clean >= 1 ? 100 : Math.min(99.9, Math.round(clean * 1000) / 10);
  };
  const part = (dimension: Dimension) => share(issues.filter((i) => i.dimension === dimension));
  return {
    total: share(issues),
    parts: { completeness: part("completeness"), validity: part("validity"), consistency: part("consistency"), uniqueness: part("uniqueness") },
  };
}
