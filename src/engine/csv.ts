import Papa from "papaparse";
import type { Dataset } from "./types";

export const LIMITS = { bytes: 10 * 1024 * 1024, rows: 50000, columns: 60 };

/** Turns CSV text into a rectangular table, or throws a message fit to show a person. */
export function readCsv(text: string, name: string): { data: Dataset; notes: string[] } {
  const { data } = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), { skipEmptyLines: "greedy" });
  if (data.length < 2) throw new Error("The file needs a header row and at least one row of data.");
  const width = Math.max(...data.slice(0, 200).map((r) => r.length));
  if (width < 2) throw new Error("Only one column was found. Check that the file is separated by commas, semicolons or tabs.");
  if (width > LIMITS.columns) throw new Error(`The file has ${width} columns. The limit is ${LIMITS.columns}.`);

  const notes: string[] = [];
  const used = new Map<string, number>();
  const columns = Array.from({ length: width }, (_, i) => {
    const base = data[0][i]?.trim() || `Column ${i + 1}`;
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    return seen ? `${base} (${seen + 1})` : base;
  });

  let body = data.slice(1);
  if (body.length > LIMITS.rows) {
    notes.push(`Only the first ${LIMITS.rows.toLocaleString("en-US")} of ${body.length.toLocaleString("en-US")} rows were loaded.`);
    body = body.slice(0, LIMITS.rows);
  }
  const ragged = body.filter((r) => r.length !== width).length;
  if (ragged) notes.push(`${ragged.toLocaleString("en-US")} ${ragged === 1 ? "row" : "rows"} had a different number of cells and were padded or cut to fit.`);
  const rows = body.map((r) => (r.length === width ? r : Array.from({ length: width }, (_, i) => r[i] ?? "")));
  return { data: { name, columns, rows }, notes };
}

/** Prefixing with ' stops spreadsheet apps from running a cell as a formula. */
const defuse = (cell: string) => (/^[=+@\t\r]/.test(cell) || (cell.startsWith("-") && !/^-[\d.,]+$/.test(cell) && cell !== "-") ? `'${cell}` : cell);

export function writeCsv(columns: string[], rows: string[][]): string {
  return "\uFEFF" + Papa.unparse([columns, ...rows].map((r) => r.map(defuse)), { newline: "\r\n" });
}
