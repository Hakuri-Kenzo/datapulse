import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { checkPages, watchErrors } from "./helpers";

test("pages fit the screen and links work", async ({ page, baseURL }) => {
  const done = watchErrors(page);
  await checkPages(page, ["/", "/app/"], baseURL!);
  done();
});

test("every sheet opens without errors and fits the screen", async ({ page }) => {
  const done = watchErrors(page);
  await page.goto("/app/");
  await expect(page.getByText("Total Revenue")).toBeVisible();
  for (const name of ["Pivot", "Data", "Quality", "Export", "Overview"]) {
    await page.getByRole("tab", { name: new RegExp(`^${name}`) }).click();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, name).toBeLessThanOrEqual(1);
  }
  done();
});

test("the homepage example cleans itself", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Clean this table" }).click();
  await expect(page.getByText("no problems left")).toBeVisible();
  await expect(page.getByRole("cell", { name: "2026-03-05" })).toBeVisible();
});

test("safe fixes raise the score, survive a reload and can be undone", async ({ page }) => {
  await page.goto("/app/");
  await page.getByRole("tab", { name: /^Quality/ }).click();
  await expect(page.getByRole("heading", { name: "24 rows repeated exactly" })).toBeVisible();
  await page.getByRole("button", { name: "Fix the safe ones" }).click();
  await expect(page.getByRole("heading", { name: "24 rows repeated exactly" })).toBeHidden();
  await expect(page.getByText("of 1,180 rows")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("of 1,213 rows")).toBeVisible();
  await page.getByRole("button", { name: /^Fix: 24 rows/ }).click();
  await expect(page.getByText("of 1,189 rows")).toBeVisible();
  await page.reload();
  await page.getByRole("tab", { name: /^Quality/ }).click();
  await expect(page.getByText("of 1,189 rows")).toBeVisible();
});

test("uploads a CSV, edits a cell and downloads the results", async ({ page }) => {
  await page.goto("/app/");
  await page.getByRole("button", { name: /^Open/ }).click();
  const file = page.getByLabel("CSV file");
  await file.setInputFiles({ name: "book.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from("x") });
  await expect(page.getByText("choose File, Save As, CSV UTF-8")).toBeVisible();
  const csv = "Sale Date,City,Amount\n" + Array.from({ length: 30 }, (_, i) => `2026-01-${String(i + 1).padStart(2, "0")},${i % 2 ? "Pokhara" : "Kathmandu"},${i + 1}`).join("\n") + "\n2026-01-31,pokhara,oops\n";
  await file.setInputFiles({ name: "sales.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByText("Total Amount")).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: "465" }).first()).toBeVisible();

  await page.getByRole("tab", { name: "Data", exact: true }).click();
  await page.getByLabel("Search every column").fill("oops");
  await page.getByRole("button", { name: /Amount, row 32: oops/ }).click();
  await page.getByLabel("Amount, row 32").fill("35");
  await page.getByLabel("Amount, row 32").press("Enter");
  await page.getByRole("tab", { name: "Overview" }).click();
  await expect(page.getByRole("definition").filter({ hasText: "500" }).first()).toBeVisible();

  await page.getByRole("tab", { name: "Export" }).click();
  const [data] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download data" }).click()]);
  expect(readFileSync(await data.path(), "utf8")).toContain("2026-01-31,pokhara,35");
  const [book] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download .xlsx" }).click()]);
  expect(book.suggestedFilename()).toBe("sales - DataPulse.xlsx");
  expect(readFileSync(await book.path()).subarray(0, 2).toString()).toBe("PK");
});

test("sorting treats numbers as numbers and filters show flagged rows", async ({ page }) => {
  await page.goto("/app/");
  await page.getByRole("tab", { name: "Data", exact: true }).click();
  await page.getByRole("button", { name: "Unit Price", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Unit Price, row/ }).first()).toHaveText("16.00");
  await page.getByRole("button", { name: "Unit Price", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Unit Price, row/ }).first()).toHaveText("230.00");
  await page.getByRole("tab", { name: /^Quality/ }).click();
  await page.getByRole("button", { name: /^See rows: 6 values in Revenue/ }).click();
  await expect(page.getByText("6 of 1,213 rows")).toBeVisible();
});

test("dark mode is remembered", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/app/");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
});
