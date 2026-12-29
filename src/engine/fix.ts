import { analyse, findVariants } from "./analyse";
import { parseDate, tidy } from "./parse";
import type { Analysis, Dataset, Issue } from "./types";

/** Applies one automatic fix and returns a new dataset. The input is never changed. */
export function applyFix(ds: Dataset, analysis: Analysis, issue: Issue): Dataset {
  const flagged = new Set(issue.rows);
  const c = issue.column ?? -1;
  const profile = analysis.profiles[c];
  const setCells = (change: (value: string) => string): Dataset => ({
    ...ds,
    rows: ds.rows.map((row, i) => (flagged.has(i) ? row.map((v, j) => (j === c ? change(v) : v)) : row)),
  });

  switch (issue.kind) {
    case "duplicate-rows":
    case "duplicate-ids":
    case "near-duplicates":
      return { ...ds, rows: ds.rows.filter((_, i) => !flagged.has(i)) };
    case "spacing":
      return setCells(tidy);
    case "variants": {
      const map = findVariants(ds, c);
      return setCells((v) => map.get(tidy(v)) ?? v);
    }
    case "mixed-dates":
      return {
        ...ds,
        rows: ds.rows.map((row) => row.map((v, j) => (j === c ? (parseDate(v, profile.dayFirst)?.iso ?? v) : v))),
      };
    case "missing":
      if (profile.type === "number") return setCells(() => String(Math.round((profile.median ?? 0) * 100) / 100));
      if (profile.type === "category") return setCells(() => "Unknown");
      return ds;
    case "invalid":
      return profile.type === "number" ? setCells(() => "") : ds;
    case "empty-column":
      return { ...ds, columns: ds.columns.filter((_, j) => j !== c), rows: ds.rows.map((row) => row.filter((_, j) => j !== c)) };
    default:
      return ds;
  }
}

/** Fixes that only tidy how a value is written, or remove copies. Nothing is guessed. */
const SAFE = ["spacing", "variants", "mixed-dates", "duplicate-rows", "near-duplicates"];

export interface CleanResult {
  data: Dataset;
  steps: string[];
}

/** Runs the safe fixes until none are left, analysing again after each one. */
export function autoClean(start: Dataset): CleanResult {
  let data = start;
  const steps: string[] = [];
  for (let guard = 0; guard < 200; guard++) {
    const analysis = analyse(data);
    const issue = SAFE.map((kind) => analysis.issues.find((i) => i.kind === kind)).find(Boolean);
    if (!issue) break;
    data = applyFix(data, analysis, issue);
    steps.push(`${issue.title}: ${issue.fix}`);
  }
  return { data, steps };
}
