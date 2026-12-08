// Privacy notice (/privacy) and imprint (/imprint), plus the footer links every
// HTML page carries to them and to ipko.hu (my main site, which has the strict,
// business-side notice; this one only covers the CV site).
//
// Keep the privacy text true to the code: if the site starts storing or sending
// anything new (a cookie, a log, a third party), update it here first.

import { cv } from "../data/cv";

export const MAIN_SITE = "https://ipko.hu/";
export const PRIVACY_PATH = "/privacy";
export const IMPRINT_PATH = "/imprint";
export const LEGAL_UPDATED = "8 December 2026";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** One line of links for the footer of every HTML page. */
export function footerLinks(): string {
  return `<p class="site-links"><a href="${MAIN_SITE}">ipko.hu</a> · <a href="${PRIVACY_PATH}">Privacy</a> · <a href="${IMPRINT_PATH}">Imprint</a></p>`;
}

const STYLE = `
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  body {
    font: 16px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    max-width: 46rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; color: #1a1a1a;
  }
  h1 { font-size: 2rem; margin: 0 0 .25rem; }
  h2 { font-size: 1.25rem; margin: 2rem 0 .5rem; border-bottom: 2px solid currentColor; padding-bottom: .25rem; }
  p { margin: .6rem 0; }
  ul { margin: .3rem 0 .8rem; padding-left: 1.2rem; }
  li { margin: .25rem 0; }
  a { color: #0b5fff; }
  code { background: rgba(0,0,0,.07); padding: .1rem .4rem; border-radius: .25rem; font-size: .9em; }
  .meta { color: #666; font-size: .9rem; margin: 0 0 1.5rem; }
  footer { margin-top: 2.5rem; padding-top: 1rem; border-top: 1px solid #ddd; color: #666; font-size: .85rem; }
  @media (prefers-color-scheme: dark) {
    body { color: #e6e6e6; background: #121212; }
    a { color: #7aa2ff; }
    code { background: rgba(255,255,255,.12); }
    .meta { color: #aaa; }
    footer { border-top-color: #333; color: #999; }
  }
`;

function page(title: string, description: string, path: string, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} – cv.ipko.hu</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(cv.contact.site + path)}">
<style>${STYLE}</style>
</head>
<body>
<main>
${body}
</main>
<footer>
  <p><a href="/">← Back to the CV</a></p>
  ${footerLinks()}
</footer>
</body>
</html>
`;
}

export function renderPrivacy(): string {
  const { name, email } = cv.contact;
  const mail = `<a href="mailto:${esc(email)}">${esc(email)}</a>`;
  return page(
    "Privacy",
    "What cv.ipko.hu does with your data: no cookies, no analytics, four anonymous totals.",
    PRIVACY_PATH,
    `<h1>Privacy</h1>
<p class="meta">Last updated: ${LEGAL_UPDATED}</p>

<p>The short version: this site sets no cookies, runs no analytics, and does not store anything about
you. It keeps four anonymous running totals (page loads by humans, crawlers and bots, and MCP
connections), and that is all.</p>

<h2>Who is responsible</h2>
<p>${esc(name)}, reachable at ${mail}. For my business and its details, see
<a href="${MAIN_SITE}">ipko.hu</a>.</p>

<h2>What happens when you visit</h2>
<ul>
  <li><strong>The page shows you your own details.</strong> In a browser, the CV page displays your IP
    address, approximate location and network provider, which Cloudflare passes along with every
    request. They are put into the page you get and nowhere else: nothing is saved, and the page is
    never cached.</li>
  <li><strong>The console "fine print".</strong> A small script reads what any page can read about your
    browser (screen size, timezone, and so on) and prints it in your browser's console. It makes no
    network request; nothing leaves your browser.</li>
  <li><strong>The visitor counter.</strong> Each load of the CV page adds one to one of three totals:
    humans, search crawlers, other bots. No IP address, cookie, date or anything else about you is
    stored with it. The totals are public at <a href="/stats">/stats</a>.</li>
  <li><strong>The MCP server (<code>/mcp</code>).</strong> AI agents can ask it about my CV. The answers
    come from fixed CV text, and the questions are not stored. Each new connection adds one to an anonymous
    total of MCP connections (also on <a href="/stats">/stats</a>), with nothing about the agent or you. To protect the server from overload,
    Cloudflare counts each IP address's requests per minute; I do not keep that count.</li>
  <li><strong>No cookies, no tracking.</strong> The site sets no cookies, stores nothing in your
    browser, and has no analytics or third-party scripts.</li>
</ul>

<h2>Hosting and logs</h2>
<p>The site runs on Cloudflare (Cloudflare, Inc., United States). Like any web server, Cloudflare sees
your IP address and keeps short-lived technical logs of requests (time, address requested, browser,
IP address) for operation and security, under its own
<a href="https://www.cloudflare.com/privacypolicy/">privacy policy</a>. Logging is switched on for this
site, so I can look at recent request logs in my Cloudflare account. I only do that to fix problems,
and never to identify visitors.</p>

<h2>If you email me</h2>
<p>I use your message and contact details to reply, and I keep the conversation for as long as it is
relevant. My mailbox is hosted by Purelymail (United States).</p>

<h2>Legal basis</h2>
<p>Legitimate interest (GDPR Article 6(1)(f)): keeping the site running and secure, and answering
you if you write.</p>

<h2>Your rights</h2>
<p>You can ask what I hold about you, and have it corrected or deleted; you can also object or ask me to
restrict its use. Write to ${mail}, and I will reply within a month. You can also complain to the
Hungarian data protection authority (<a href="https://naih.hu">NAIH</a>) or to the one where you
live.</p>
<p>There is no automated decision-making or profiling, and I do not sell or share your data.</p>`,
  );
}

export function renderImprint(): string {
  const { name, email } = cv.contact;
  return page(
    "Imprint",
    "Who runs cv.ipko.hu and who hosts it.",
    IMPRINT_PATH,
    `<h1>Imprint</h1>
<p class="meta">Last updated: ${LEGAL_UPDATED}</p>

<h2>Operator</h2>
<p><strong>${esc(name)}</strong><br>
Email: <a href="mailto:${esc(email)}">${esc(email)}</a><br>
Website: <a href="${MAIN_SITE}">ipko.hu</a></p>
<p>This is my personal CV site. The details of my business are in the
<a href="${MAIN_SITE}imprint/">ipko.hu imprint</a>.</p>

<h2>Hosting provider</h2>
<p><strong>Cloudflare, Inc.</strong><br>
101 Townsend St, San Francisco, CA 94107, United States<br>
<a href="https://www.cloudflare.com">cloudflare.com</a></p>

<h2>Privacy</h2>
<p>The site sets no cookies. The details are in the <a href="${PRIVACY_PATH}">privacy notice</a>.</p>`,
  );
}
