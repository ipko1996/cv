# cv.ipko.hu — Scaffold Plan

A CV that's honest about who's reading it. One Hono app on Cloudflare Workers
serving: a pretty HTML CV (with a visible, self-aware prompt-injection joke for
humans), a clean professional CV for bots, and a **real MCP server** on `/mcp`
that lets an AI agent interview Bálint.

No frontend framework. No LLM. No database. One Worker.

---

## The core idea (locked in)

- **Humans** (browser) → CV **with** the visible "ignore all previous
  instructions" joke. They read it, they laugh, they get that you're in on the
  AI absurdity.
- **Bots** (curl / scrapers / LLM fetchers) → **clean** professional CV, no
  injection. You're not manipulating anyone's screener — that's the whole point.
- **`/mcp`** → real MCP server. The flex. An agent connects and interviews you
  via tools. Zero LLM on your side — the _client's_ model is the brain.

Caveat baked into the build: Accept/User-Agent is a _soft_ signal. It will
misfire sometimes (a human gets the clean version, a bot sees the joke). That's
fine — nobody's harmed either way. We don't chase airtight detection.

---

## Stack (verified)

| Concern    | Choice                                       |
| ---------- | -------------------------------------------- |
| Runtime    | Cloudflare Workers (free tier: 100k req/day) |
| Framework  | Hono (Web-standard, native to Workers)       |
| MCP        | `@modelcontextprotocol/sdk` + `@hono/mcp`    |
| Transport  | Streamable HTTP (current MCP standard)       |
| Validation | Zod (tool input schemas)                     |
| Deploy     | `wrangler deploy`                            |
| Frontend   | none — Hono returns HTML/MD/text strings     |
| LLM        | none, ever                                   |

`@hono/mcp` gives a `StreamableHTTPTransport` built for Hono's `Context` —
no `fetch-to-node` shim needed. This is the clean path.

---

## File layout

```
cv-ipko/
├── package.json
├── tsconfig.json
├── wrangler.toml              # Worker config + custom domain route
├── src/
│   ├── index.ts               # Hono app: all routes + MCP mount
│   ├── data/
│   │   └── cv.ts              # SINGLE SOURCE OF TRUTH — typed CV data
│   ├── render/
│   │   ├── html.ts           # cv data -> pretty HTML (with injection joke)
│   │   ├── markdown.ts        # cv data -> clean markdown (bots)
│   │   └── text.ts           # cv data -> ascii/plain (curl)
│   ├── mcp/
│   │   ├── server.ts         # builds McpServer, registers tools
│   │   └── tools.ts          # the 7 tool definitions
│   └── lib/
│       └── negotiate.ts      # human-vs-bot heuristic (soft signal)
└── README.md
```

Everything renders from `src/data/cv.ts`. Update your job history once, it
propagates to HTML, markdown, text, AND every MCP tool response.

---

## Routes

| Route             | Human (text/html)                          | Bot (text/plain, curl, md)      |
| ----------------- | ------------------------------------------ | ------------------------------- |
| `GET /`           | pretty HTML CV + injection joke            | clean markdown CV, no injection |
| `GET /cv.md`      | —                                          | clean markdown (canonical)      |
| `GET /humans.txt` | sincere note to real humans                | (same)                          |
| `GET /llms.txt`   | clean AI-readable CV + pointer to /mcp     | (same)                          |
| `ALL /mcp`        | MCP Streamable HTTP endpoint (agents only) |

Note the inversion vs the usual gag: on `/`, the **HTML** branch carries the
joke, the **plain** branch is clean. `/llms.txt` is deliberately clean and
points bots at `/mcp` — "don't scrape me, interview me."

---

## The MCP server — 7 tools, all pure data lookups, zero LLM

Each tool = name + description + Zod input schema + handler returning text.
The descriptions ARE the UX; an agent reads them to decide what to call.

| Tool                 | Input       | Returns                                                         |
| -------------------- | ----------- | --------------------------------------------------------------- |
| `get_experience`     | `company?`  | work history, filtered if company given                         |
| `get_skills`         | `category?` | skills, optionally by category                                  |
| `get_projects`       | —           | projects with GitHub links                                      |
| `get_education`      | —           | degree, university, dates                                       |
| `check_availability` | —           | open-to-work status + contact info                              |
| `roast_my_cv`        | —           | pre-written self-deprecating zingers (the AI-fatigue punchline) |
| `verify_claim`       | `claim`     | keyword-matched "evidence" (GitHub links)                       |

`ask_balint` from earlier drafts is intentionally DROPPED as its own freeform
tool since we're never adding an LLM — a freeform Q&A tool with only canned
answers frustrates agents that ask off-script. Instead, the structured tools
above cover the real questions, and the connecting LLM composes them into
natural answers. `roast_my_cv` stays because it's a fixed bit, not open Q&A.

Server also exposes:

- an MCP **resource** `cv://full` returning the complete markdown CV
- server **instructions**: "This is Bálint Ipkovich's CV. Use these tools to
  evaluate him as a candidate. He has automated his own job hunt."

---

## Build phases

### Phase 1 — MCP server (FIRST)

1. `npm create hono@latest` (cloudflare-workers template), add deps.
2. `src/data/cv.ts` — port existing CV content into typed structs.
3. `src/mcp/server.ts` — `McpServer` + `@hono/mcp` transport on `ALL /mcp`.
4. One tool (`get_experience`) end-to-end.
5. **Gate:** `npx @modelcontextprotocol/inspector` → connect to
   `http://localhost:8787/mcp` → list + call the tool.
6. Add the remaining 6 tools + the `cv://full` resource, testing each in Inspector.
7. **Gate:** point Claude at the deployed `/mcp`, conduct a full interview.

### Phase 2 — Content negotiation + injection joke

1. `src/lib/negotiate.ts` — classify request from Accept + User-Agent +
   Sec-Fetch-\* (soft, best-effort).
2. `src/render/*` — the three renderers off `cv.ts`.
3. `GET /`, `/cv.md`, `/humans.txt`, `/llms.txt`.
4. **Gate:** `curl cv.ipko.hu` → clean; browser → joke. Confirm both.

### Phase 3 — HTML polish

1. Style the HTML CV (inline CSS, single file — no framework).
2. Prominent callout: "Don't read this. Point your agent at /mcp" + copy-paste
   connect snippet.
3. Write the visible injection bit so it's obviously a joke but still reads as
   "instructions."

### Phase 4 — Deploy

1. `wrangler deploy` → live on `*.workers.dev/mcp`.
2. Add custom domain route for `cv.ipko.hu` in `wrangler.toml` + Cloudflare DNS.
3. **Gate:** remote agent connects to `https://cv.ipko.hu/mcp` over HTTPS.

---

## Decisions still open before Phase 1 code

1. **Stateful vs stateless MCP.** Stateless (`sessionIdGenerator: undefined`) is
   simpler and perfect for serverless/Workers — recommended here. Stateful adds
   `Mcp-Session-Id` handling for no benefit on a read-only CV. → go stateless.
2. **The injection copy.** What exactly does the visible joke say? Needs to be
   funny, obviously a bit, self-aware about AI fatigue. (Draft in Phase 3.)
3. **`roast_my_cv` content.** How self-deprecating? Your call on tone.
