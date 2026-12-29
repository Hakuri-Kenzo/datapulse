"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartColumn } from "lucide-react";
import { OTHER, byGroup, inRange, pickGrain, previousRange, sum, timeSeries } from "@/engine/metrics";
import { longDate, num, percent, short } from "@/lib/format";
import { cx } from "@/lib/utils";
import { Empty } from "../ui/states";
import { Controls, Panel, useFacts, type SheetProps } from "./shared";

const COLORS = ["var(--color-s1)", "var(--color-s2)", "var(--color-s3)", "var(--color-s4)"];
const axis = { stroke: "var(--color-line-strong)", tick: { fill: "var(--color-muted)", fontSize: 12 }, tickLine: false } as const;

export function OverviewSheet(props: SheetProps) {
  const { analysis, roles, view, setView } = props;
  const { all, facts, everyGroup, span, range, groups, group } = useFacts(props);
  const measure = roles.value >= 0 ? analysis.profiles[roles.value].name : "Rows";
  const total = sum(facts);
  const earlier = range && span && previousRange(range);
  const comparable = earlier && span && earlier.from >= span.from ? earlier : null;
  const before = comparable ? inRange(all, comparable) : null;
  const change = (now: number, then: number) => (then ? now / then - 1 : null);

  const ranking = byGroup(everyGroup);
  const named = ranking.slice(0, ranking.length > 4 ? 3 : 4).map((g) => g.name);
  const names = ranking.length > 4 ? [...named, OTHER] : named;
  const grain = range ? pickGrain(range) : "month";
  const series = range ? timeSeries(facts, range, grain, names) : [];
  const beforeSeries = comparable && before ? timeSeries(before, comparable, grain, []) : [];
  const trend = series.map((p, i) => ({ ...p, before: beforeSeries[i]?.total ?? null }));
  const best = byGroup(facts)[0];
  const each = facts.length ? total / facts.length : 0;

  const cards = [
    { label: `Total ${measure}`, value: num(total), change: before && change(total, sum(before)) },
    { label: "Rows counted", value: num(facts.length), change: before && change(facts.length, before.length) },
    ...(roles.value >= 0 ? [{ label: `Average ${measure}`, value: num(each), change: before && before.length ? change(each, sum(before) / before.length) : null }] : []),
    ...(best && groups.length > 1 && !group ? [{ label: `Top ${analysis.profiles[roles.group]?.name ?? "group"}`, value: best.name, note: total > 0 ? `${((best.total / total) * 100).toFixed(0)}% of the total` : "" }] : []),
  ];

  return (
    <>
      <Controls {...props} groups={groups} span={span} />
      {facts.length === 0 ? (
        <Empty icon={ChartColumn} title="Nothing to chart for this choice" body="Pick a wider period, another measure, or show all groups." />
      ) : (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 border-l border-t border-line lg:grid-cols-4">
            {cards.map((c) => (
              <div key={c.label} className="min-w-0 border-b border-r border-line bg-surface p-4 md:p-5">
                <dt className="text-muted">{c.label}</dt>
                <dd className="mt-1.5 truncate text-2xl font-semibold tracking-tight md:text-4xl" title={c.value}>{c.value}</dd>
                <dd className="mt-1 min-h-5 text-sm">
                  {"note" in c ? <span className="text-muted">{c.note}</span> : typeof c.change === "number" ? <><span className="font-semibold">{percent(c.change)}</span><span className="text-muted"> on the period before</span></> : null}
                </dd>
              </div>
            ))}
          </dl>

          {range ? (
            <Panel title={`${measure} by ${grain}`} aside={<p className="text-sm text-muted">{longDate(range.from)} to {longDate(range.to)}</p>}>
              {comparable && <Legend items={[["This period", COLORS[0]], ["Period before", "var(--color-line-strong)"]]} />}
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend} margin={{ top: 8, right: 8, bottom: 0, left: -8 }} accessibilityLayer>
                    <CartesianGrid vertical={false} stroke="var(--color-line)" />
                    <XAxis dataKey="label" {...axis} minTickGap={28} />
                    <YAxis {...axis} axisLine={false} tickFormatter={short} width={56} />
                    <Tooltip content={<Tip names={{ total: "This period", before: "Period before" }} />} cursor={{ stroke: "var(--color-line-strong)" }} />
                    {comparable && <Line dataKey="before" stroke="var(--color-line-strong)" strokeWidth={2} strokeDasharray="4 4" dot={false} isAnimationActive={false} />}
                    <Line dataKey="total" stroke={COLORS[0]} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: "var(--color-surface)", strokeWidth: 2 }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          ) : (
            <Panel title="No date column found"><p className="text-muted">Charts over time need a column of dates. Totals and groups still work.</p></Panel>
          )}

          {ranking.length > 1 && (
            <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
              <Panel title={`${measure} by ${analysis.profiles[roles.group]?.name ?? "group"}`} aside={group && <button type="button" className="cursor-pointer text-sm text-accent underline underline-offset-4" onClick={() => setView({ ...view, group: "" })}>Show all</button>}>
                <ul className="space-y-1">
                  {ranking.slice(0, 10).map((g) => (
                    <li key={g.name}>
                      <button type="button" aria-pressed={group === g.name} onClick={() => setView({ ...view, group: group === g.name ? "" : g.name })} className={cx("w-full cursor-pointer px-1 py-1.5 text-left hover:bg-wash", group && group !== g.name && "opacity-50")}>
                        <span className="flex justify-between gap-3"><span className="truncate">{g.name}</span><span className="font-medium tabular-nums">{num(g.total)}</span></span>
                        <span className="mt-1.5 block h-2 bg-wash"><span className="block h-full rounded-r-sm bg-s1" style={{ width: `${Math.max(0, (g.total / Math.max(1, ranking[0].total)) * 100)}%` }} /></span>
                      </button>
                    </li>
                  ))}
                </ul>
                {ranking.length > 10 && <p className="mt-3 text-sm text-muted">{ranking.length - 10} more in the Pivot sheet.</p>}
              </Panel>
              {range && (
                <Panel title={`Mix by ${grain}`}>
                  <Legend items={names.map((n, i) => [n, COLORS[i]])} />
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: -8 }} accessibilityLayer>
                        <CartesianGrid vertical={false} stroke="var(--color-line)" />
                        <XAxis dataKey="label" {...axis} minTickGap={28} />
                        <YAxis {...axis} axisLine={false} tickFormatter={short} width={56} />
                        <Tooltip content={<Tip names={Object.fromEntries(names.map((n, i) => [`s${i}`, n]))} />} cursor={{ fill: "var(--color-wash)" }} />
                        {names.map((n, i) => <Bar key={n} dataKey={`s${i}`} stackId="mix" fill={COLORS[i]} stroke="var(--color-surface)" strokeWidth={1} isAnimationActive={false} maxBarSize={36} />)}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Panel>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

function Legend({ items }: { items: (readonly [string, string])[] }) {
  return (
    <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {items.map(([name, color]) => <li key={name} className="flex items-center gap-2"><span className="size-3 rounded-[2px]" style={{ background: color }} aria-hidden />{name}</li>)}
    </ul>
  );
}

interface TipProps {
  names: Record<string, string>;
  active?: boolean;
  label?: string;
  payload?: { dataKey?: string | number; value?: number | null; color?: string }[];
}

function Tip({ active, label, payload, names }: TipProps) {
  const rows = (payload ?? []).filter((p) => typeof p.value === "number");
  if (!active || !rows.length) return null;
  return (
    <div className="border border-line-strong bg-surface px-3 py-2 text-sm shadow-lg">
      <p className="font-semibold">{label}</p>
      {rows.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2">
          <span className="h-0.5 w-3" style={{ background: p.color }} aria-hidden />
          <span className="text-muted">{names[String(p.dataKey)]}</span>
          <span className="ml-auto pl-4 font-medium tabular-nums">{num(p.value!)}</span>
        </p>
      ))}
    </div>
  );
}
