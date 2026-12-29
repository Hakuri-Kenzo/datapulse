import Link from "next/link";
import { CleanDemo } from "@/components/clean-demo";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { ButtonLink } from "@/components/ui/button";

const checks = [
  ["Repeated rows", "Exact copies, reused IDs, and the same record entered twice with different spacing or capitals."],
  ["Mixed dates", "05/03/2026, 5 Mar 2026 and 2026-03-05 in one column, plus dates that do not exist."],
  ["Split categories", "North, north and NORTH counted as three regions."],
  ["Numbers stored as text", "$1,240.00, (450) and TBC in a column you need to add up."],
  ["Blanks and stand-ins", "Empty cells, N/A, null and dashes, counted per column."],
  ["Unusual values", "Amounts far outside the normal range, flagged for you to judge."],
];

export default function HomePage() {
  return (
    <>
      <header className="mx-auto flex h-18 max-w-7xl items-center justify-between px-5 md:px-8">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <ButtonLink href="/app/" small>Open DataPulse</ButtonLink>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-7xl px-5 md:px-8">
        <section className="pt-10 md:pt-16">
          <h1 className="max-w-4xl text-[clamp(2.4rem,6vw,4.6rem)] font-semibold leading-[1.02] tracking-[-0.045em]">Find what is wrong with your spreadsheet, then see what it says</h1>
          <p className="mt-6 max-w-2xl text-lg text-muted">Open a CSV and DataPulse lists every duplicate, blank and mismatched format, fixes the safe ones in one press, and charts what is left. The file stays in your browser.</p>
        </section>
        <CleanDemo />
        <section className="pt-20">
          <h2 className="max-w-xl text-3xl md:text-4xl">What it looks for</h2>
          <dl className="mt-8 grid border-l border-t border-line sm:grid-cols-2 lg:grid-cols-3">
            {checks.map(([name, text]) => (
              <div key={name} className="border-b border-r border-line p-5">
                <dt className="font-semibold">{name}</dt>
                <dd className="mt-1.5 text-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="mt-20 flex flex-wrap items-center justify-between gap-6 bg-accent p-7 text-on-accent md:p-10">
          <h2 className="max-w-xl text-3xl">Try it on 1,213 messy orders, or bring your own file</h2>
          <Link href="/app/" className="inline-flex min-h-12 items-center rounded-control bg-surface px-6 font-semibold text-ink hover:opacity-90">Open DataPulse</Link>
        </section>
      </main>
      <footer className="mx-auto mt-16 flex max-w-7xl flex-wrap justify-between gap-4 px-5 py-8 text-muted md:px-8">
        <p>A portfolio demonstration. The sample files are generated and contain no real people or sales.</p>
        <a className="underline underline-offset-4 hover:text-ink" href="https://github.com/Hakuri-Kenzo/datapulse">Source code</a>
      </footer>
    </>
  );
}
