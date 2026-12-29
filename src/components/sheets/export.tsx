"use client";

import { FileSpreadsheet, FileText, ListChecks, Printer } from "lucide-react";
import { writeCsv } from "@/engine/csv";
import { byGroup, inRange, pivot, sum, toFacts } from "@/engine/metrics";
import { isBlank, parseNumber } from "@/engine/parse";
import { buildXlsx, type Cell } from "@/engine/xlsx";
import { download } from "@/lib/files";
import { longDate, num } from "@/lib/format";
import { Button } from "../ui/button";
import { toast } from "../ui/toast";
import { Panel, useFacts, type SheetProps } from "./shared";

export function ExportSheet(props: SheetProps) {
  const { ws, analysis, roles } = props;
  const { facts, range, group } = useFacts(props);
  const { data } = ws;
  const base = data.name.replace(/\.\w+$/, "");
  const measure = roles.value >= 0 ? analysis.profiles[roles.value].name : "Rows";
  const issueRows = (): Cell[][] => analysis.open.map((i) => [i.title, i.column === null ? "Whole row" : data.columns[i.column], i.rows.length, i.advisory ? "May be fine" : "Problem", i.detail, i.rows.slice(0, 200).map((r) => r + 2).join(" ")]);
  const issueHead = ["What", "Column", "Rows", "Kind", "Detail", "Spreadsheet rows (first 200)"];
  const summary: [string, string | number][] = [
    ["File", data.name],
    ["Rows", data.rows.length],
    ["Columns", data.columns.length],
    ["Rows with nothing wrong (%)", analysis.score.total],
    ["Complete (%)", analysis.score.parts.completeness],
    ["Valid (%)", analysis.score.parts.validity],
    ["Consistent (%)", analysis.score.parts.consistency],
    ["Unique (%)", analysis.score.parts.uniqueness],
    [`Total ${measure}`, Math.round(sum(facts) * 100) / 100],
    ["Period", range ? `${range.from} to ${range.to}` : "No dates"],
    ["Showing", group || "All"],
  ];
  const ranking = byGroup(facts).slice(0, 8);

  function excel() {
    const everything = inRange(toFacts(data, analysis.profiles, roles), range).filter((f) => !group || f.group === group);
    const p = pivot(everything, "month", "sum");
    const cell = (v: string, c: number): Cell => (isBlank(v) ? null : analysis.profiles[c].type === "number" ? (parseNumber(v) ?? v) : v);
    const bytes = buildXlsx([
      { name: "Summary", widths: [32, 40], rows: [["Measure", "Value"], ...summary] },
      { name: "Pivot", widths: [22], rows: [[analysis.profiles[roles.group]?.name ?? "Group", ...p.columns, "Total"], ...p.rows.map((r) => [r.name, ...r.cells, r.total]), ["Total", ...p.totals, p.grand]] },
      { name: "To check", widths: [44, 18, 10, 14, 70, 40], rows: [issueHead, ...issueRows()] },
      { name: "Data", rows: [data.columns, ...data.rows.map((r) => r.map(cell))] },
      { name: "Changes", widths: [6, 100], rows: [["Step", "What changed"], ...ws.log.map((s, i) => [i + 1, s])] },
    ]);
    download(bytes, `${base} - DataPulse.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    toast("Excel workbook downloaded");
  }

  const files = [
    { icon: FileSpreadsheet, title: "Excel workbook", body: "Five sheets: summary, monthly pivot, things to check, your data with real numbers, and the list of changes.", action: "Download .xlsx", run: excel },
    { icon: FileText, title: "Your data as CSV", body: "The table as it stands now, including every fix and edit.", action: "Download data", run: () => { download(writeCsv(data.columns, data.rows), `${base} - cleaned.csv`, "text/csv;charset=utf-8"); toast("Data downloaded"); } },
    { icon: ListChecks, title: "Things to check as CSV", body: "Each problem with its column and row numbers, ready to send to whoever owns the file.", action: "Download list", run: () => { download(writeCsv(issueHead, issueRows().map((r) => r.map(String))), `${base} - to check.csv`, "text/csv;charset=utf-8"); toast("List downloaded"); } },
    { icon: Printer, title: "Printed report", body: "The one-page report below. Choose “Save as PDF” in the print window to keep a copy.", action: "Print or save PDF", run: () => window.print() },
  ];

  return (
    <div className="space-y-4">
      <ul className="no-print grid border-l border-t border-line sm:grid-cols-2 xl:grid-cols-4">
        {files.map(({ icon: Icon, title, body, action, run }) => (
          <li key={title} className="flex flex-col items-start border-b border-r border-line bg-surface p-5">
            <Icon className="size-6 text-accent" aria-hidden />
            <h2 className="mt-4 text-lg">{title}</h2>
            <p className="mb-5 mt-1 flex-1 text-muted">{body}</p>
            <Button look="outline" onClick={run}>{action}</Button>
          </li>
        ))}
      </ul>

      <article className="border border-line bg-surface p-5 md:p-10">
        <h2 className="text-3xl">Report on {data.name}</h2>
        <p className="mt-2 text-muted">{range ? `${longDate(range.from)} to ${longDate(range.to)}` : "No dates in this file"}{group && `, ${group} only`}{ws.sample && ". Sample data, generated for demonstration"}</p>
        <div className="mt-8 grid gap-10 md:grid-cols-2">
          <section>
            <h3 className="text-lg">In short</h3>
            <dl className="mt-2">
              {summary.slice(1, 9).map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-t border-line py-2"><dt className="text-muted">{k}</dt><dd className="font-semibold tabular-nums">{typeof v === "number" ? num(v) : v}</dd></div>)}
            </dl>
          </section>
          <section>
            <h3 className="text-lg">{measure} by {analysis.profiles[roles.group]?.name ?? "group"}</h3>
            <dl className="mt-2">
              {ranking.map((g) => <div key={g.name} className="flex justify-between gap-4 border-t border-line py-2"><dt className="text-muted">{g.name}</dt><dd className="font-semibold tabular-nums">{num(g.total)}</dd></div>)}
            </dl>
          </section>
        </div>
        <section className="mt-8">
          <h3 className="text-lg">Still to check</h3>
          {analysis.open.length === 0 ? <p className="mt-2 text-muted">Nothing.</p> : <ul className="mt-2">{analysis.open.slice(0, 12).map((i) => <li key={i.id} className="border-t border-line py-2">{i.title}</li>)}</ul>}
        </section>
      </article>

      <Panel title="Changes made" className="no-print">
        {ws.log.length === 0 ? <p className="text-muted">None yet. Fixes and edits will be listed here in order.</p> : <ol className="max-h-80 list-decimal space-y-1.5 overflow-y-auto pl-6">{ws.log.map((s, i) => <li key={i}>{s}</li>)}</ol>}
      </Panel>
    </div>
  );
}
