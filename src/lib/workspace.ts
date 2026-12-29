import type { Dataset } from "@/engine/types";
import type { Roles } from "@/engine/metrics";
import { SAMPLES } from "@/engine/samples";
import { Persisted } from "./persisted";

export interface Workspace {
  data: Dataset;
  /** Id of a sample, or null for the person's own file. */
  sample: string | null;
  roles: Roles | null;
  ignored: string[];
  log: string[];
  notes: string[];
}

export const fromSample = (id: string): Workspace => {
  const sample = SAMPLES.find((s) => s.id === id) ?? SAMPLES[0];
  return { data: sample.build(), sample: sample.id, roles: null, ignored: [], log: [], notes: [] };
};

/** Null until something is opened or changed; the first sample is shown meanwhile. */
export const workspace = new Persisted<Workspace | null>("datapulse:workspace:v1", null);

/** Undo steps stay in memory: storing many copies of a table would fill the browser. */
let past: Workspace[] = [];
export const undoDepth = () => past.length;

export function open(next: Workspace) {
  past = [];
  workspace.set(next);
}

export function change(current: Workspace, patch: Partial<Workspace>, step?: string) {
  past = [...past.slice(-19), current];
  workspace.set({ ...current, ...patch, log: step ? [...current.log, step] : current.log });
}

export function undo() {
  const previous = past.pop();
  if (previous) workspace.set(previous);
}
