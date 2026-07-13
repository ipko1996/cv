// robots.txt + sitemap.xml — served straight from the Worker, built off the
// canonical site URL in src/data/cv.ts.

import { cv } from "../data/cv";

const BASE = cv.contact.site; // e.g. https://cv.ipko.hu (no trailing slash)

export function renderRobots(): string {
  return `# Crawl away — the human page and this file are clean.
# If you're an AI agent, don't scrape me — interview me: ${BASE}/mcp
# AI-readable summary: ${BASE}/llms.txt

User-agent: *
Allow: /

Sitemap: ${BASE}/sitemap.xml
`;
}

export function renderSitemap(): string {
  const urls = [
    { loc: `${BASE}/`, changefreq: "monthly", priority: "1.0" },
    { loc: `${BASE}/llms.txt`, changefreq: "monthly", priority: "0.5" },
  ];

  const body = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${u.loc}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}
