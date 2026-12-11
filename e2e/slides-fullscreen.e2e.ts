import type { Frame, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const DECK = "/slides/2025-09/agents-md-101";
const CHAPTER_WITH_EMBED = "/courses/monakit-in-action/03-structure";

const fullscreenClass = (target: Page | Frame) =>
  target.evaluate(() => document.fullscreenElement?.className ?? null);

test("a deck goes fullscreen from its button and comes back", async ({
  page,
}) => {
  await page.goto(DECK);
  await expect(page.locator(".reveal")).toHaveClass(/\bready\b/);

  await page.getByRole("button", { name: "Enter fullscreen" }).click();
  await expect.poll(() => fullscreenClass(page)).toBe("mona-slide-frame");
  // The deck fills the screen, and the button stays to exit.
  const viewport = page.viewportSize();
  const box = await page.locator(".mona-slide-frame").boundingBox();
  expect(box?.width).toBe(viewport?.width);
  expect(box?.height).toBe(viewport?.height);

  await page.getByRole("button", { name: "Exit fullscreen" }).click();
  await expect.poll(() => fullscreenClass(page)).toBeNull();
  await expect(
    page.getByRole("button", { name: "Enter fullscreen" }),
  ).toBeVisible();
});

test("F toggles fullscreen, and keeps the slide", async ({ page }) => {
  await page.goto(DECK);
  const deck = page.locator(".reveal");
  await expect(deck).toHaveClass(/\bready\b/);
  await deck.click();
  await page.keyboard.press("ArrowRight");
  const slides = page.locator(".reveal .slides > section");
  await expect(slides.nth(1)).toHaveClass(/\bpresent\b/);

  await page.keyboard.press("f");
  await expect.poll(() => fullscreenClass(page)).toBe("mona-slide-frame");
  await expect(slides.nth(1)).toHaveClass(/\bpresent\b/);
  await page.keyboard.press("ArrowRight");
  await expect(slides.nth(2)).toHaveClass(/\bpresent\b/);

  await page.keyboard.press("f");
  await expect.poll(() => fullscreenClass(page)).toBeNull();
});

test("a slide embedded in a chapter goes fullscreen", async ({ page }) => {
  await page.goto(CHAPTER_WITH_EMBED);
  const iframe = page.locator('iframe[src*="/slides/"]');
  const embed = iframe.contentFrame();
  await expect(embed.locator(".reveal")).toHaveClass(/\bready\b/);
  await embed.getByRole("button", { name: "Enter fullscreen" }).click();
  const frame = await (await iframe.elementHandle())?.contentFrame();
  if (!frame) throw new Error("no embedded frame");
  await expect.poll(() => fullscreenClass(frame)).toBe("mona-slide-frame");
});

test("slide thumbnails have no fullscreen button", async ({ page }) => {
  await page.goto("/slides");
  await expect(page.locator(".slide-preview .reveal").first()).toBeAttached();
  await expect(page.locator(".mona-slide-fullscreen")).toHaveCount(0);
});

test("an image zooms in fullscreen, at full size", async ({ page }) => {
  await page.goto(DECK);
  const deck = page.locator(".reveal");
  await expect(deck).toHaveClass(/\bready\b/);
  const index = await page
    .locator(".reveal .slides > section")
    .evaluateAll((sections) =>
      sections.findIndex((s) => s.querySelector("img")),
    );
  expect(index).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Enter fullscreen" }).click();
  await expect.poll(() => fullscreenClass(page)).toBe("mona-slide-frame");
  await page.keyboard.press("g");
  await page.keyboard.type(String(index + 1));
  await page.keyboard.press("Enter");
  const image = page.locator(".reveal .slides section.present img");
  await expect(image).toBeVisible();
  await image.click();

  // The dialog opens inside the fullscreen frame, or the browser hides it.
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(
    await dialog.evaluate((el) => !!document.fullscreenElement?.contains(el)),
  ).toBe(true);
  // The slide page's image rules must not shrink the zoomed image.
  const zoomed = await dialog.locator("img").boundingBox();
  const viewport = page.viewportSize();
  expect(zoomed?.height).toBeGreaterThan((viewport?.height ?? 0) * 0.8);

  await dialog.locator("img").click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => fullscreenClass(page)).toBe("mona-slide-frame");
});
