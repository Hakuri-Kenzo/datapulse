# DataPulse

A workbook-style analytics dashboard that checks a CSV for problems, fixes the safe ones, and charts the result.

**Live demo:** https://datapulse-sooty.vercel.app

This is a portfolio project. The three sample files are generated and contain no real people or sales. **Files are processed in the browser and never uploaded**, so there is no backend.

## Features

- CSV, TSV and semicolon files up to 10 MB and 50,000 rows, including files saved by older Excel versions
- Finds exact duplicates, reused IDs, near-duplicates, blanks, mixed and impossible dates, split spellings, stray spaces, text in number columns, broken emails, negatives and outliers
- One-press safe cleaning, individual fixes, cell editing and undo
- A quality score that means something plain: the share of rows with nothing wrong
- Overview with period comparison, a pivot table with sum, average and count, and a sortable data grid
- Exports: a five-sheet Excel workbook, cleaned CSV, a list of things to check, and a printable report
- Light and dark modes, with chart colours checked for colour-blind readers in both

## Stack

Next.js 16 (App Router, static export), TypeScript, Tailwind CSS 4, Recharts, Papa Parse, fflate, Framer Motion, Lucide, Playwright, Node test runner.

## Run it locally

Needs Node.js 20.9 or later.

```zsh
git clone https://github.com/Hakuri-Kenzo/datapulse.git
cd datapulse
npm install
npm run dev
```

Open http://localhost:3000. No environment variables are needed: the demo keeps its data in your browser.

On a laptop with 8 GB of memory, run one project's dev server at a time.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run check` | Lint, type check and production build |
| `npm run preview` | Serve the finished build from `out/` |
| `npm test` | Browser tests against the build (first time: `npx playwright install chromium`) |

## How it is organised

```
src/engine       parsing, checks, fixes, metrics, Excel writer (no React)
src/components   interface, with one file per sheet in sheets/
src/lib          workspace state, files, theme
tests/unit       engine tests
tests            browser tests
```

The engine is plain TypeScript with no interface code, so it can be tested directly: `npm run test:unit`. Fixes never change their input, which makes undo a matter of keeping the previous table. The Excel export is written by hand in about 80 lines, because an .xlsx file is a zip of XML and a full library would have been the largest thing on the page.

## Deploy

The build is a folder of static files (`out/`), so any static host works.

- **Vercel (used for the live demo):** import the repository. `vercel.json` sets the framework and security headers. Every push to `main` redeploys.
- **Netlify:** build command `npm run build`, publish directory `out`.
- **Cloudflare Pages:** build command `npm run build`, output directory `out`.
- **GitHub Pages:** set `NEXT_PUBLIC_BASE_PATH=/datapulse` when building, then publish `out`.

Vercel's free Hobby plan is for personal, non-commercial use. A site built for a paying client needs a paid Vercel plan or another host.

## Limits of the demo

- Excel files must be saved as CSV before opening. Exporting to Excel works directly.
- Dates such as 05/03/2026 are ambiguous. The app looks for a value that settles it and otherwise reads the day first, and says which it used.
- Totals do not assume a currency.
- Very large tables stay in memory only, so reloading the page returns to the sample.

## Look after it

- Update packages monthly with `npm outdated` and `npm update`, then run `npm run check && npm test`.
- Keep TypeScript on 6.0 until `eslint-config-next` supports 7.
- To add a check, extend `src/engine/analyse.ts`, add its fix to `src/engine/fix.ts`, and cover both in `tests/unit/engine.test.ts`.
