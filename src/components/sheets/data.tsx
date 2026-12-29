"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search, SearchX, X } from "lucide-react";
import { isBlank, parseDate, parseNumber } from "@/engine/parse";
import { cx } from "@/lib/utils";
import { change } from "@/lib/workspace";
import { Button } from "../ui/button";
import { inputClass } from "../ui/field";
import { Empty } from "../ui/states";
import { toast } from "../ui/toast";
import type { SheetProps } from "./shared";

const PAGE = 50;

interface Props extends SheetProps {
  only: { title: string; rows: number[] } | null;
  clearOnly: () => void;
}

export function DataSheet({ ws, analysis, only, clearOnly }: Props) {
  const { data } = ws;
  const [query, setQuery] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [sort, setSort] = useState<{ column: number; down: boolean } | null>(null);
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<{ row: number; column: number } | null>(null);

  /** row → the columns with a problem; -1 marks the whole row. */
  const flags = useMemo(() => {
    const map = new Map<number, Map<number, string>>();
    for (const issue of analysis.open)
      for (const row of issue.rows) {
        const at = map.get(row) ?? new Map<number, string>();
        if (!at.has(issue.column ?? -1)) at.set(issue.column ?? -1, issue.title);
        map.set(row, at);
      }
    return map;
  }, [analysis.open]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pick = only && new Set(only.rows);
    const list = data.rows.flatMap((row, i) =>
      (!pick || pick.has(i)) && (!flaggedOnly || flags.has(i)) && (!q || row.some((v) => v.toLowerCase().includes(q))) ? [i] : [],
    );
    if (!sort) return list;
    const profile = analysis.profiles[sort.column];
    if (!profile) return list;
    const key = (i: number): number | string | null => {
      const v = data.rows[i][sort.column];
      if (isBlank(v)) return null;
      if (profile.type === "number") return parseNumber(v);
      if (profile.type === "date") return parseDate(v, profile.dayFirst)?.iso ?? null;
      return v.trim().toLowerCase();
    };
    return list
      .map((i) => [i, key(i)] as const)
      .sort(([i, a], [j, b]) => {
        if (a === null || b === null) return a === b ? i - j : a === null ? 1 : -1; // Blanks stay at the end.
        const order = typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "en", { numeric: true });
        return (sort.down ? -order : order) || i - j;
      })
      .map(([i]) => i);
  }, [data, query, flaggedOnly, flags, only, sort, analysis.profiles]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const at = Math.min(page, pages - 1);
  const shown = rows.slice(at * PAGE, (at + 1) * PAGE);

  function save(row: number, column: number, value: string) {
    setEditing(null);
    const old = data.rows[row][column];
    if (value === old) return;
    change(ws, { data: { ...data, rows: data.rows.map((r, i) => (i === row ? r.map((v, c) => (c === column ? value : v)) : r)) } }, `Row ${row + 2}, ${data.columns[column]}: “${old}” changed to “${value}”`);
    toast(`Row ${row + 2} updated`);
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="relative min-w-52 max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 size-5 text-muted" aria-hidden />
          <input type="search" aria-label="Search every column" placeholder="Search every column" className={cx(inputClass, "pl-10")} value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
          <input type="checkbox" className="size-5 accent-accent" checked={flaggedOnly} onChange={(e) => { setFlaggedOnly(e.target.checked); setPage(0); }} /> Only rows with something to check
        </label>
        <p role="status" className="ml-auto text-muted">{rows.length.toLocaleString("en-US")} of {data.rows.length.toLocaleString("en-US")} rows</p>
      </div>
      {only && (
        <p className="mb-4 flex flex-wrap items-center justify-between gap-2 bg-flag px-4 py-2 text-flag-ink">
          <span>Showing: {only.title}</span>
          <button type="button" onClick={clearOnly} className="flex min-h-9 cursor-pointer items-center gap-1.5 font-medium underline underline-offset-4"><X className="size-4" aria-hidden /> Show every row</button>
        </p>
      )}
      {rows.length === 0 ? (
        <Empty icon={SearchX} title="No rows match" body="Clear the search or the filter to see the rest of the table.">
          <Button look="outline" onClick={() => { setQuery(""); setFlaggedOnly(false); clearOnly(); }}>Show every row</Button>
        </Empty>
      ) : (
        <div className="overflow-x-auto border border-line-strong bg-surface" tabIndex={0} role="region" aria-label="Data table">
          <table className="w-full border-collapse text-left text-[0.95rem] tabular-nums">
            <thead className="bg-wash">
              <tr>
                <th scope="col" className="border-b border-r border-line px-2 text-center text-sm font-medium text-muted">Row</th>
                {data.columns.map((name, c) => (
                  <th key={name} scope="col" aria-sort={sort?.column === c ? (sort.down ? "descending" : "ascending") : "none"} className="border-b border-r border-line p-0 last:border-r-0">
                    <button type="button" onClick={() => { setSort(sort?.column !== c ? { column: c, down: false } : sort.down ? null : { column: c, down: true }); setPage(0); }} className="flex min-h-11 w-full cursor-pointer items-center gap-1.5 whitespace-nowrap px-3 font-semibold hover:bg-line">
                      {name}
                      {sort?.column === c && (sort.down ? <ArrowDown className="size-4" aria-hidden /> : <ArrowUp className="size-4" aria-hidden />)}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((i) => {
                const flag = flags.get(i);
                return (
                  <tr key={i}>
                    <th scope="row" className={cx("border-b border-r border-line px-2 text-center text-sm font-normal", flag?.has(-1) ? "bg-flag text-flag-ink" : "bg-wash text-muted")} title={flag?.get(-1)}>{i + 2}</th>
                    {data.rows[i].map((value, c) => {
                      const problem = flag?.get(c);
                      const active = editing?.row === i && editing.column === c;
                      return (
                        <td key={c} className={cx("border-b border-r border-line p-0 last:border-r-0", problem && "bg-flag text-flag-ink")}>
                          {active ? (
                            <input
                              autoFocus
                              aria-label={`${data.columns[c]}, row ${i + 2}`}
                              defaultValue={value}
                              onBlur={(e) => save(i, c, e.target.value)}
                              onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setEditing(null); }}
                              className="min-h-10 w-full min-w-28 bg-surface px-3 text-base text-ink outline-2 -outline-offset-2 outline-accent"
                            />
                          ) : (
                            <button type="button" title={problem} aria-label={`${data.columns[c]}, row ${i + 2}: ${value || "blank"}${problem ? `. ${problem}` : ""}. Edit`} onClick={() => setEditing({ row: i, column: c })} className="block min-h-10 w-full max-w-72 cursor-text truncate whitespace-pre px-3 text-left hover:bg-ink/5">
                              {value}
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Select a cell to edit it. Shaded cells have something to check. Row numbers match your spreadsheet.</p>
        {pages > 1 && (
          <div className="flex items-center gap-1">
            <Button look="quiet" small aria-label="Previous page" disabled={at === 0} onClick={() => setPage(at - 1)}><ChevronLeft className="size-5" aria-hidden /></Button>
            <span className="tabular-nums">Page {at + 1} of {pages}</span>
            <Button look="quiet" small aria-label="Next page" disabled={at === pages - 1} onClick={() => setPage(at + 1)}><ChevronRight className="size-5" aria-hidden /></Button>
          </div>
        )}
      </div>
    </>
  );
}
