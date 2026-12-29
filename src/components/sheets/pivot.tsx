"use client";

import { useMemo, useState } from "react";
import { Table2 } from "lucide-react";
import { pivot, type Measure } from "@/engine/metrics";
import { num } from "@/lib/format";
import { cx } from "@/lib/utils";
import { Empty } from "../ui/states";
import { Controls, useFacts, type SheetProps } from "./shared";

export function PivotSheet(props: SheetProps) {
  const { facts, groups, span } = useFacts(props);
  const [by, setBy] = useState<"month" | "quarter">("quarter");
  const [measure, setMeasure] = useState<Measure>("sum");
  const table = useMemo(() => pivot(facts, by, measure), [facts, by, measure]);
  const peak = Math.max(1, ...table.rows.flatMap((r) => r.cells.map((c) => c ?? 0)));
  const cell = "border-b border-r border-line px-3 py-2.5 text-right tabular-nums";
  const groupName = props.analysis.profiles[props.roles.group]?.name ?? "All rows";

  const choice = <T extends string>(label: string, value: T, set: (v: T) => void, options: [T, string][]) => (
    <div role="group" aria-label={label} className="flex border border-line-strong bg-surface">
      {options.map(([v, name]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => set(v)} className={cx("min-h-11 cursor-pointer px-4 font-medium", v === value ? "bg-accent text-on-accent" : "hover:bg-wash")}>{name}</button>)}
    </div>
  );

  return (
    <>
      <Controls {...props} groups={groups} span={span} />
      {table.columns.length === 0 ? (
        <Empty icon={Table2} title="The pivot needs dates" body="Choose a wider period, or open a file with a date column." />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-3">
            {choice("Calculate", measure, setMeasure, [["sum", "Sum"], ["average", "Average"], ["count", "Count"]])}
            {choice("Columns", by, setBy, [["quarter", "Quarters"], ["month", "Months"]])}
          </div>
          <div className="overflow-x-auto border border-line-strong bg-surface" tabIndex={0} role="region" aria-label="Pivot table">
            <table className="w-full border-collapse">
              <thead className="bg-wash">
                <tr>
                  <th scope="col" className="sticky left-0 z-10 border-b border-r border-line bg-wash px-3 py-2.5 text-left font-semibold">{groupName}</th>
                  {table.columns.map((c) => <th scope="col" key={c} className={cx(cell, "whitespace-nowrap font-semibold")}>{c}</th>)}
                  <th scope="col" className={cx(cell, "border-r-0 font-semibold")}>Overall</th>
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r) => (
                  <tr key={r.name}>
                    <th scope="row" className="sticky left-0 z-10 whitespace-nowrap border-b border-r border-line bg-surface px-3 text-left font-medium">{r.name}</th>
                    {r.cells.map((v, i) => (
                      <td key={i} className={cell} style={v !== null && v > 0 ? { background: `color-mix(in srgb, var(--color-s1) ${Math.round((v / peak) * 38)}%, transparent)` } : undefined}>{v === null ? <span className="text-muted" aria-label="No data">–</span> : num(v)}</td>
                    ))}
                    <td className={cx(cell, "border-r-0 font-semibold")}>{num(r.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-wash font-semibold">
                <tr>
                  <th scope="row" className="sticky left-0 z-10 border-r border-line bg-wash px-3 py-2.5 text-left">Overall</th>
                  {table.totals.map((v, i) => <td key={i} className={cx(cell, "border-b-0")}>{v === null ? "–" : num(v)}</td>)}
                  <td className={cx(cell, "border-b-0 border-r-0")}>{num(table.grand)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-3 text-sm text-muted">Darker cells are larger. Rows without a date or a number are left out.</p>
        </>
      )}
    </>
  );
}
