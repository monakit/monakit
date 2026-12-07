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

test("the OG image endpoint returns a PNG", async ({ request, page }) => {
  const [slide] = await entryLinks(page, "slides");
  const id = slide.replace("/slides/", "");
  const response = await request.get(
    `/og-enhanced?type=slide&id=${encodeURIComponent(id)}&th=black`,
  );
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("image/png");
});
