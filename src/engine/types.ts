export type ColumnType = "number" | "date" | "email" | "id" | "category" | "text" | "empty";

export interface Dataset {
  name: string;
  columns: string[];
  rows: string[][];
}

export interface ColumnProfile {
  name: string;
  index: number;
  type: ColumnType;
  filled: number;
  missing: number;
  distinct: number;
  /** Most common values with their counts, for text-like columns. */
  top: [value: string, count: number][];
  min?: number;
  max?: number;
  mean?: number;
  median?: number;
  dayFirst: boolean;
}

export type IssueKind =
  | "duplicate-rows"
  | "duplicate-ids"
  | "near-duplicates"
  | "missing"
  | "invalid"
  | "spacing"
  | "variants"
  | "mixed-dates"
  | "negative"
  | "outliers"
  | "empty-column";

export type Dimension = "completeness" | "validity" | "consistency" | "uniqueness";

export interface Issue {
  id: string;
  kind: IssueKind;
  dimension: Dimension;
  /** Null when the issue is about whole rows. */
  column: number | null;
  title: string;
  detail: string;
  rows: number[];
  /** What the automatic fix does. Absent when a person has to decide. */
  fix?: string;
  /** Worth a look, but may be correct, so it does not lower the score. */
  advisory?: boolean;
}

export interface Score {
  total: number;
  parts: Record<Dimension, number>;
}

export interface Analysis {
  profiles: ColumnProfile[];
  issues: Issue[];
  score: Score;
}
