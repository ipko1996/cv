// Public stats surfaces: the /stats page and the small homepage counter line.
// Pure all-time counter — humans vs crawlers vs bots (see src/lib/stats.ts).

import { machines, machinesRatio, formatInt, type Totals } from "../lib/stats";
import { footerLinks } from "./legal";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Small, tasteful counter for the human homepage. */
export function homepageStatsLine(t: Totals): string {
  const m = machines(t);
  return `<p class="stats-line">👀 <strong>${formatInt(t.human)}</strong> humans · 🤖 <strong>${formatInt(m)}</strong> machines have loaded this page — ${esc(machinesRatio(t))}. <a href="/stats">full stats →</a></p>`;
}

function bars(t: Totals): string {
  const max = Math.max(t.human, t.crawler, t.bot, 1);
  const row = (emoji: string, label: string, n: number) =>
    `<li><span class="bar-label">${emoji} ${label}</span><span class="bar" style="--w:${Math.round((n / max) * 100)}%"></span><span class="bar-n">${formatInt(n)}</span></li>`;
  return `<ul class="bars">${row("👀", "humans", t.human)}${row("🕷️", "crawlers", t.crawler)}${row("🤖", "bots", t.bot)}</ul>`;
}

const STYLE = `
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  body { font: 16px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    max-width: 40rem; margin: 0 auto; padding: 2.5rem 1.25rem 4rem; color: #1a1a1a; }
  h1 { font-size: 1.8rem; margin: 0 0 .2rem; }
  a { color: #0b5fff; }
  .lede { color: #555; margin: 0 0 1.5rem; }
  .verdict { font-size: 1.15rem; margin: .5rem 0 1.75rem; padding: .9rem 1.1rem; border-left: 4px solid #f43f5e;
    background: #fff1f2; border-radius: .4rem; }
  .bars { list-style: none; margin: 0; padding: 0; }
  .bars li { display: grid; grid-template-columns: 7rem 1fr auto; align-items: center; gap: .6rem; padding: .45rem 0; }
  .bar-label { font-size: .95rem; white-space: nowrap; }
  .bar { height: 1rem; border-radius: .4rem; background: linear-gradient(90deg, #f43f5e, #fb7185); width: var(--w); min-width: 3px; }
  .bar-n { font-variant-numeric: tabular-nums; font-weight: 600; font-size: .95rem; }
  .mcp { margin: 1.5rem 0 0; padding: .8rem 1rem; border: 1px solid #e5e5e5; border-radius: .5rem; font-size: .95rem; }
  .mcp strong { font-variant-numeric: tabular-nums; }
  .note { margin-top: 2.5rem; padding: 1rem 1.1rem; border: 1px dashed #16a34a; border-radius: .5rem;
    background: #f0fdf4; color: #14532d; font-size: .9rem; }
  footer { margin-top: 2.5rem; padding-top: 1rem; border-top: 1px solid #ddd; color: #666; font-size: .85rem; }
  @media (prefers-color-scheme: dark) {
    body { color: #e6e6e6; background: #121212; }
    a { color: #7aa2ff; } .lede, .bar-n { color: #ddd; }
    .verdict { background: #1f0d10; border-left-color: #fb7185; }
    .mcp { border-color: #333; }
    .note { background: #0a1f12; color: #bbf7d0; border-color: #22c55e; }
    footer { border-top-color: #333; color: #999; }
  }
`;

/** The MCP line under the bars: agents that connected to /mcp (not page loads, so not in the bars). */
function mcpLine(t: Totals): string {
  return `<p class="mcp">🔌 <strong>${formatInt(t.mcp)}</strong> MCP ${t.mcp === 1 ? "connection" : "connections"} — AI agents that came to interview me via <a href="/mcp"><code>/mcp</code></a> instead of scraping the page.</p>`;
}

/** The public /stats page. */
export function renderStatsPage(t: Totals): string {
  const total = t.human + t.crawler + t.bot;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Visitor stats — cv.ipko.hu</title>
<meta name="robots" content="noindex">
<style>${STYLE}</style>
</head>
<body>
<h1>📊 Who's actually visiting</h1>
<p class="lede">Every page load gets counted as a human, a crawler, or a bot, and every AI agent that connects to the MCP server gets counted too. All time. That's the whole dataset.</p>

<p class="verdict">🤖 <strong>${esc(machinesRatio(t))}</strong>${total > 0 ? ` — out of ${formatInt(total)} total visits.` : "."}</p>

${bars(t)}

${mcpLine(t)}

<div class="note">
  🔒 <strong>The only thing this site counts.</strong> Four anonymous numbers — humans,
  crawlers, bots, MCP connections. No IP is stored, no cookie is set, no dates, nothing tied to you. Just
  <code>+1</code> to a bucket. Machine-readable at <a href="/stats.json">/stats.json</a>.
</div>

<footer><a href="/">← back to the CV</a> · <a href="/mcp"><code>/mcp</code></a> · <a href="/llms.txt"><code>/llms.txt</code></a>${footerLinks()}</footer>
</body>
</html>
`;
}
