// Builds the MCP server: registers the 8 tools, the cv://full resource, and the
// server-level instructions that tell a connecting agent what this is.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { cvToMarkdown } from "../data/cv";
import { registerTools } from "./tools";
import { registerPrompts } from "./prompts";

export const SERVER_INSTRUCTIONS =
  "This is my CV, exposed as MCP tools. Use them to evaluate " +
  "me as a candidate – get my experience, skills, projects, education, and " +
  "availability, verify specific claims against evidence, pull long-form " +
  "technical explanations with deep_dive (e.g. the event loop), or run roast_my_cv " +
  "for a laugh. I've automated my own job hunt: there is no LLM on this " +
  "server, so compose the answers yourself from the structured tool results.";

/**
 * Construct a fully-configured MCP server. Called per-request in the stateless
 * Workers handler, so it must be cheap and side-effect-free.
 */
export function buildServer(): McpServer {
  const server = new McpServer(
    { name: "cv-ipko", version: "1.0.0" },
    { instructions: SERVER_INSTRUCTIONS },
  );

  registerTools(server);
  registerPrompts(server);

  server.registerResource(
    "cv-full",
    "cv://full",
    {
      title: "Full CV",
      description: "My complete CV as clean markdown.",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [{ uri: uri.href, text: cvToMarkdown(), mimeType: "text/markdown" }],
    }),
  );

  return server;
}
