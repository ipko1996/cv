// Guide page: human-oriented instructions for the cv.ipko.hu MCP server.
// Explains what the site is, how to connect an MCP client, lists the routes,
// and answers common questions in an accordion FAQ.

import { cv } from "../data/cv";
import { footerLinks } from "./legal";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const SITE = cv.contact.site;

const STYLE = `
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  body {
    font: 16px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    max-width: 46rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; color: #1a1a1a;
  }
  h1 { font-size: 2rem; margin: 0 0 .75rem; }
  h2 { font-size: 1.25rem; margin: 2.25rem 0 .75rem; border-bottom: 2px solid currentColor; padding-bottom: .25rem; }
  h3 { font-size: 1.05rem; margin: 1.25rem 0 .4rem; }
  a { color: #0b5fff; }
  p { margin: .6rem 0; }
  code {
    background: rgba(0,0,0,.07); padding: .1rem .4rem; border-radius: .25rem;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .9em;
  }
  pre {
    background: rgba(0,0,0,.05); padding: .8rem 1rem; border-radius: .4rem;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .82rem;
    line-height: 1.5; overflow-x: auto; margin: .6rem 0;
  }
  table { border-collapse: collapse; width: 100%; margin: .8rem 0; }
  th, td { text-align: left; padding: .5rem .75rem; border-bottom: 1px solid #ddd; }
  th { font-weight: 600; }
  td:first-child code { background: none; padding: 0; font-weight: 600; }
  details { margin: .4rem 0; border-bottom: 1px solid #ddd; }
  summary {
    cursor: pointer; padding: .6rem 0; font-weight: 600; font-size: .98rem;
    list-style-position: outside; margin-left: 1em;
  }
  summary::marker { font-size: .75rem; }
  .details-body { padding: 0 1rem .8rem; font-size: .95rem; color: #333; }
  .back-link { display: inline-block; margin-top: 2.5rem; }
  @media (prefers-color-scheme: dark) {
    body { color: #e6e6e6; background: #121212; }
    a { color: #7aa2ff; }
    code { background: rgba(255,255,255,.12); }
    pre { background: rgba(255,255,255,.06); }
    th, td { border-bottom-color: #333; }
    details { border-bottom-color: #333; }
    .details-body { color: #bbb; }
  }
`;

function routesTable(): string {
  const rows: [string, string][] = [
    ["/", "Content-negotiated CV – HTML for humans, plain text for bots"],
    ["/mcp", "MCP server – connect an AI agent to interview me"],
    ["/llms.txt", "AI-readable pointer (llmstxt.org) directing agents to /mcp"],
    ["/guide", "This page"],
    ["/robots.txt", "Crawler rules for search engines"],
    ["/sitemap.xml", "Sitemap for search engines"],
  ];
  const cells = rows
    .map(([route, desc]) => `<tr><td><code>${esc(route)}</code></td><td>${esc(desc)}</td></tr>`)
    .join("");
  return `<table><thead><tr><th>Route</th><th>Description</th></tr></thead><tbody>${cells}</tbody></table>`;
}

// The event loop answer is pulled from the interview Q&A data so the guide and
// the MCP prompt never drift apart. Plain text there → escape, then mark up the
// tool name.
function eventLoopFaq(): [string, string][] {
  const qa = cv.commonQa.find((q) => q.question.toLowerCase().includes("event loop"));
  if (!qa) return [];
  return [[qa.question, esc(qa.answer).replace("deep_dive", "<code>deep_dive</code>")]];
}

function faq(): string {
  const items: [string, string][] = [
    [
      "Why would anyone build a CV as an MCP server?",
      "Because it shows how I think about systems – turning static data into a tool that an AI agent can query, reason about, and interview. It's a real, working example of MCP integration, and a lot more interesting than a PDF.",
    ],
    [
      "Is there an AI screening my CV right now?",
      "No – there is no LLM on the server side. The server only exposes tools that return raw CV data. The intelligence comes from <em>your</em> AI agent, which connects to /mcp and runs an interview using those tools.",
    ],
    [
      "What is MCP?",
      "<a href=\"https://modelcontextprotocol.io\">Model Context Protocol</a> (MCP) is an open standard that lets AI assistants (Claude, Cursor, etc.) connect to external tools and data sources – like this CV. Think of it as an API that your AI agent can discover and use on its own.",
    ],
    [
      "Can I interview you right now?",
      `Yes. Point any MCP-compatible client at <code>${SITE}/mcp</code>. The server exposes tools like <code>get_experience</code>, <code>get_skills</code>, <code>verify_claim</code>, <code>deep_dive</code> (long-form answers, e.g. the event loop), and an <code>interview_balint</code> prompt that seeds a structured interview. See the setup snippets above.`,
    ],
    [
      "What languages and tools do you work with?",
      `TypeScript, NestJS, React, Next.js, Nx monorepos, PostgreSQL, Redis, Docker, AWS, and more. The full list is available by asking the MCP server via <code>get_skills</code>, or just read the <a href="/">homepage CV</a>.`,
    ],
    ...eventLoopFaq(),
    [
      "Is this all just a gimmick?",
      "Partially – the prompt-injection joke is definitely a bit. But the MCP server is real and fully functional. It's also a statement: in a world where recruiters scan CVs with AI, why not give candidates the same capability?",
    ],
  ];
  return items
    .map(
      ([q, a]) =>
        `<details><summary>${esc(q)}</summary><div class="details-body">${a}</div></details>`,
    )
    .join("");
}

export function renderGuide(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Guide – cv.ipko.hu</title>
<meta name="description" content="Guide to the cv.ipko.hu MCP server – what it is, how to connect an AI agent, and FAQ.">
<style>${STYLE}</style>
</head>
<body>
<header>
  <h1>cv.ipko.hu – Guide</h1>
  <p>A CV that's honest about who's reading it. Here's what the site can do and how to use it.</p>
</header>

<section>
<h2>What is this?</h2>
<p>
  This is my CV – but it's also a <strong>live MCP server</strong>.
  When you visit with a browser you get a formatted CV (with a cheeky prompt-injection joke –
  a nod to the fact that an AI probably screened this résumé before you laid eyes on it).
  But the real flex: an AI agent can connect to <a href="/mcp"><code>/mcp</code></a> and
  <em>interview</em> me by querying my experience, skills, and projects through a set of
  structured tools.
</p>
<p>
  There is <strong>no LLM on the server side</strong> – the server only serves pure CV data.
  The intelligence comes from the AI assistant that connects to it. The MCP also includes
  <strong>pre-answered common interview questions</strong> so the agent has substantive
  answers to reference – without any AI-generated fluff – plus long-form technical
  deep dives (starting with the JavaScript / Node.js event loop) via <code>deep_dive</code>.
</p>
</section>

<section>
<h2>How to connect an MCP client</h2>

  <p>
    Setup varies by client, but they all need the same server URL:
  </p>
  <pre>${SITE}/mcp</pre>
  <p>
    For step-by-step instructions, check your chatbot's MCP docs or visit
    <a href="https://modelcontextprotocol.io">modelcontextprotocol.io</a>.
    Supported clients include Claude, Cursor, Continue, Cody, and any tool that
    speaks Streamable HTTP.
  </p>
</section>

<section>
<h2>Routes</h2>
${routesTable()}
</section>

<section>
<h2>FAQ</h2>
${faq()}
</section>

<footer>
  <a class="back-link" href="/">← Back to the CV</a>
  ${footerLinks()}
</footer>
</body>
</html>
`;
}
