"use client";

import { useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CircleCheckBig, WandSparkles } from "lucide-react";
import { applyFix, autoClean } from "@/engine/fix";
import type { ColumnType, Issue } from "@/engine/types";
import { num } from "@/lib/format";
import { cx } from "@/lib/utils";
import { change } from "@/lib/workspace";
import { Button } from "../ui/button";
import { Empty } from "../ui/states";
import { toast } from "../ui/toast";
import { Panel, type SheetProps } from "./shared";

const PARTS = [
  ["completeness", "Complete", "No blanks"],
  ["validity", "Valid", "Real dates, numbers and emails"],
  ["consistency", "Consistent", "One spelling, one format"],
  ["uniqueness", "Unique", "No repeated records"],
] as const;

const TYPE_NAMES: Record<ColumnType, string> = { number: "Number", date: "Date", email: "Email", id: "ID", category: "Category", text: "Text", empty: "Empty" };
const BINS = 80;

export function QualitySheet({ ws, analysis, showRows }: SheetProps) {
  const { profiles, score, open } = analysis;
  const safe = open.some((i) => ["spacing", "variants", "mixed-dates", "duplicate-rows", "near-duplicates"].includes(i.kind));

  /** For each column, how many flagged cells fall in each slice of the file. */
  const strips = useMemo(() => {
    const size = Math.max(1, Math.ceil(ws.data.rows.length / BINS));
    const count = Math.ceil(ws.data.rows.length / size);
    const grid = profiles.map(() => new Array<number>(count).fill(0));
    for (const issue of open) if (issue.column !== null) for (const row of issue.rows) grid[issue.column][Math.floor(row / size)] += 1 / size;
    return grid;
  }, [ws.data.rows.length, profiles, open]);

  function fix(issue: Issue) {
    const data = applyFix(ws.data, analysis, issue);
    change(ws, { data, ...(issue.kind === "empty-column" ? { roles: null, ignored: [] } : {}) }, `${issue.title}: ${issue.fix}`);
    toast("Fixed. Use Undo to go back.");
  }

  function clean() {
    const { data, steps } = autoClean(ws.data);
    change(ws, { data, log: [...ws.log, ...steps] });
    toast(`${steps.length} fixes made. Use Undo to go back.`);
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
        <section className="flex flex-col justify-between bg-accent p-5 text-on-accent md:p-6">
          <h2 className="text-lg">Rows with nothing wrong</h2>
          <p className="mt-6 text-7xl font-semibold tracking-[-0.05em] tabular-nums md:text-8xl">{score.total}<span className="text-4xl">%</span></p>
          <p className="mt-3">of {num(ws.data.rows.length)} rows in {ws.data.name}</p>
        </section>
        <dl className="grid grid-cols-2 border-l border-t border-line bg-surface">
          {PARTS.map(([key, name, meaning]) => (
            <div key={key} className="border-b border-r border-line p-4 md:p-5">
              <dt className="font-semibold">{name}</dt>
              <dd className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{score.parts[key]}%</dd>
              <dd className="mt-2 h-1.5 bg-wash"><div className="h-full bg-s1 transition-[width] duration-500" style={{ width: `${score.parts[key]}%` }} /></dd>
              <dd className="mt-2 text-sm text-muted">{meaning}</dd>
            </div>
          ))}
        </dl>
      </div>

      {ws.notes.map((n) => <p key={n} className="bg-flag px-4 py-2.5 text-flag-ink">{n}</p>)}

      <Panel
        title={open.length ? `${open.length} ${open.length === 1 ? "thing" : "things"} to look at` : "Problems"}
        aside={safe && <Button onClick={clean}><WandSparkles className="size-4" aria-hidden /> Fix the safe ones</Button>}
      >
        {safe && <p className="-mt-1 mb-4 max-w-3xl text-muted">Safe fixes tidy spacing, spelling and date formats, and remove repeated rows. They never guess a value. Everything can be undone.</p>}
        {open.length === 0 && (
          <Empty icon={CircleCheckBig} title={ws.ignored.length ? "Nothing left to look at" : "No problems found"} body="The table is ready to analyse or export." />
        )}
        <ul>
          <AnimatePresence initial={false}>
            {open.map((issue) => (
              <motion.li key={issue.id} layout="position" exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden border-t border-line">
                <div className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <h3 className="font-semibold tracking-normal">
                      {issue.title}
                      {issue.advisory && <span className="ml-2 bg-wash px-1.5 py-0.5 text-sm font-medium text-muted">May be fine</span>}
                    </h3>
                    <p className="mt-0.5 [overflow-wrap:anywhere]">{issue.detail}</p>
                    {issue.fix && <p className="text-sm text-muted">Fix: {issue.fix}</p>}
                  </div>
                  <div className="-ml-3 flex shrink-0 flex-wrap gap-1 md:ml-0">
                    {issue.rows.length > 0 && <Button look="quiet" small aria-label={`See rows: ${issue.title}`} onClick={() => showRows(issue.title, issue.rows)}>See {num(issue.rows.length)} {issue.rows.length === 1 ? "row" : "rows"}</Button>}
                    <Button look="quiet" small aria-label={`Ignore: ${issue.title}`} onClick={() => { change(ws, { ignored: [...ws.ignored, issue.id] }); toast("Hidden from the list. The score still counts it."); }}>Ignore</Button>
                    {issue.fix && <Button look="outline" small aria-label={`Fix: ${issue.title}`} onClick={() => fix(issue)}>Fix</Button>}
                  </div>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {ws.ignored.length > 0 && <button type="button" className="mt-3 min-h-9 cursor-pointer text-accent underline underline-offset-4" onClick={() => change(ws, { ignored: [] })}>Bring back {ws.ignored.length} ignored</button>}
      </Panel>

      <Panel title="Column by column" aside={<p className="text-sm text-muted">Each strip is the file from first row to last. Marks show where problems sit.</p>}>
        <ul>
          {profiles.map((p) => {
            const bad = open.filter((i) => i.column === p.index).reduce((n, i) => n + i.rows.length, 0);
            return (
              <li key={p.name} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 border-t border-line py-3 md:grid-cols-[12rem_1fr_19rem]">
                <p className="min-w-0 truncate"><span className="font-semibold">{p.name}</span> <span className="text-sm text-muted">{TYPE_NAMES[p.type]}</span></p>
                <div className="order-3 col-span-2 flex h-7 gap-px md:order-none md:col-span-1" role="img" aria-label={bad ? `${bad} cells to check in ${p.name}` : `No problems in ${p.name}`}>
                  {strips[p.index].map((share, i) => <span key={i} className={cx("flex-1", share > 0 ? "bg-s3" : "bg-wash")} style={share > 0 ? { opacity: 0.4 + Math.min(1, share * 4) * 0.6 } : undefined} />)}
                </div>
                <p className="text-right text-sm text-muted md:truncate md:text-left" title={p.top.map(([v, n]) => `${v} (${n})`).join(", ")}>
                  {p.type === "number" ? `${num(p.min!)} to ${num(p.max!)}, median ${num(p.median!)}` : p.type === "category" ? p.top.slice(0, 3).map(([v]) => v.trim()).join(", ") : `${num(p.distinct)} different values`}
                </p>
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}
