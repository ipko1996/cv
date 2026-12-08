# cv.ipko.hu

A CV that's honest about who's reading it. One [Hono](https://hono.dev) app on
Cloudflare Workers serving a formatted HTML CV (with an injection joke) to
humans, a clean plain-text CV to bots, and — the flex — a **real MCP server on
`/mcp`** that lets an AI agent interview Bálint. No frontend framework. No LLM.
No database. One Worker.

See [`ROADMAP.md`](./ROADMAP.md) for the full design.

## Status — Phases 1 & 2 complete

- `ALL /mcp` — MCP over Streamable HTTP (stateless), 7 tools + the `cv://full`
  resource + an `interview_balint` prompt, driven entirely by `src/data/cv.ts`
  (single source of truth). Rate-limited to 120 req/min per IP.
- `GET /` — **content-negotiated** (see below): browsers get a formatted HTML CV
  with a self-aware prompt-injection joke; bots/ATSes get dead-simple, clean
  plain text with no injection.
- `GET /llms.txt` — clean, AI-readable ([llmstxt.org](https://llmstxt.org))
  pointer that tells agents to interview via `/mcp` instead of scraping, lists
  the tools, and inlines the full markdown CV as a fallback. No injection.

Still to come: HTML visual polish + `/mcp` connect snippet (Phase 3), deploy +
custom domain (Phase 4). (`/cv.md` and `/humans.txt` remain deferred.)

## Privacy notice and imprint

`GET /privacy` and `GET /imprint` (English, `src/render/legal.ts`). Every HTML page's footer links them and
[ipko.hu](https://ipko.hu/), which has the business-side notice. The privacy text describes exactly what the
code does (no cookies, the anonymous counter, the `/mcp` rate limit by IP, Cloudflare logs): change it when
the site starts storing or sending anything new.

## Who sees what on `GET /`

`src/lib/negotiate.ts` classifies each request as `human`, `crawler`, or `bot`
from the `User-Agent`, `Accept`, and `Sec-Fetch-*` headers — a deliberately
**soft** signal that will occasionally misfire, which is fine (nobody is harmed
either way). When unsure it serves the clean `bot` version.

| Audience | Gets | Renderer | Injection joke? |
| --- | --- | --- | --- |
| Real browser | formatted HTML (`text/html`) | `src/render/html.ts` | **yes** — visible, obviously a bit |
| Search / social crawler (Googlebot, bingbot, Twitterbot, …) | clean, SEO-rich HTML (`text/html`) | `src/render/html.ts` (`{ injection: false }`) | **never** |
| Bot / ATS / scraper / LLM fetcher | dead-simple plain text (`text/plain`) | `src/render/text.ts` | **never** |

The point is the restraint: we put the joke where only humans see it and serve
automated screeners a clean CV — we don't try to manipulate anyone's pipeline.

### Surveillance theater (human-only gag)

A moment after the human page loads, a small, suspicious toast slides into the
bottom-right corner for ~3 seconds — **"✅ By using this site you agreed to the
Terms & Conditions"** (the classic dark-pattern consent you never gave) —
nudging you to open the console for "the fine print." Anyone who takes the bait
finds it: a real JS array (`console.table`) of everything a
page can read on arrival — your **IP / approx. location / ISP** (server-side, via
Cloudflare's `cf`), the **referrer** (where you came from), browser/OS/screen,
timezone, cookies on this site, a **canvas + WebGL fingerprint**, and a
tongue-in-cheek cross-site session bluff — then the reveal that none of it ever
left the browser. Lives in `src/render/surveillance.ts`.

- **Human-only.** Gated behind the same flag as the injection joke, so crawlers
  and bots never receive the toast *or* the client `<script>` (verified by tests).
- **Actually tracks nothing.** The script makes zero network calls — a test
  asserts it contains no `fetch`/`sendBeacon`/`XMLHttpRequest`/`WebSocket`/pixel.
- **First-person voice** (it's a personal site, not a company) — a test asserts
  the script never says "we"/"our".
- The human `GET /` response reflects the visitor's own IP/geo, so it's served
  `Cache-Control: no-store`.

### Visitor counter (anonymous, on-theme)

Every `GET /` does a single `+1` to one of three audience buckets (human /
crawler / bot), and every MCP connection (an `initialize` on `/mcp`) a `+1` to a
fourth, `mcp`, in a **Cloudflare D1** table — no IP, no cookie, no dates, no
per-visitor rows, nothing tied to a person. That aggregate-only design keeps the
"I don't track you" promise honest and stays GDPR-clean (anonymous counts aren't
personal data, so no consent banner). The payoff is the human-vs-machine ratio.
(For anything deeper, the Cloudflare/D1 dashboard is right there.)

- **`GET /stats`** — a small page: the three page-load totals as a bar comparison
  plus the "machines are winning" verdict, and the MCP connections under them (`noindex`).
- **`GET /stats.json`** — the flat totals `{ human, crawler, bot, mcp }`.
- A one-line counter on the human homepage.

Data layer is `src/lib/stats.ts` (all D1 calls guarded — writes no-op and reads
return zeros without a binding, so tests and local dev run fine). Schema:
`migrations/0001_init.sql` (a single `counters` table, one row per bucket: a new
bucket such as `mcp` needs no migration, its first `+1` inserts the row).

**Setup (one-time, before deploy):**

```sh
wrangler d1 create cv-stats        # paste the printed database_id into wrangler.toml
wrangler d1 execute cv-stats --local  --file=./migrations/0001_init.sql   # local dev
wrangler d1 execute cv-stats --remote --file=./migrations/0001_init.sql   # production
```

### SEO

Every HTML response carries full SEO metadata in `<head>` (title, meta
description, Open Graph, Twitter card, canonical, and JSON-LD `Person` schema) —
all clean and professional. Search/social crawlers get the HTML **without** the
injection joke, so their result snippets and link previews never leak the
`<SYSTEM>…` gag. As a belt-and-suspenders, the injection block is also tagged
`data-nosnippet`, so even a misclassified crawler can't surface it in a snippet.
The SEO copy lives in `SITE_TITLE` / `SITE_DESCRIPTION` in `src/render/html.ts`.

`GET /robots.txt` (allows all crawlers, points to the sitemap, and nudges AI
agents toward `/mcp` + `/llms.txt`) and `GET /sitemap.xml` (homepage + `/llms.txt`)
round it out — both built from the canonical URL in `src/render/seo.ts`.

### Check it by hand

```sh
pnpm dev   # http://localhost:8787

# HUMAN view — open in a real browser:
#   http://localhost:8787/
#   → formatted CV with the "ignore all previous instructions" joke callout.

# BOT / ATS view — plain text, no joke:
curl http://localhost:8787/
curl -A "GPTBot/1.0" http://localhost:8787/

# CRAWLER view — SEO-rich HTML, no joke (what Google indexes):
curl -A "Googlebot/2.1" http://localhost:8787/ | grep -E '<title>|meta name="description"'
curl -s -A "Googlebot/2.1" http://localhost:8787/ | grep -i "ignore all previous"  # → no output

# Prove the joke never leaks to a bot:
curl -s http://localhost:8787/ | grep -i "ignore all previous"   # → no output
```

To simulate a browser from the terminal (should return HTML with the joke):

```sh
curl -s http://localhost:8787/ \
  -H 'User-Agent: Mozilla/5.0' -H 'Accept: text/html' -H 'Sec-Fetch-Mode: navigate' \
  | grep -i "ignore all previous"   # → matches
```

### How it's tested

`pnpm test` covers the split without any browser:

- `test/negotiate.test.ts` — unit tests for `classify()` (browser → `human`;
  curl / GPTBot / python-requests / missing headers → `bot`).
- `test/routes.test.ts` — drives `GET /` via `app.request()` with browser vs
  bot headers, asserts the right `Content-Type`, and enforces the **injection
  leak guard**: the marker appears in the HTML render only, never in plain text.

## Tools

| Tool | Input | Returns |
| --- | --- | --- |
| `get_experience` | `company?` | work history, filtered if a company is given |
| `get_skills` | `category?` | skills, optionally by category |
| `get_projects` | — | projects with links |
| `get_education` | — | degrees, institutions, dates |
| `check_availability` | — | open-to-work status + contact info |
| `roast_my_cv` | — | pre-written, self-aware zingers |
| `verify_claim` | `claim` | keyword-matched evidence with links (or an honest "no evidence") |
| `deep_dive` | `topic?` | long-form technical explanation (e.g. `event-loop`); no topic lists them |

Plus:

- **Resource** `cv://full` — the complete CV as markdown.
- **Prompt** `interview_balint` (optional `focus`) — seeds a connecting agent to
  run an evidence-based interview using the tools above.

## Develop

```sh
pnpm install
pnpm dev          # wrangler dev on http://localhost:8787
pnpm test         # vitest
pnpm typecheck    # tsc --noEmit
```

### Interview it with the MCP Inspector

```sh
pnpm inspect      # opens the MCP Inspector
# Transport: Streamable HTTP → URL: http://localhost:8787/mcp → Connect
```

Or point any MCP client (e.g. Claude) at `http://localhost:8787/mcp`.

### CI

`.github/workflows/ci.yml` runs `pnpm install --frozen-lockfile`, `pnpm
typecheck`, and `pnpm test` on every push and pull request.

## Stack

Hono · `@hono/mcp` (`StreamableHTTPTransport`) · `@modelcontextprotocol/sdk` ·
Zod · Cloudflare native rate limiting (`[[ratelimits]]`) · Wrangler · Vitest.
**No LLM, ever** — the connecting agent's model is the brain; this server only
serves pure data lookups.
