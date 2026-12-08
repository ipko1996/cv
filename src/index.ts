// cv.ipko.hu – one Hono app on Cloudflare Workers.
//
// Phase 1: the real flex – an MCP server on `ALL /mcp` that lets an agent
// interview me. Content negotiation, the injection joke, and the pretty
// HTML CV land in Phases 2–3; for now `GET /` is a plain pointer.

import { Hono } from "hono";
import { cors } from "hono/cors";
import { StreamableHTTPTransport } from "@hono/mcp";
import { buildServer } from "./mcp/server";
import { classify } from "./lib/negotiate";
import { renderHtml } from "./render/html";
import { renderText } from "./render/text";
import { renderLlmsTxt } from "./render/llms";
import { renderRobots, renderSitemap } from "./render/seo";
import { renderGuide } from "./render/guide";
import { recordHit, readTotals, isMcpInitialize } from "./lib/stats";
import { renderStatsPage } from "./render/stats";
import { renderPrivacy, renderImprint, PRIVACY_PATH, IMPRINT_PATH } from "./render/legal";

type Bindings = {
  // Native Cloudflare rate limiting binding, configured via [[ratelimits]] in
  // wrangler.toml. Optional so the app still runs where it isn't provided
  // (plain `app.request()` in tests, or an unconfigured environment).
  MCP_RATE_LIMITER?: RateLimit;
  // D1 database for anonymous, aggregate-only visitor stats. Optional — without
  // it, counting no-ops and stats read as zeros.
  DB?: D1Database;
};

const app = new Hono<{ Bindings: Bindings }>();

// Browser-based MCP clients (e.g. the MCP Inspector in "Direct" mode) fire a
// CORS preflight `OPTIONS /mcp` and need the response headers exposed. The MCP
// transport itself doesn't handle OPTIONS, so this middleware answers the
// preflight and exposes `mcp-session-id`.
app.use(
  "/mcp",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowHeaders: [
      "Content-Type",
      "Accept",
      "Authorization",
      "mcp-session-id",
      "mcp-protocol-version",
      "last-event-id",
    ],
    exposeHeaders: ["mcp-session-id"],
  }),
);

// Rate-limit /mcp with Cloudflare's native limiter. Registered AFTER cors so the
// OPTIONS preflight (handled by cors) isn't counted. No-ops gracefully where the
// binding isn't present (tests / unconfigured env), so those paths run freely.
app.use("/mcp", async (c, next) => {
  const limiter = c.env?.MCP_RATE_LIMITER;
  if (limiter) {
    const key = c.req.header("cf-connecting-ip") ?? "global";
    const { success } = await limiter.limit({ key });
    if (!success) {
      return c.text("Rate limit exceeded – slow down and try again shortly.\n", 429);
    }
  }
  return next();
});

// Stateless MCP: a fresh server + transport per request. This is the
// recommended shape for serverless / Workers isolates – no session state to
// carry, and `StreamableHTTPTransport()` with no options is stateless by
// default (no sessionIdGenerator).
app.all("/mcp", async (c) => {
  // Anonymous count of MCP connections: +1 to the `mcp` bucket when a client
  // opens one (`initialize`). Reads a copy of the body, so the transport still
  // gets the original; fire-and-forget, and no-ops without a DB.
  const db = c.env?.DB;
  if (db && c.req.method === "POST") {
    const counting = c.req.raw
      .clone()
      .json()
      .then((msg) => (isMcpInitialize(msg) ? recordHit(db, "mcp") : undefined))
      .catch(() => undefined); // not JSON: the transport answers with an error
    try {
      c.executionCtx.waitUntil(counting);
    } catch {
      // executionCtx isn't available in some contexts (e.g. tests) — ignore.
    }
  }

  const server = buildServer();
  const transport = new StreamableHTTPTransport();
  await server.connect(transport);
  return transport.handleRequest(c);
});

// Content negotiation (soft signal), three ways:
//   human   → pretty HTML CV WITH the injection joke
//   crawler → clean, SEO-rich HTML (no injection) so search snippets stay pro
//   bot     → dead-simple plain text
// Vary so caches don't cross-serve the variants.
app.get("/", async (c) => {
  c.header("Vary", "Accept, User-Agent, Sec-Fetch-Mode");

  // `cf` is only populated in the real Cloudflare runtime; locally/tests it's
  // undefined and everything falls back gracefully.
  const cf = (c.req.raw as { cf?: IncomingRequestCfProperties }).cf;
  const audience = classify(c.req.raw);

  // Anonymous count: +1 to the audience bucket. Fire-and-forget so it never
  // blocks the response, and no-ops without a DB binding.
  if (c.env?.DB) {
    try {
      c.executionCtx.waitUntil(recordHit(c.env.DB, audience));
    } catch {
      // executionCtx isn't available in some contexts (e.g. tests) — ignore.
    }
  }

  switch (audience) {
    case "human": {
      const visitor = {
        ip: c.req.header("cf-connecting-ip"),
        city: cf?.city,
        region: cf?.region,
        country: cf?.country,
        timezone: cf?.timezone,
        isp: cf?.asOrganization,
      };
      const stats = await readTotals(c.env?.DB);
      // The response reflects the visitor's own IP/geo – never cache it.
      c.header("Cache-Control", "no-store");
      return c.html(renderHtml({ visitor, stats }));
    }
    case "crawler":
      return c.html(renderHtml({ injection: false }));
    default:
      return c.text(renderText());
  }
});

// /llms.txt – same clean content for everyone; points AI agents at /mcp.
app.get("/llms.txt", (c) => c.text(renderLlmsTxt()));

// SEO plumbing.
app.get("/robots.txt", (c) => c.text(renderRobots()));
app.get("/sitemap.xml", (c) => {
  c.header("Content-Type", "application/xml; charset=UTF-8");
  return c.body(renderSitemap());
});

// Human guide – what the site does, MCP setup, FAQ.
app.get("/guide", (c) => c.html(renderGuide()));

// Public, anonymous visitor counter (human vs bot). Not counted itself.
app.get("/stats", async (c) => c.html(renderStatsPage(await readTotals(c.env?.DB))));
app.get("/stats.json", async (c) => c.json(await readTotals(c.env?.DB)));

// Privacy notice and imprint, linked from the footer of every HTML page.
app.get(PRIVACY_PATH, (c) => c.html(renderPrivacy()));
app.get(IMPRINT_PATH, (c) => c.html(renderImprint()));

export default app;
