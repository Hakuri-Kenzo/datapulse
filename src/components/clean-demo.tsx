"use client";

import { AnimatePresence, motion } from "framer-motion";
import { RotateCcw, WandSparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { analyse } from "@/engine/analyse";
import { autoClean } from "@/engine/fix";
import type { Dataset } from "@/engine/types";
import { cx } from "@/lib/utils";
import { Button, ButtonLink } from "./ui/button";

const messy: Dataset = {
  name: "demo.csv",
  columns: ["Order ID", "Date", "Region", "Product", "Amount"],
  rows: [
    ["1041", "2026-03-02", "North", "Desk lamp", "72.00"],
    ["1042", "2026-03-02", "north", "Chef knife", "89.00"],
    ["1043", "2026-03-04", "West", "Dry bag", "27.00"],
    ["1043", "2026-03-04", "West", "Dry bag", "27.00"],
    ["1044", "05/03/2026", "North ", "Camp stove", "79.00"],
    ["1045", "2026-03-06", "East", "Monitor arm", "$118.00"],
    ["1046", "6 Mar 2026", "NORTH", "Desk lamp", "72.00"],
  ],
};

/** Runs the same engine as the app on a table small enough to watch. */
export function CleanDemo() {
  const [cleaned, setCleaned] = useState(false);
  const after = useMemo(() => autoClean(messy).data, []);
  const data = cleaned ? after : messy;
  const { issues, score } = useMemo(() => analyse(data), [data]);
  const flagged = (row: number, col: number) => issues.some((i) => (i.column === null || i.column === col) && i.rows.includes(row));
  const originalRow = (row: string[], i: number) => (cleaned ? messy.rows.findIndex((m) => m[0] === row[0]) : i);

  return (
    <section aria-label="Live example" className="mt-10 border border-line-strong bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-4 py-3">
        <p aria-live="polite">
          <strong className="font-semibold tabular-nums">{score.total}%</strong> of rows are clean
          <span className="text-muted">, {issues.length ? `${issues.length} problems found` : "no problems left"}</span>
        </p>
        <div className="flex gap-2">
          {cleaned ? (
            <Button look="outline" small onClick={() => setCleaned(false)}><RotateCcw className="size-4" aria-hidden /> Show the mess</Button>
          ) : (
            <Button small onClick={() => setCleaned(true)}><WandSparkles className="size-4" aria-hidden /> Clean this table</Button>
          )}
          <ButtonLink look="quiet" small href="/app/" className="hidden sm:inline-flex">Use the full app</ButtonLink>
        </div>
      </div>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Example orders">
        <table className="w-full min-w-[38rem] border-collapse text-left tabular-nums">
          <thead>
            <tr className="bg-wash text-sm">
              <th className="w-10 border-b border-r border-line" aria-label="Row number" />
              {data.columns.map((c) => <th key={c} className="border-b border-r border-line px-3 py-2 font-semibold last:border-r-0">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {data.rows.map((row, r) => (
                <motion.tr key={originalRow(row, r)} layout exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                  <td className="border-b border-r border-line bg-wash px-2 text-center text-sm text-muted">{r + 2}</td>
                  {row.map((value, c) => (
                    <td key={c} className={cx("border-b border-r border-line px-3 py-2.5 transition-colors duration-500 last:border-r-0", flagged(r, c) && "bg-flag text-flag-ink")}>{value}</td>
                  ))}
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>
      </div>
    </section>
  );
}
