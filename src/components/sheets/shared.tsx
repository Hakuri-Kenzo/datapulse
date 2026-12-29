"use client";

import type { Analysis, Issue } from "@/engine/types";
import { dateSpan, inRange, shiftDate, toFacts, type Fact, type Range, type Roles } from "@/engine/metrics";
import { change, type Workspace } from "@/lib/workspace";
import { useMemo } from "react";
import { inputClass } from "../ui/field";

export interface RangeChoice {
  preset: "all" | "30" | "90" | "365" | "custom";
  from: string;
  to: string;
}
export const ALL_TIME: RangeChoice = { preset: "all", from: "", to: "" };

export interface View {
  range: RangeChoice;
  group: string;
}

export interface SheetProps {
  ws: Workspace;
  analysis: Analysis & { open: Issue[] };
  roles: Roles;
  view: View;
  setView: (view: View) => void;
  showRows: (title: string, rows: number[]) => void;
}

/** Everything the Overview and Pivot sheets need, after the shared filters. */
export function useFacts({ ws, analysis, roles, view }: SheetProps) {
  return useMemo(() => {
    const all = toFacts(ws.data, analysis.profiles, roles);
    const span = dateSpan(all);
    const groups = [...new Set(all.map((f) => f.group))].sort();
    let range: Range | null = null;
    if (span) {
      if (view.range.preset === "custom") range = { from: view.range.from || span.from, to: view.range.to || span.to };
      else if (view.range.preset === "all") range = span;
      else {
        const from = shiftDate(span.to, 1 - Number(view.range.preset));
        range = { from: from < span.from ? span.from : from, to: span.to };
      }
    }
    // A group that a fix has merged away should not leave the page empty.
    const group = groups.includes(view.group) ? view.group : "";
    const matching = (facts: Fact[]) => (group ? facts.filter((f) => f.group === group) : facts);
    const scoped = matching(all);
    return { all: scoped, facts: inRange(scoped, range), everyGroup: inRange(all, range), span, range, groups, group };
  }, [ws.data, analysis.profiles, roles, view]);
}

const select = `${inputClass} w-auto! max-w-full`;

export function Controls(props: SheetProps & { groups: string[]; span: Range | null }) {
  const { ws, analysis, roles, view, setView, groups, span } = props;
  const setRole = (key: keyof Roles, value: number) => {
    change(ws, { roles: { ...roles, [key]: value } });
    if (key === "group") setView({ ...view, group: "" });
  };
  const options = (types: string[]) => analysis.profiles.filter((p) => types.includes(p.type));
  const { range } = view;
  return (
    <div className="no-print mb-6 flex flex-wrap items-end gap-x-4 gap-y-3">
      <Labelled label="Measure">
        <select className={select} value={roles.value} onChange={(e) => setRole("value", Number(e.target.value))}>
          {options(["number"]).map((p) => <option key={p.index} value={p.index}>{p.name}</option>)}
          <option value={-1}>Number of rows</option>
        </select>
      </Labelled>
      <Labelled label="Split by">
        <select className={select} value={roles.group} onChange={(e) => setRole("group", Number(e.target.value))}>
          {options(["category"]).map((p) => <option key={p.index} value={p.index}>{p.name}</option>)}
          <option value={-1}>Nothing</option>
        </select>
      </Labelled>
      {groups.length > 1 && (
        <Labelled label="Show">
          <select className={select} value={groups.includes(view.group) ? view.group : ""} onChange={(e) => setView({ ...view, group: e.target.value })}>
            <option value="">All</option>
            {groups.map((g) => <option key={g}>{g}</option>)}
          </select>
        </Labelled>
      )}
      {options(["date"]).length > 1 && (
        <Labelled label="Date">
          <select className={select} value={roles.date} onChange={(e) => setRole("date", Number(e.target.value))}>
            {options(["date"]).map((p) => <option key={p.index} value={p.index}>{p.name}</option>)}
          </select>
        </Labelled>
      )}
      {span && (
        <Labelled label="Period">
          <select className={select} value={range.preset} onChange={(e) => setView({ ...view, range: { preset: e.target.value as RangeChoice["preset"], from: span.from, to: span.to } })}>
            <option value="all">All dates</option>
            <option value="365">Last 12 months of data</option>
            <option value="90">Last 90 days of data</option>
            <option value="30">Last 30 days of data</option>
            <option value="custom">Choose dates</option>
          </select>
        </Labelled>
      )}
      {span && range.preset === "custom" && (
        <>
          <Labelled label="From"><input type="date" className={select} value={range.from} min={span.from} max={range.to || span.to} onChange={(e) => setView({ ...view, range: { ...range, from: e.target.value } })} /></Labelled>
          <Labelled label="To"><input type="date" className={select} value={range.to} min={range.from || span.from} max={span.to} onChange={(e) => setView({ ...view, range: { ...range, to: e.target.value } })} /></Labelled>
        </>
      )}
    </div>
  );
}

function Labelled({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block max-w-full text-sm text-muted"><span className="mb-1 block">{label}</span>{children}</label>;
}

export function Panel({ title, aside, children, className = "" }: { title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 border border-line bg-surface p-4 md:p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-lg">{title}</h2>{aside}</div>
      {children}
    </section>
  );
}
