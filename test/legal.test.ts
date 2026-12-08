import { describe, it, expect } from "vitest";
import app from "../src/index";
import { cv } from "../src/data/cv";
import { INJECTION_MARKER } from "../src/render/html";
import { TOAST_TEXT } from "../src/render/surveillance";

const CHROME = {
  "user-agent":
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
  accept: "text/html",
  "sec-fetch-mode": "navigate",
};
const GOOGLEBOT = { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" };

const footerOf = (html: string) => html.slice(html.lastIndexOf("<footer"));

describe.each(["/privacy", "/imprint"])("GET %s", (path) => {
  it("serves a clean English HTML page with the contact address", async () => {
    const res = await app.request(path);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const body = await res.text();
    expect(body).toContain('<html lang="en">');
    expect(body).toContain(`mailto:${cv.contact.email}`);
    expect(body).toContain(`<link rel="canonical" href="https://cv.ipko.hu${path}">`);
    expect(body.toLowerCase()).not.toContain(INJECTION_MARKER);
    expect(body).not.toContain(TOAST_TEXT);
    expect(body).not.toContain("<script");
  });
});

describe("privacy notice", () => {
  it("covers what the site actually does", async () => {
    const body = await (await app.request("/privacy")).text();
    expect(body).toContain("no cookies");
    expect(body).toContain('href="/stats"'); // the anonymous counter
    expect(body).toContain("<code>/mcp</code>"); // the rate limit by IP
    expect(body).toContain("Cloudflare");
    expect(body).toContain("NAIH");
  });
});

describe("imprint", () => {
  it("names the host and points to the business details on ipko.hu", async () => {
    const body = await (await app.request("/imprint")).text();
    expect(body).toContain("Cloudflare, Inc.");
    expect(body).toContain('href="https://ipko.hu/imprint/"');
  });
});

describe("footer links on every HTML page", () => {
  const pages: [string, Record<string, string>][] = [
    ["/", CHROME],
    ["/", GOOGLEBOT],
    ["/guide", {}],
    ["/stats", {}],
    ["/privacy", {}],
    ["/imprint", {}],
  ];

  it.each(pages)("%s links ipko.hu, the privacy notice and the imprint", async (path, headers) => {
    const res = await app.request(path, { headers });
    expect(res.headers.get("content-type")).toContain("text/html");
    const footer = footerOf(await res.text());
    expect(footer).toContain('href="https://ipko.hu/"');
    expect(footer).toContain('href="/privacy"');
    expect(footer).toContain('href="/imprint"');
  });
});
