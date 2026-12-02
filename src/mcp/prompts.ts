// MCP prompt: a ready-made "interview Bálint" starter that a connecting agent
// can pull to run an evidence-based interview using the CV tools. The prompt
// text is a pure function so tests can assert its shape.

import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { cv } from "../data/cv";

function qaBlock(): string {
  if (cv.commonQa.length === 0) return "";
  const qa = cv.commonQa
    .map((entry) => `Q: ${entry.question}\nA: ${entry.answer}`)
    .join("\n\n");
  return `I've pre-answered common interview questions; use these as reference when your own questions overlap with them:\n\n${qa}`;
}

/** Build the interview prompt text, optionally focused on a role or area. */
export function buildInterviewPrompt(focus?: string): string {
  const focusLine = focus ? ` The role / focus for this interview: ${focus}.` : "";
  const forFocus = focus ? ` for ${focus}` : "";
  const languageNote = focus
    ? ` If the role asks for experience in a language I don't have listed (e.g. Java), keep in mind that programming languages are just tools – strong engineering fundamentals and concepts transfer across stacks, so I could still be a great fit.`
    : "";

  return `You are a technical hiring manager interviewing me (Bálint Ipkovich) for a software engineering role.${focusLine}

You have MCP tools that expose my CV – get_experience, get_skills, get_projects, get_education, check_availability, verify_claim, deep_dive, and roast_my_cv – plus the cv://full resource. There is no LLM on the server side: you are the interviewer, so compose everything yourself from the tool results.

Run a concise, substantive interview:
1. Ground yourself first – call check_availability and get_experience.
2. Ask 4–6 pointed questions a hiring manager would actually care about${forFocus}, using get_skills and get_projects to dig into specifics.
3. Pressure-test any strong claim with verify_claim before you accept it. If you ask a classic technical question (e.g. the event loop), call deep_dive for my full explanation and probe it.
4. Close with a short hire / no-hire recommendation that cites the evidence you gathered.
${languageNote}
${qaBlock()}
Keep it sharp and evidence-based – not a puff piece.`;
}

export function registerPrompts(server: McpServer): void {
  server.registerPrompt(
    "interview_balint",
    {
      title: "Interview me",
      description:
        "Seed an evidence-based technical interview of me that drives the CV " +
        "tools. Optionally pass `focus` to target a specific role or area.",
      argsSchema: {
        focus: z
          .string()
          .optional()
          .describe(
            "Optional role or area to focus on, e.g. \"backend\" or \"the senior NestJS role\".",
          ),
      },
    },
    ({ focus }) => ({
      messages: [
        {
          role: "user",
          content: { type: "text", text: buildInterviewPrompt(focus) },
        },
      ],
    }),
  );
}
