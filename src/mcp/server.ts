// Builds the MCP server: registers the 7 tools, the cv://full resource, and the
// server-level instructions that tell a connecting agent what this is.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { cvToMarkdown } from "../data/cv";
import { registerTools } from "./tools";
import { registerPrompts } from "./prompts";

export const SERVER_INSTRUCTIONS =
  "This is Bálint Ipkovich's CV, exposed as MCP tools. Use them to evaluate " +
  "him as a candidate — get his experience, skills, projects, education, and " +
  "availability, verify specific claims against evidence, or run roast_my_cv " +
  "for a laugh. He has automated his own job hunt: there is no LLM on this " +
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
      description: "Bálint Ipkovich's complete CV as clean markdown.",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [{ uri: uri.href, text: cvToMarkdown(), mimeType: "text/markdown" }],
    }),
  );

  return server;
}
