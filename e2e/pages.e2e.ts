import type { Page } from "@playwright/test";
import { entryLinks, expect, test } from "./fixtures";

const sections = [
  { path: "/", title: /^Home \|/ },
  { path: "/blogs", heading: "Articles" },
  { path: "/cards", heading: /Cards/ },
  { path: "/slides", heading: /Slides/ },
  { path: "/doodles", heading: "Mona Pulse" },
  { path: "/courses", heading: /Courses/ },
  { path: "/creations", title: /^Creations/ },
  { path: "/search", heading: "Search" },
];

for (const section of sections) {
  test(`${section.path} renders with the site header`, async ({ page }) => {
    const response = await page.goto(section.path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("banner")).toBeVisible();
    if (section.title) await expect(page).toHaveTitle(section.title);
    if (section.heading) {
      await expect(
        page.getByRole("heading", { level: 1, name: section.heading }),
      ).toBeVisible();
    }
  });
}

// Every entry an index lists opens, so new content is checked too.
for (const section of ["blogs", "cards", "slides", "doodles", "courses"]) {
  test(`every entry listed on /${section} opens`, async ({ page }) => {
    const links = await entryLinks(page, section);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      const response = await page.goto(link);
      expect(response?.status(), link).toBe(200);
      expect(new URL(page.url()).pathname, link).toBe(link);
    }
  });
}

test("an unknown page shows the 404 page", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Page Not Found" }),
  ).toBeVisible();
});

test("an unknown entry redirects to the 404 page", async ({ page }) => {
  await page.goto("/blogs/no-such-post");
  await expect(page).toHaveURL(/\/404$/);
});

test("the RSS feed lists the articles", async ({ request }) => {
  const response = await request.get("/rss.xml");
  expect(response.ok()).toBe(true);
  const feed = await response.text();
  expect(feed).toContain("<rss");
  expect(feed).toMatch(/<item>[\s\S]*\/blogs\//);
});

// The og:image URL a page advertises, made relative to the site under test.
async function ogImagePath(page: Page, section: string) {
  const [entry] = await entryLinks(page, section);
  await page.goto(entry);
  const content = await page
    .locator('meta[property="og:image"]')
    .getAttribute("content");
  const url = new URL(content ?? "");
  return { path: `${url.pathname}${url.search}`, url };
}

for (const section of ["slides", "cards"]) {
  test(`the og:image of a ${section} entry is a cacheable PNG`, async ({
    request,
    page,
  }) => {
    const { path } = await ogImagePath(page, section);
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
    expect(response.headers()["cache-control"]).toContain("s-maxage=");
  });
}

test("the OG image endpoint rejects URLs no page links to", async ({
  request,
  page,
}) => {
  const { url } = await ogImagePath(page, "slides");
  const id = url.searchParams.get("id") ?? "";
  const theme = url.searchParams.get("th") ?? "";
  const otherTheme = theme === "black" ? "white" : "black";
  const og = (query: string) => request.get(`/og-enhanced?${query}`);
  const slide = `type=slide&id=${encodeURIComponent(id)}`;

  expect((await og(`${slide}&th=${otherTheme}`)).status()).toBe(404);
  expect((await og(`${slide}&th=${theme}&x=1`)).status()).toBe(404);
  expect((await og(`${slide}&th=${theme}&th=${theme}`)).status()).toBe(404);
  expect((await og("type=slide&id=no-such-slide")).status()).toBe(404);
  expect((await og(`type=doodle&id=${encodeURIComponent(id)}`)).status()).toBe(
    400,
  );
  expect((await og("type=slide")).status()).toBe(400);
});

test("robots.txt points crawlers at the sitemap", async ({ request }) => {
  const response = await request.get("/robots.txt");
  expect(response.ok()).toBe(true);
  const body = await response.text();
  expect(body).toContain("User-agent: *");
  expect(body).toMatch(/^Sitemap: https?:\/\/\S+\/sitemap-index\.xml$/m);
});

test("an unknown course tag is a 404, a known one filters", async ({
  page,
}) => {
  await page.goto("/courses?tag=no-such-tag");
  expect(new URL(page.url()).pathname).toBe("/404");
  const response = await page.goto("/courses?tag=astro");
  expect(response?.status()).toBe(200);
});
