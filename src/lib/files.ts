import { LIMITS, readCsv } from "@/engine/csv";
import type { Workspace } from "./workspace";

export async function readFile(file: File): Promise<Workspace> {
  if (/\.xlsx?$|\.xlsm$|\.ods$|\.numbers$/i.test(file.name))
    throw new Error("This is a spreadsheet file. In Excel, choose File, Save As, CSV UTF-8, then open that file here.");
  if (!/\.(csv|tsv|txt)$/i.test(file.name)) throw new Error("Choose a CSV, TSV or TXT file.");
  if (file.size > LIMITS.bytes) throw new Error(`The file is ${(file.size / 1048576).toFixed(1)} MB. The limit is ${LIMITS.bytes / 1048576} MB.`);
  const { data, notes } = readCsv(decode(await file.arrayBuffer()), file.name);
  return { data, notes, sample: null, roles: null, ignored: [], log: [] };
}

/** Excel on Windows still saves plain CSV in an older encoding, so fall back to it. */
function decode(buffer: ArrayBuffer): string {
  const [a, b] = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
  if (a === 0xff && b === 0xfe) return new TextDecoder("utf-16le").decode(buffer);
  if (a === 0xfe && b === 0xff) return new TextDecoder("utf-16be").decode(buffer);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

export function download(content: BlobPart, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
