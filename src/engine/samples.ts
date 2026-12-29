import type { Dataset } from "./types";

/** Seeded generator, so the sample files are the same for everyone. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const START = Date.UTC(2025, 0, 1);
const DAYS = 730;
const DAY = 86400000;
const slash = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const words = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).replace("Sept", "Sep");

export interface Sample {
  id: string;
  title: string;
  about: string;
  build: () => Dataset;
}

function retail(): Dataset {
  const r = random(20260117);
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
  const catalogue: [string, string, number][] = [
    ["Kitchen", "Cast iron pan", 64], ["Kitchen", "Chef knife", 89], ["Kitchen", "Pour-over set", 42],
    ["Garden", "Hand trowel", 18], ["Garden", "Raised bed kit", 145], ["Garden", "Watering can", 31],
    ["Office", "Desk lamp", 72], ["Office", "Monitor arm", 118], ["Office", "Notebook pack", 16],
    ["Outdoor", "Two-person tent", 230], ["Outdoor", "Camp stove", 79], ["Outdoor", "Dry bag", 27],
  ];
  const regions = ["North", "South", "East", "West"];
  const people = ["maya.rai", "tom.ellis", "ines.costa", "yuki.sato", "omar.haddad", "lena.fischer", "sam.okoro", "priya.nair", "hugo.martin", "ana.silva", "ben.clarke", "sita.gurung"];
  const rows: string[][] = [];
  for (let i = 0; i < 1180; i++) {
    // Sales grow over time, with a lift before the new year.
    const day = Math.floor(Math.pow(r(), 0.72) * DAYS);
    const date = new Date(START + day * DAY);
    const [category, product, price] = pick(catalogue);
    const season = (category === "Garden" && date.getUTCMonth() > 2 && date.getUTCMonth() < 7) || (category === "Kitchen" && date.getUTCMonth() > 9) ? 2 : 1;
    const units = 1 + Math.floor(r() * 4 * season);
    const region = r() < 0.34 ? "North" : pick(regions);
    rows.push([iso(date), "", region, category, product, String(units), price.toFixed(2), (units * price).toFixed(2), `${pick(people)}@example.com`]);
  }
  rows.sort((a, b) => a[0].localeCompare(b[0]));
  rows.forEach((row, i) => { row[1] = `ORD-${10001 + i}`; });

  // Then the kind of damage that hand-kept spreadsheets pick up.
  const some = (count: number, change: (row: string[]) => void) => { for (let i = 0; i < count; i++) change(pick(rows)); };
  some(70, (x) => { if (/^\d{4}/.test(x[0])) x[0] = slash(x[0]); });
  some(28, (x) => { if (/^\d{4}/.test(x[0])) x[0] = words(x[0]); });
  some(34, (x) => { x[2] = x[2].toLowerCase(); });
  some(16, (x) => { x[2] = x[2].toUpperCase(); });
  some(30, (x) => { x[3] = `${x[3]} `; });
  some(18, (x) => { x[3] = x[3].toLowerCase(); });
  some(26, (x) => { x[8] = ""; });
  some(14, (x) => { x[2] = ""; });
  some(9, (x) => { x[8] = x[8].replace("@", " at "); });
  some(6, (x) => { x[7] = "TBC"; });
  some(22, (x) => { if (Number(x[7]) >= 100) x[7] = `$${Number(x[7]).toLocaleString("en-US", { minimumFractionDigits: 2 })}`; });
  some(4, (x) => { x[5] = `-${x[5].replace("-", "")}`; });
  some(3, (x) => { x[0] = "31/02/2026"; });
  const typo = rows[640];
  typo[7] = String(Math.round(Number(typo[7].replace(/[$,]/g, "")) * 100) || 9900);
  for (let i = 0; i < 24; i++) rows.splice(Math.floor(r() * rows.length), 0, [...pick(rows)]);
  for (let i = 0; i < 9; i++) {
    const copy = [...pick(rows)];
    copy[1] = `ORD-${20001 + i}`;
    rows.push(copy);
  }
  return { name: "Homeware orders.csv", columns: ["Order Date", "Order ID", "Region", "Category", "Product", "Units", "Unit Price", "Revenue", "Customer Email"], rows };
}

function subscriptions(): Dataset {
  const r = random(77);
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
  const plans: [string, number][] = [["Starter", 29], ["Team", 99], ["Business", 249]];
  const names = ["Alder", "Birch", "Cobalt", "Delta", "Ember", "Fjord", "Granite", "Harbour", "Indigo", "Juniper", "Kestrel", "Lumen"];
  const kinds = ["Labs", "Studio", "Foods", "Logistics", "Health", "Press"];
  const rows = Array.from({ length: 620 }, (_, i) => {
    const [plan, price] = pick(plans);
    const seats = 1 + Math.floor(r() * r() * 40);
    const date = iso(new Date(START + Math.floor(Math.pow(r(), 0.8) * DAYS) * DAY));
    return [`AC-${4000 + i}`, `${pick(names)} ${pick(kinds)}`, date, plan, pick(["Nepal", "United Kingdom", "Germany", "Canada", "Australia"]), String(seats), String(price + Math.max(0, seats - 5) * 6), r() < 0.86 ? "Active" : "Cancelled"];
  });
  const some = (count: number, change: (row: string[]) => void) => { for (let i = 0; i < count; i++) change(pick(rows)); };
  some(24, (x) => { x[4] = x[4] === "United Kingdom" ? "united kingdom" : ` ${x[4]}`; });
  some(20, (x) => { x[3] = x[3].toUpperCase(); });
  some(17, (x) => { x[5] = ""; });
  some(12, (x) => { x[7] = "active"; });
  some(8, (x) => { x[1] = ""; });
  for (let i = 0; i < 11; i++) rows.push([...pick(rows)]);
  for (let i = 0; i < 6; i++) { const copy = [...pick(rows)]; copy[5] = String(Number(copy[5] || 3) + 2); rows.push(copy); }
  return { name: "Software subscriptions.csv", columns: ["Account ID", "Company", "Start Date", "Plan", "Country", "Seats", "MRR", "Status"], rows };
}

function marketing(): Dataset {
  const r = random(4242);
  const channels: [string, number, number][] = [["Search", 420, 3.4], ["Social", 310, 1.9], ["Email", 60, 9.5], ["Video", 520, 1.3], ["Affiliates", 180, 2.8]];
  const rows: string[][] = [];
  for (let week = 0; week < 104; week++)
    for (const [channel, spend, back] of channels) {
      const cost = spend * (0.6 + r() * 0.8) * (1 + week / 150);
      const clicks = Math.round(cost * (1.2 + r()));
      rows.push([iso(new Date(START + (week * 7 + 5) * DAY)), channel, cost.toFixed(2), String(clicks), String(Math.round(clicks * (0.02 + r() * 0.03))), (cost * back * (0.7 + r() * 0.6)).toFixed(2)]);
    }
  const some = (count: number, change: (row: string[]) => void) => { for (let i = 0; i < count; i++) change(rows[Math.floor(r() * rows.length)]); };
  some(16, (x) => { x[1] = x[1].toLowerCase(); });
  some(10, (x) => { x[3] = "n/a"; });
  some(8, (x) => { x[5] = ""; });
  return { name: "Marketing channels.csv", columns: ["Week Ending", "Channel", "Spend", "Clicks", "Conversions", "Revenue"], rows };
}

export const SAMPLES: Sample[] = [
  { id: "retail", title: "Homeware orders", about: "Two years of orders with mixed dates, repeated rows and typing slips", build: retail },
  { id: "subscriptions", title: "Software subscriptions", about: "Accounts, plans and monthly revenue with reused account IDs", build: subscriptions },
  { id: "marketing", title: "Marketing channels", about: "Weekly spend and revenue for five channels, nearly clean", build: marketing },
];
