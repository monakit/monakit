import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { expect, test } from "./fixtures";

const DECK_ID = "2025-09/agents-md-101";

test("export:slide saves a deck as a PDF, one page per slide, links kept", async ({
  page,
  baseURL,
}, testInfo) => {
  test.setTimeout(180_000);

  // The number of leaf slides the deck has, as the script counts them.
  await page.goto(`/slides/${DECK_ID}`);
  await expect(page.locator(".reveal")).toHaveClass(/\bready\b/);
  const slides = await page
    .locator(".reveal .slides section:not(:has(section))")
    .count();
  expect(slides).toBeGreaterThan(1);

  // Run the script against the server the suite already uses.
  const out = testInfo.outputPath("deck.pdf");
  await promisify(execFile)(
    "pnpm",
    ["export:slide", DECK_ID, "--base", baseURL ?? "", "-o", out],
    { timeout: 170_000 },
  );

  const pdf = (await readFile(out)).toString("latin1");
  expect(pdf.startsWith("%PDF-")).toBe(true);
  expect(pdf.match(/\/Type\s*\/Page(?!s)/g)).toHaveLength(slides);
  // The deck's external links stay clickable in the PDF.
  expect(pdf).toContain("(https://agents.md/)");
  expect(pdf).toContain("(https://llmstxt.org/)");
});
