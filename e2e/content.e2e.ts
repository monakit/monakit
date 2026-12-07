import { expect, test } from "./fixtures";

/**
 * Features of the rendered content, checked on the sample content that ships
 * with the repo. Replace the paths when that content changes.
 */
const ARTICLE_WITH_MERMAID = "/blogs/2025-08/groq-code-cli-internal";
const DECK = "/slides/2025-09/agents-md-101";
const DECK_WITH_MATH = "/slides/2025-12/quadratic-101";
const COURSE = "/courses/monakit-in-action";

test("an article draws its Mermaid blocks as diagrams", async ({ page }) => {
  await page.goto(ARTICLE_WITH_MERMAID);
  await expect(page.locator("article")).toBeVisible();
  await expect(page.locator(".mermaid svg").first()).toBeVisible();
});

test("an article links to the next article and to sharing", async ({
  page,
}) => {
  await page.goto(ARTICLE_WITH_MERMAID);
  await expect(
    page.locator('a[href^="https://x.com/intent/tweet"]'),
  ).toHaveCount(1);
  await expect(page.locator('main a[href^="/blogs/"]').first()).toBeVisible();
});

test("a deck starts reveal.js and moves with the arrow keys", async ({
  page,
}) => {
  await page.goto(DECK);
  const deck = page.locator(".reveal");
  await expect(deck).toHaveClass(/\bready\b/);
  const slides = page.locator(".reveal .slides > section");
  expect(await slides.count()).toBeGreaterThan(1);
  await expect(slides.first()).toHaveClass(/\bpresent\b/);

  await deck.click();
  await page.keyboard.press("ArrowRight");
  await expect(slides.nth(1)).toHaveClass(/\bpresent\b/);
  await page.keyboard.press("ArrowLeft");
  await expect(slides.first()).toHaveClass(/\bpresent\b/);
});

test("a deck typesets math and draws Mermaid", async ({ page }) => {
  await page.goto(DECK_WITH_MATH);
  await expect(page.locator(".reveal")).toHaveClass(/\bready\b/);
  await expect(
    page.locator(".reveal mjx-container, .reveal .katex").first(),
  ).toBeAttached();
  await expect(page.locator(".reveal .mermaid svg").first()).toBeAttached();
});

test("a course lists its chapters and opens the first", async ({ page }) => {
  await page.goto(COURSE);
  const chapters = page.locator(`main a[href^="${COURSE}/"]`);
  expect(await chapters.count()).toBeGreaterThan(0);
  const first = await chapters.first().getAttribute("href");
  await chapters.first().click();
  await expect(page).toHaveURL(new RegExp(`${first}$`));
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("a chapter moves to the previous chapter", async ({ page }) => {
  await page.goto(`${COURSE}/03-structure`);
  await page.getByRole("link", { name: /Previous/ }).click();
  await expect(page).toHaveURL(new RegExp(`${COURSE}/02-content-types$`));
});

test("an MDX chapter embeds a slide resource as a deck", async ({ page }) => {
  await page.goto(`${COURSE}/03-structure`);
  const embed = page.frameLocator(`iframe[src^="${COURSE}/slides/"]`);
  await expect(embed.locator(".reveal")).toHaveClass(/\bready\b/);
});

test("search finds content from the Pagefind index", async ({ page }) => {
  await page.goto("/search");
  const input = page.getByPlaceholder("Search for cards, blogs, and slides...");
  await input.fill("agents");
  const results = page.locator("#search-results h3 a");
  await expect(results.first()).toBeVisible();
  await results.first().click();
  await expect(page).not.toHaveURL(/\/search/);
});

test("search runs the query from the URL", async ({ page }) => {
  await page.goto("/search?q=agents");
  await expect(page.locator("#search-results h3 a").first()).toBeVisible();
});
