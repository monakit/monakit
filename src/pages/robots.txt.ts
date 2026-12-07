import type { APIRoute } from "astro";

// Built once at deploy time, so serving it never runs a function. The sitemap
// URL comes from `site` (SITE_URL), so a site made from this template points
// crawlers at its own sitemap.
export const prerender = true;

export const GET: APIRoute = ({ site }) => {
  const sitemap = new URL("/sitemap-index.xml", site);
  const body = `User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${sitemap.href}
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
