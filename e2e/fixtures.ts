import { test as base, expect, type Page } from "@playwright/test";

/**
 * Every test fails on an uncaught error in the page: a broken island or a
 * script that throws is a regression even when the page still renders.
 */
export const test = base.extend<{ pageErrors: Error[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: Error[] = [];
      page.on("pageerror", (error) => errors.push(error));
      await use(errors);
      expect(errors, "uncaught errors in the page").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** The detail-page links an index page lists, e.g. `/blogs/2025-08/foo`. */
export async function entryLinks(page: Page, section: string) {
  await page.goto(`/${section}`);
  const hrefs = await page
    .locator(`main a[href^="/${section}/"]`)
    .evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""));
  return [...new Set(hrefs)].filter((href) => !/\/page\/\d+$/.test(href));
}
