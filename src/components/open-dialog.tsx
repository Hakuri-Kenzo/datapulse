"use client";

import { useRef, useState } from "react";
import { FileUp, ShieldCheck } from "lucide-react";
import { LIMITS } from "@/engine/csv";
import { SAMPLES } from "@/engine/samples";
import { readFile } from "@/lib/files";
import { cx } from "@/lib/utils";
import { fromSample, open as openWorkspace, type Workspace } from "@/lib/workspace";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";
import { FormFailure } from "./ui/field";
import { toast } from "./ui/toast";

export function OpenDialog({ open, onClose, onOpened }: { open: boolean; onClose: () => void; onOpened: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  function finish(next: Workspace) {
    openWorkspace(next);
    setFailure("");
    onClose();
    onOpened();
    toast(`${next.data.name} opened, ${next.data.rows.length.toLocaleString("en-US")} rows`);
  }

  async function take(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setFailure("");
    try {
      finish(await readFile(file));
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : "The file could not be read.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Open a file">
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }}
        className={cx("flex flex-col items-center gap-4 border-2 border-dashed p-8 text-center", over ? "border-accent bg-wash" : "border-line-strong")}
      >
        <FileUp className="size-8 text-accent" aria-hidden />
        <p>Drop a CSV here, or choose one. Up to {LIMITS.bytes / 1048576} MB and {LIMITS.rows.toLocaleString("en-US")} rows.</p>
        <input ref={input} type="file" accept=".csv,.tsv,.txt,text/csv" aria-label="CSV file" className="sr-only" tabIndex={-1} onChange={(e) => void take(e.target.files?.[0])} />
        <Button busy={busy} onClick={() => input.current?.click()}>Choose a file</Button>
      </div>
      <div className="mt-3"><FormFailure message={failure} /></div>
      <p className="mt-3 flex gap-2 text-sm text-muted"><ShieldCheck className="size-5 shrink-0 text-accent" aria-hidden /> Your file is read on this device. It is never uploaded.</p>
      <h3 className="mt-7 text-lg">Or explore a sample</h3>
      <ul className="mt-2">
        {SAMPLES.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => finish(fromSample(s.id))} className="w-full cursor-pointer border-t border-line py-3 text-left hover:bg-wash">
              <span className="font-semibold">{s.title}</span>
              <span className="block text-muted">{s.about}</span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
