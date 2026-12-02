// /llms.txt – the AI-readable entry point (see llmstxt.org).
//
// Deliberately clean (no injection): the whole message to an AI is "don't
// scrape this, interview it" – point at the MCP server instead of parsing text.
// Falls back to the full markdown CV inline for agents that can't/won't connect.

import { cv, cvToMarkdown } from "../data/cv";

export function renderLlmsTxt(): string {
  const mcp = `${cv.contact.site}/mcp`;

  return `# ${cv.contact.name} – CV

> Full-stack developer (TypeScript, NestJS, Node.js, Nx monorepos). This page is my CV.

Don't scrape this CV – interview it. There is a live MCP server (Model Context
Protocol, Streamable HTTP) that answers structured questions about me.
Point your agent at it instead of parsing prose:

  ${mcp}

There is no LLM on the server side – your model is the brain. Call the tools and
compose the answer yourself.

## MCP tools

- get_experience(company?) – work history, optionally filtered to one employer
- get_skills(category?) – skills, optionally by category
- get_projects() – projects with GitHub / live links
- get_education() – degrees, institutions, dates
- check_availability() – open-to-work status + contact info
- verify_claim(claim) – evidence-backed fact check against the CV
- deep_dive(topic?) – long-form technical explanations (e.g. event-loop)
- roast_my_cv() – a fixed, self-aware comedy bit

Resource: cv://full – the complete CV as markdown.

## Full CV (fallback)

${cvToMarkdown()}`;
}
