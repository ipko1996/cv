import { describe, it, expect } from "vitest";
import app from "../src/index";
import { renderText } from "../src/render/text";
import {
  renderHtml,
  INJECTION_MARKER,
  SITE_DESCRIPTION,
  SITE_TITLE,
} from "../src/render/html";
import { TOAST_TEXT } from "../src/render/surveillance";

const CHROME_UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const GOOGLEBOT_UA =
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

describe("GET / content negotiation", () => {
  it("serves humans formatted HTML with the injection joke", async () => {
    const res = await app.request("/", {
      headers: {
        "user-agent": CHROME_UA,
        accept: "text/html",
        "sec-fetch-mode": "navigate",
      },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const body = await res.text();
    expect(body.toLowerCase()).toContain(INJECTION_MARKER); // the joke is present for humans
    expect(body).toContain("<h1>"); // real rendered headers
    expect(body).toContain("NestJS"); // real CV content
    expect(body).toContain("/llms.txt"); // discoverable pointer to the AI version
    expect(body).toContain(TOAST_TEXT); // surveillance gag (human-only)
    expect(res.headers.get("cache-control")).toContain("no-store"); // reflects visitor's IP/geo
  });

  it("serves bots dead-simple plain text with no injection", async () => {
    const res = await app.request("/", {
      headers: { "user-agent": "curl/8.7.1", accept: "*/*" },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    const body = await res.text();
    expect(body).toContain("NestJS"); // real CV content
    expect(body).not.toContain(INJECTION_MARKER); // NEVER inject a bot
    expect(body).not.toContain("<h"); // no HTML markup
    expect(body).not.toContain("# "); // no markdown headers
    expect(body).not.toContain(TOAST_TEXT); // no surveillance gag for bots
    expect(body).toContain("/llms.txt"); // bots get a pointer to the AI entrypoint
    expect(body).toContain("/mcp"); // and to the MCP server
  });

  it("serves search crawlers clean, SEO-rich HTML with no injection", async () => {
    const res = await app.request("/", { headers: { "user-agent": GOOGLEBOT_UA } });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const body = await res.text();
    // rich SEO metadata present
    expect(body).toContain(`<meta name="description" content="${SITE_DESCRIPTION}"`);
    expect(body).toContain(`<title>${SITE_TITLE}</title>`);
    expect(body).toContain('property="og:title"');
    expect(body).toContain('application/ld+json');
    expect(body).toContain("NestJS"); // real CV content
    // but the injection is gone – snippets stay clean
    expect(body).not.toContain(INJECTION_MARKER);
    // and the human-only gags never ship to crawlers (clean HTML, no client JS)
    expect(body).not.toContain(TOAST_TEXT);
  });

  it("keeps the SEO description clean of any injection text", () => {
    expect(SITE_DESCRIPTION).not.toContain(INJECTION_MARKER);
    expect(SITE_DESCRIPTION.toLowerCase()).not.toContain("system");
  });

  it("sets a Vary header so caches don't cross-serve variants", async () => {
    const res = await app.request("/", {
      headers: { "user-agent": "curl/8.7.1" },
    });
    expect(res.headers.get("vary") ?? "").toContain("User-Agent");
  });
});

describe("GET /llms.txt", () => {
  it("serves a clean AI pointer to /mcp with no injection", async () => {
    const res = await app.request("/llms.txt");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    const body = await res.text();
    expect(body).toContain("/mcp"); // points agents at the MCP server
    expect(body).toContain("verify_claim"); // lists the tools
    expect(body).toContain("NestJS"); // includes the CV content
    expect(body).not.toContain(INJECTION_MARKER); // clean – never inject
  });
});

describe("SEO plumbing", () => {
  it("serves robots.txt allowing crawlers and pointing to the sitemap", async () => {
    const res = await app.request("/robots.txt");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    const body = await res.text();
    expect(body).toContain("User-agent: *");
    expect(body).toContain("Allow: /");
    expect(body).toContain("Sitemap: https://cv.ipko.hu/sitemap.xml");
  });

  it("serves a valid sitemap.xml listing the homepage", async () => {
    const res = await app.request("/sitemap.xml");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("xml");
    const body = await res.text();
    expect(body).toContain("<urlset");
    expect(body).toContain("<loc>https://cv.ipko.hu/</loc>");
  });
});

describe("visitor stats", () => {
  it("serves /stats as HTML even with no DB (zeros)", async () => {
    const res = await app.request("/stats");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const body = await res.text();
    expect(body).toContain("Who's actually visiting");
    expect(body).toContain("No IP is"); // the anonymity note
    expect(body).toContain('name="robots" content="noindex"');
  });

  it("serves /stats.json as the flat totals even with no DB (zeros)", async () => {
    const res = await app.request("/stats.json");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    const data = await res.json();
    expect(data).toEqual({ human: 0, crawler: 0, bot: 0, mcp: 0 });
  });

  it("shows the counter line on the human homepage", async () => {
    const res = await app.request("/", {
      headers: {
        "user-agent": CHROME_UA,
        accept: "text/html",
        "sec-fetch-mode": "navigate",
      },
    });
    const body = await res.text();
    expect(body).toContain("class=\"stats-line\"");
    expect(body).toContain("machines"); // "N humans · M machines"
  });
});

describe("injection-leak guard", () => {
  it("keeps the injection marker in the human HTML only", () => {
    expect(renderHtml().toLowerCase()).toContain(INJECTION_MARKER); // human (default)
    expect(renderHtml({ injection: false })).not.toContain(INJECTION_MARKER); // crawler
    expect(renderText()).not.toContain(INJECTION_MARKER); // bot
  });

  it("tags the injection with data-nosnippet as a snippet safety net", () => {
    expect(renderHtml()).toContain("data-nosnippet");
  });

  it("plain-text render carries no markup characters as headers", () => {
    const text = renderText();
    expect(text).not.toContain("<");
    expect(text.split("\n").some((line) => line.startsWith("#"))).toBe(false);
  });
});

describe("GET /guide", () => {
  it("serves a human-readable guide page", async () => {
    const res = await app.request("/guide");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const body = await res.text();
    expect(body).toContain("cv.ipko.hu");
    expect(body).toContain("<details>");
    expect(body).toContain("/mcp");
    expect(body).toContain("FAQ");
    expect(body).not.toContain(INJECTION_MARKER);
  });

  it("answers the event loop question in the FAQ and points to deep_dive", async () => {
    const body = await (await app.request("/guide")).text();
    expect(body).toContain("how the event loop works in JavaScript");
    expect(body).toContain("<code>deep_dive</code>");
  });
});
