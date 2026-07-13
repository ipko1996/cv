// cv.ipko.hu — one Hono app on Cloudflare Workers.
//
// Phase 1: the real flex — an MCP server on `ALL /mcp` that lets an agent
// interview Bálint. Content negotiation, the injection joke, and the pretty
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

type Bindings = {
  // Native Cloudflare rate limiting binding, configured via [[ratelimits]] in
  // wrangler.toml. Optional so the app still runs where it isn't provided
  // (plain `app.request()` in tests, or an unconfigured environment).
  MCP_RATE_LIMITER?: RateLimit;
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
      return c.text("Rate limit exceeded — slow down and try again shortly.\n", 429);
    }
  }
  return next();
});

// Stateless MCP: a fresh server + transport per request. This is the
// recommended shape for serverless / Workers isolates — no session state to
// carry, and `StreamableHTTPTransport()` with no options is stateless by
// default (no sessionIdGenerator).
app.all("/mcp", async (c) => {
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
app.get("/", (c) => {
  c.header("Vary", "Accept, User-Agent, Sec-Fetch-Mode");
  switch (classify(c.req.raw)) {
    case "human": {
      // Server-known bits for the surveillance gag. `cf` is only populated in
      // the real Cloudflare runtime; locally/tests these are undefined and the
      // panel falls back gracefully.
      const cf = (c.req.raw as { cf?: IncomingRequestCfProperties }).cf;
      const visitor = {
        ip: c.req.header("cf-connecting-ip"),
        city: cf?.city,
        region: cf?.region,
        country: cf?.country,
        timezone: cf?.timezone,
        isp: cf?.asOrganization,
      };
      // The response now reflects the visitor's own IP/geo — never cache it.
      c.header("Cache-Control", "no-store");
      return c.html(renderHtml({ visitor }));
    }
    case "crawler":
      return c.html(renderHtml({ injection: false }));
    default:
      return c.text(renderText());
  }
});

// /llms.txt — same clean content for everyone; points AI agents at /mcp.
app.get("/llms.txt", (c) => c.text(renderLlmsTxt()));

// SEO plumbing.
app.get("/robots.txt", (c) => c.text(renderRobots()));
app.get("/sitemap.xml", (c) => {
  c.header("Content-Type", "application/xml; charset=UTF-8");
  return c.body(renderSitemap());
});

// Human guide — what the site does, MCP setup, FAQ.
app.get("/guide", (c) => c.html(renderGuide()));

export default app;
