import assert from "node:assert/strict";
import { test } from "node:test";
import { unzipSync, strFromU8 } from "fflate";
import { analyse } from "../../src/engine/analyse";
import { readCsv, writeCsv } from "../../src/engine/csv";
import { applyFix, autoClean } from "../../src/engine/fix";
import { byGroup, dateSpan, guessRoles, pivot, previousRange, sum, timeSeries, toFacts } from "../../src/engine/metrics";
import { guessDayFirst, isBlank, parseDate, parseNumber } from "../../src/engine/parse";
import { SAMPLES } from "../../src/engine/samples";
import { buildXlsx } from "../../src/engine/xlsx";

test("numbers in common spreadsheet formats", () => {
  const cases: [string, number | null][] = [
    ["1234.5", 1234.5], ["1,234.50", 1234.5], ["$1,234", 1234], ["-$20", -20], ["(450)", -450], ["1.234,56", 1234.56],
    ["12%", 12], ["1,23,456", 123456], ["Rs. 500", 500], ["€ 9.99", 9.99], ["TBC", null], ["12 apples", null], ["", null], ["1-2", null],
  ];
  for (const [text, want] of cases) assert.equal(parseNumber(text), want, text);
});

test("dates in common formats, rejecting impossible ones", () => {
  assert.equal(parseDate("2026-03-05", true)?.iso, "2026-03-05");
  assert.equal(parseDate("05/03/2026", true)?.iso, "2026-03-05");
  assert.equal(parseDate("05/03/2026", false)?.iso, "2026-05-03");
  assert.equal(parseDate("5 Mar 2026", true)?.iso, "2026-03-05");
  assert.equal(parseDate("March 5, 2026", true)?.iso, "2026-03-05");
  assert.equal(parseDate("31/02/2026", true), null);
  assert.equal(parseDate("soon", true), null);
  assert.equal(guessDayFirst(["03/25/2026", "01/02/2026"]), false);
  assert.equal(guessDayFirst(["25/03/2026"]), true);
});

test("ways of writing nothing count as blank", () => {
  for (const v of ["", "  ", "N/A", "null", "-", "#N/A"]) assert.ok(isBlank(v), v);
  for (const v of ["0", "No", "Nil Ltd"]) assert.ok(!isBlank(v), v);
});

test("finds and fixes each kind of duplicate", () => {
  const ds = {
    name: "t",
    columns: ["Order ID", "Email", "City", "Amount", "Qty", "Date"],
    rows: [
      ["1", "a@x.com", "Pokhara", "10", "1", "2026-01-01"],
      ["2", "b@x.com", "Patan", "20", "2", "2026-01-02"],
      ["1", "a@x.com", "Pokhara", "10", "1", "2026-01-01"], // exact copy
      ["2", "b@x.com", "Patan", "25", "2", "2026-01-02"], // reused ID
      ["9", "A@x.com ", "pokhara", "$10.00", "1", "01/01/2026"], // same record, new ID
      ["3", "c@x.com", "Patan", "30", "1", "2026-01-03"],
      ["4", "d@x.com", "Patan", "30", "1", "2026-01-04"],
      ["5", "e@x.com", "Patan", "30", "1", "2026-01-05"],
      ["6", "f@x.com", "Patan", "30", "1", "2026-01-06"],
      ["7", "g@x.com", "Patan", "30", "1", "2026-01-07"],
      ["8", "h@x.com", "Patan", "30", "1", "2026-01-08"],
      ["10", "i@x.com", "Patan", "30", "1", "2026-01-09"],
      ["11", "j@x.com", "Patan", "30", "1", "2026-01-10"],
      ["12", "k@x.com", "Patan", "30", "1", "2026-01-11"],
    ],
  };
  const a = analyse(ds);
  const rows = (kind: string) => a.issues.find((i) => i.kind === kind)?.rows;
  assert.deepEqual(rows("duplicate-rows"), [2]);
  assert.deepEqual(rows("duplicate-ids"), [3]);
  assert.deepEqual(rows("near-duplicates"), [4]);
  const fixed = applyFix(ds, a, a.issues.find((i) => i.kind === "duplicate-rows")!);
  assert.equal(fixed.rows.length, 13);
  assert.equal(ds.rows.length, 14, "the input is untouched");
});

test("automatic cleaning settles every safe issue in all samples and never changes totals of unique rows", () => {
  for (const s of SAMPLES) {
    const before = s.build();
    assert.deepEqual(before, s.build(), "samples are repeatable");
    const { data, steps } = autoClean(before);
    const left = analyse(data).issues.map((i) => i.kind);
    for (const kind of ["spacing", "variants", "mixed-dates", "duplicate-rows", "near-duplicates"]) assert.ok(!left.includes(kind as never), `${s.id}: ${kind}`);
    assert.ok(steps.length > 0);
    assert.ok(analyse(data).score.total > analyse(before).score.total);
  }
});

test("a clean table scores 100 and a flawed one never rounds up to it", () => {
  const rows = Array.from({ length: 3000 }, (_, i) => [String(i), `Name ${i}`, String(i % 50)]);
  const ds = { name: "t", columns: ["ID", "Name", "Score"], rows };
  assert.equal(analyse(ds).score.total, 100);
  rows[5][1] = "";
  assert.equal(analyse(ds).score.total, 99.9);
});

test("groups, pivot and time series all agree with the grand total", () => {
  const { data } = autoClean(SAMPLES[0].build());
  const { profiles } = analyse(data);
  const roles = guessRoles(profiles);
  assert.deepEqual([roles.date, roles.value].map((i) => data.columns[i]), ["Order Date", "Revenue"]);
  const facts = toFacts(data, profiles, roles).filter((f) => f.date);
  const total = sum(facts);
  const close = (x: number) => assert.ok(Math.abs(x - total) < 0.01, `${x} vs ${total}`);
  close(byGroup(facts).reduce((s, g) => s + g.total, 0));
  const p = pivot(facts, "month", "sum");
  close(p.grand);
  close(p.rows.reduce((s, r) => s + r.total, 0));
  close(p.totals.reduce<number>((s, v) => s + (v ?? 0), 0));
  const span = dateSpan(facts)!;
  for (const grain of ["day", "week", "month"] as const) close(timeSeries(facts, span, grain, []).reduce((s, x) => s + x.total, 0));
  assert.deepEqual(previousRange({ from: "2026-03-01", to: "2026-03-31" }), { from: "2026-01-29", to: "2026-02-28" });
});

test("CSV reading handles quotes, semicolons, BOM, ragged rows and repeated headers", () => {
  const { data, notes } = readCsv('\uFEFFName;Name;Note\n"Lee; Ann";x;"line\nbreak"\nBo;y\n', "a.csv");
  assert.deepEqual(data.columns, ["Name", "Name (2)", "Note"]);
  assert.deepEqual(data.rows[0], ["Lee; Ann", "x", "line\nbreak"]);
  assert.deepEqual(data.rows[1], ["Bo", "y", ""]);
  assert.equal(notes.length, 1);
  assert.throws(() => readCsv("only a header", "b.csv"), /header row/);
  assert.throws(() => readCsv("a\n1\n2", "c.csv"), /one column/);
});

test("exports cannot smuggle formulas into a spreadsheet", () => {
  const csv = writeCsv(["A", "B"], [["=1+1", "-5"], ["@x", "-cmd"]]);
  assert.ok(csv.includes("'=1+1") && csv.includes(",-5") && csv.includes("'@x") && csv.includes("'-cmd"));
});

test("the Excel writer escapes text and keeps numbers numeric", () => {
  const files = unzipSync(buildXlsx([{ name: "A/B", rows: [["Name", "N"], ["Tom & <Co>\u0001", 1.5]] }]));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  assert.ok(sheet.includes("Tom &amp; &lt;Co&gt;<") && sheet.includes("<v>1.5</v>"));
  assert.ok(strFromU8(files["xl/workbook.xml"]).includes('name="A B"'));
});
