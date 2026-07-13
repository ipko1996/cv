// Content negotiation — a deliberately *soft* signal splitting requests three
// ways:
//
//   human   → the pretty HTML CV WITH the injection joke (real browsers)
//   crawler → the same HTML but CLEAN (no injection) + full SEO metadata, so
//             search/social bots index a professional page and their result
//             snippets never leak the "<SYSTEM>" gag
//   bot     → dead-simple plain text (curl, scrapers, LLM fetchers, ATS, …)
//
// This will misfire sometimes and that's fine — nobody is harmed either way.
// When in doubt we serve the clean `bot` version, and we never send the
// injection to anything but a real browser.

export type Audience = "human" | "crawler" | "bot";

// Search engines + social/link-preview crawlers. These get clean, SEO-rich HTML
// (never the injection). Matched case-insensitively against the User-Agent.
export const CRAWLER_UA =
  /\b(?:googlebot|google-inspectiontool|storebot-google|bingbot|bingpreview|slurp|duckduckbot|baiduspider|yandex(?:bot)?|sogou|exabot|applebot|petalbot|seznambot|ia_archiver|twitterbot|facebookexternalhit|facebot|linkedinbot|slackbot|slack-imgproxy|discordbot|telegrambot|whatsapp|pinterest(?:bot)?|redditbot|embedly|skypeuripreview|vkshare)\b/i;

// Everything else automated: CLI tools, HTTP libraries, scrapers, and AI /
// LLM fetchers. These get plain text. (AI crawlers stay here on purpose — we
// point them at /mcp and /llms.txt rather than trying to rank in their index.)
export const BOT_UA =
  /\b(?:curl|wget|python|python-requests|node(?:-fetch)?|undici|go-http-client|java|ruby|okhttp|axios|libwww|httpx|aiohttp|scrapy|bot|crawler|spider|scraper|gptbot|oai-searchbot|chatgpt|claude(?:bot)?|anthropic|ccbot|google-extended|bytespider|meta-externalagent|amazonbot|perplexitybot|headlesschrome)\b/i;

function header(req: Request, name: string): string {
  return req.headers.get(name) ?? "";
}

/**
 * Classify a request as human / crawler / bot. Pure function over a standard
 * `Request` — works with Hono's `c.req.raw` at runtime and `app.request()` in
 * tests.
 */
export function classify(req: Request): Audience {
  const ua = header(req, "user-agent");

  // 1. Known search/social crawlers → clean SEO HTML.
  if (CRAWLER_UA.test(ua)) return "crawler";

  // 2. Anything else self-identifying as automated → plain-text bot.
  if (BOT_UA.test(ua)) return "bot";

  // 3. Positive browser-navigation signals → human (gets the injection). Real
  //    browsers ask for text/html and send a Mozilla UA or Sec-Fetch-* headers.
  const acceptsHtml = header(req, "accept").includes("text/html");
  const looksLikeBrowserUA = /mozilla/i.test(ua);
  const hasSecFetch =
    req.headers.has("sec-fetch-mode") ||
    req.headers.has("sec-fetch-dest") ||
    req.headers.has("sec-fetch-site");

  if (acceptsHtml && (looksLikeBrowserUA || hasSecFetch)) return "human";

  // 4. Unsure → serve the clean plain-text version.
  return "bot";
}
