"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { FolderOpen, Undo2 } from "lucide-react";
import { analyse } from "@/engine/analyse";
import { guessRoles } from "@/engine/metrics";
import { usePersisted } from "@/lib/persisted";
import { cx } from "@/lib/utils";
import { fromSample, undo, undoDepth, workspace } from "@/lib/workspace";
import { DataSheet } from "./sheets/data";
import { ExportSheet } from "./sheets/export";
import { PivotSheet } from "./sheets/pivot";
import { QualitySheet } from "./sheets/quality";
import { ALL_TIME, type SheetProps, type View } from "./sheets/shared";
import { Logo } from "./logo";
import { OpenDialog } from "./open-dialog";
import { ThemeToggle } from "./theme-toggle";
import { Button } from "./ui/button";
import { LoadingRows } from "./ui/states";
import { toast } from "./ui/toast";

const OverviewSheet = dynamic(() => import("./sheets/overview").then((m) => m.OverviewSheet), { loading: () => <LoadingRows /> });

const SHEETS = ["Overview", "Pivot", "Data", "Quality", "Export"] as const;
type SheetName = (typeof SHEETS)[number];

const never = () => () => {};

export function WorkspaceApp() {
  // The file lives in this browser, so there is nothing to show until scripts run.
  const ready = useSyncExternalStore(never, () => true, () => false);
  const saved = usePersisted(workspace);
  const [sheet, setSheet] = useState<SheetName>("Overview");
  const [opening, setOpening] = useState(false);
  const [view, setView] = useState<View>({ range: ALL_TIME, group: "" });
  const [onlyRows, setOnlyRows] = useState<{ title: string; rows: number[] } | null>(null);

  const ws = useMemo(() => saved ?? fromSample("retail"), [saved]);
  const analysis = useMemo(() => {
    const result = analyse(ws.data);
    return { ...result, open: result.issues.filter((i) => !ws.ignored.includes(i.id)) };
  }, [ws.data, ws.ignored]);
  const roles = useMemo(() => ws.roles ?? guessRoles(analysis.profiles), [ws.roles, analysis.profiles]);
  const problems = analysis.open.filter((i) => !i.advisory).length;

  function go(next: SheetName) {
    setSheet(next);
    if (next !== "Data") setOnlyRows(null);
    window.scrollTo(0, 0);
  }

  const props: SheetProps = { ws, analysis, roles, view, setView, showRows: (title, rows) => { setOnlyRows({ title, rows }); setSheet("Data"); window.scrollTo(0, 0); } };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="no-print sticky top-0 z-20 border-b border-line bg-surface">
        <div className="flex h-14 items-center gap-3 px-4 md:px-6">
          <Link href="/" aria-label="DataPulse homepage"><Logo /></Link>
          <p className="ml-3 hidden min-w-0 truncate border-l border-line pl-5 md:block">
            {ready && <><span className="font-medium">{ws.data.name}</span><span className="text-muted">, {ws.data.rows.length.toLocaleString("en-US")} rows{ws.sample ? ", sample data" : ""}</span></>}
          </p>
          <div className="ml-auto flex items-center gap-1">
            <Button look="quiet" small disabled={!ready || undoDepth() === 0} onClick={() => { undo(); toast("Last change undone"); }} aria-label="Undo"><Undo2 className="size-4" aria-hidden /><span className="hidden sm:inline">Undo</span></Button>
            <ThemeToggle />
            <Button small onClick={() => setOpening(true)}><FolderOpen className="size-4" aria-hidden /> <span>Open<span className="hidden sm:inline"> file</span></span></Button>
          </div>
        </div>
      </header>

      <main id="main" className="print-page mx-auto w-full max-w-[96rem] flex-1 px-4 pb-28 pt-6 md:px-6">
        <h1 className="sr-only">{sheet}</h1>
        {!ready ? (
          <LoadingRows rows={6} />
        ) : (
          <div role="tabpanel" id="sheet" aria-labelledby={`tab-${sheet}`}>
            {sheet === "Overview" && <OverviewSheet {...props} />}
            {sheet === "Pivot" && <PivotSheet {...props} />}
            {sheet === "Data" && <DataSheet key={ws.data.name} {...props} only={onlyRows} clearOnly={() => setOnlyRows(null)} />}
            {sheet === "Quality" && <QualitySheet {...props} />}
            {sheet === "Export" && <ExportSheet {...props} />}
          </div>
        )}
      </main>

      {/* Sheet tabs sit at the bottom, where a spreadsheet keeps them and a thumb can reach. */}
      <div className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-line-strong bg-wash">
        <div
          role="tablist"
          aria-label="Sheets"
          className="flex overflow-x-auto px-1 md:px-6"
          onKeyDown={(e) => {
            const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            if (!by) return;
            const next = SHEETS[(SHEETS.indexOf(sheet) + by + SHEETS.length) % SHEETS.length];
            go(next);
            document.getElementById(`tab-${next}`)?.focus();
          }}
        >
          {SHEETS.map((name) => (
            <button
              key={name}
              id={`tab-${name}`}
              type="button"
              role="tab"
              aria-selected={sheet === name}
              aria-controls="sheet"
              tabIndex={sheet === name ? 0 : -1}
              onClick={() => go(name)}
              className={cx("-mt-px min-h-12 flex-1 cursor-pointer whitespace-nowrap border-x border-t-3 px-2 text-[0.95rem] font-medium sm:flex-none sm:px-6", sheet === name ? "border-x-line-strong border-t-accent bg-surface text-ink" : "border-x-transparent border-t-transparent text-muted hover:text-ink")}
            >
              {name}
              {name === "Quality" && ready && problems > 0 && <span className="ml-1.5 rounded-full bg-flag px-1.5 py-0.5 text-xs font-semibold text-flag-ink tabular-nums">{problems}</span>}
            </button>
          ))}
        </div>
      </div>

      <OpenDialog open={opening} onClose={() => setOpening(false)} onOpened={() => { setView({ range: ALL_TIME, group: "" }); go("Overview"); }} />
    </div>
  );
}
