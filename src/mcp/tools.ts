// The 8 MCP tools – all pure data lookups off `src/data/cv.ts`. Zero LLM.
//
// Each tool's logic lives in an exported pure function returning a string; the
// `registerTools` wiring at the bottom wraps those into MCP tool handlers. Tests
// call the pure functions directly.

import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  cv,
  skillCategoryLabel,
  type SkillCategory,
} from "../data/cv";
import { deepDives, findDeepDive } from "../data/deep-dives";

const CONTACT_LINE = `${cv.contact.email} · ${cv.contact.site} · ${cv.contact.github} · ${cv.contact.linkedin}`;

// --- get_experience ----------------------------------------------------------

export function getExperience(company?: string): string {
  const jobs = company
    ? cv.experience.filter((job) =>
        job.company.toLowerCase().includes(company.toLowerCase()),
      )
    : cv.experience;

  if (jobs.length === 0) {
    const known = cv.experience.map((j) => j.company).join(", ");
    return `No experience entry matches "${company}". Known employers: ${known}.`;
  }

  return jobs
    .map((job) => {
      const header = `${job.role} – ${job.company}, ${job.location} (${job.start} – ${job.end})`;
      const bullets = job.bullets.map((b) => `  • ${b}`).join("\n");
      return `${header}\n${bullets}`;
    })
    .join("\n\n");
}

// --- get_skills --------------------------------------------------------------

const SKILL_CATEGORIES = Object.keys(cv.skills) as SkillCategory[];

export function getSkills(category?: string): string {
  if (category) {
    const key = SKILL_CATEGORIES.find(
      (c) =>
        c === category.toLowerCase() ||
        skillCategoryLabel(c).toLowerCase() === category.toLowerCase(),
    );
    if (!key) {
      return `Unknown skill category "${category}". Available: ${SKILL_CATEGORIES.join(", ")}.`;
    }
    return `${skillCategoryLabel(key)}: ${cv.skills[key].join(", ")}`;
  }

  return SKILL_CATEGORIES.map(
    (c) => `${skillCategoryLabel(c)}: ${cv.skills[c].join(", ")}`,
  ).join("\n");
}

// --- get_projects ------------------------------------------------------------

export function getProjects(): string {
  return cv.projects
    .map((p) => {
      const header = `${p.name} – ${p.url}`;
      const stack = `  stack: ${p.stack.join(", ")}`;
      const bullets = p.bullets.map((b) => `  • ${b}`).join("\n");
      return `${header}\n${stack}\n${bullets}`;
    })
    .join("\n\n");
}

// --- get_education -----------------------------------------------------------

export function getEducation(): string {
  return cv.education
    .map((e) => `${e.qualification} – ${e.institution} (${e.start} – ${e.end})`)
    .join("\n");
}

// --- check_availability ------------------------------------------------------

export function checkAvailability(): string {
  const status = cv.availability.openToWork
    ? "✅ Open to work"
    : "❌ Not currently looking";
  return `${status}\n${cv.availability.summary}\n\nContact: ${CONTACT_LINE}`;
}

// --- roast_my_cv -------------------------------------------------------------

// Balanced & wry: self-aware, clever, punches at AI-hiring absurdity more than
// at me. Safe for a real recruiter's agent to relay.
const ROASTS: string[] = [
  "I built an MCP server so an AI would interview me, because I did the math on how many AIs read a CV before a human ever does.",
  "Lists \"Prompt Engineering\" as a skill and then made a whole website whose entire point is that prompt injection is a joke. Consistency: questionable. Self-awareness: high.",
  "English is listed as B2, which is corporate for \"writes cleaner commit messages than most native speakers but will still say 'how to say...' mid-sentence.\"",
  "Four jobs in the TypeScript-and-microservices salt mines and the flex on my personal site is a restaurant menu OCR scraper. Priorities.",
  "Automated my own job hunt instead of just applying to jobs, which is either peak engineer or an elaborate procrastination technique. Possibly both.",
  "Claims to 'modernize legacy systems' – translation: has personally apologized to a 15-year-old Perl monolith and meant it.",
  "One of my proudest early projects is Tetris written in Pascal in 2014. I've been shipping falling blocks longer than some of my coworkers have been coding.",
];

export function roastMyCv(): string {
  return ROASTS.map((line) => `• ${line}`).join("\n");
}

// --- deep_dive ---------------------------------------------------------------

function deepDiveIndex(): string {
  return deepDives.map((d) => `• ${d.slug} – ${d.title}: ${d.summary}`).join("\n");
}

export function deepDive(topic?: string): string {
  if (!topic || topic.trim() === "") {
    return `Available deep dives (pass one as \`topic\`):\n${deepDiveIndex()}`;
  }
  const dive = findDeepDive(topic);
  if (!dive) {
    return `No deep dive on "${topic}". Available:\n${deepDiveIndex()}`;
  }
  return `# ${dive.title}\n\n${dive.body}`;
}

// --- verify_claim ------------------------------------------------------------

type Evidence = { text: string; source: string; link: string };

function buildCorpus(): Evidence[] {
  const corpus: Evidence[] = [];

  for (const category of SKILL_CATEGORIES) {
    corpus.push({
      text: `${skillCategoryLabel(category)} ${cv.skills[category].join(" ")}`,
      source: `Skills – ${skillCategoryLabel(category)}`,
      link: cv.contact.github,
    });
  }

  for (const job of cv.experience) {
    for (const bullet of job.bullets) {
      corpus.push({
        text: `${job.role} ${job.company} ${bullet}`,
        source: `${job.role}, ${job.company} (${job.start} – ${job.end})`,
        link: cv.contact.github,
      });
    }
  }

  for (const project of cv.projects) {
    corpus.push({
      text: `${project.name} ${project.stack.join(" ")} ${project.bullets.join(" ")}`,
      source: `Project: ${project.name}`,
      link: project.url,
    });
  }

  // Hobbies stay out of the structured tools (the easter egg), but they're in
  // the verify_claim corpus so a pointed question ("do I play an
  // instrument?") can still surface them.
  if (cv.hobbies.length > 0) {
    corpus.push({
      text: `Hobbies ${cv.hobbies.join(" ")}`,
      source: "Off the clock",
      link: cv.contact.github,
    });
  }

  // Common interview Q&A – indexed so verify_claim can surface them when an
  // agent fact-checks a claim that maps to a known interview answer.
  for (const qa of cv.commonQa) {
    corpus.push({
      text: `${qa.question} ${qa.answer}`,
      source: `Interview Q&A – ${qa.question}`,
      link: `${cv.contact.site}#qa`,
    });
  }

  return corpus;
}

const CORPUS = buildCorpus();

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .map((t) => t.replace(/^\.+|\.+$/g, ""))
    .filter((t) => t.length > 2);
}

// Very common words that shouldn't count as evidence on their own.
const STOPWORDS = new Set([
  "the", "and", "for", "with", "has", "have", "can", "does", "did", "was",
  "are", "using", "used", "use", "his", "her", "their", "them", "that",
  "this", "you", "know", "knows", "worked", "work", "works", "experience",
]);

export function verifyClaim(claim: string): string {
  const claimTokens = tokenize(claim).filter((t) => !STOPWORDS.has(t));

  if (claimTokens.length === 0) {
    return `The claim "${claim}" is too vague to verify. Try naming a specific technology, company, or capability (e.g. "microservices", "NestJS", "Nx monorepo").`;
  }

  const scored = CORPUS.map((entry) => {
    const haystack = ` ${entry.text.toLowerCase()} `;
    const matched = claimTokens.filter((t) =>
      haystack.includes(` ${t} `) || entry.text.toLowerCase().includes(t),
    );
    return { entry, score: matched.length, matched };
  })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  if (scored.length === 0) {
    return `No direct evidence for "${claim}" in the CV. Closest thing to do: browse the full history at ${cv.contact.github} or read the complete CV (resource cv://full). I won't claim what I can't back up.`;
  }

  const evidence = scored
    .map(
      (r) =>
        `• [${r.entry.source}] – ${r.entry.text.length > 200 ? r.entry.text.slice(0, 197) + "…" : r.entry.text}\n  ↳ ${r.entry.link}`,
    )
    .join("\n");

  return `Evidence for "${claim}":\n${evidence}`;
}

// --- Registration ------------------------------------------------------------

export function registerTools(server: McpServer): void {
  server.registerTool(
    "get_experience",
    {
      title: "Get work experience",
      description:
        "Return my work history. Optionally filter to a single employer " +
        "by passing `company` (case-insensitive substring, e.g. \"Peak\").",
      inputSchema: {
        company: z
          .string()
          .optional()
          .describe("Filter to one employer, e.g. \"Peak\" or \"CAE\"."),
      },
    },
    async ({ company }) => ({
      content: [{ type: "text", text: getExperience(company) }],
    }),
  );

  server.registerTool(
    "get_skills",
    {
      title: "Get skills",
      description:
        "Return my skills. Optionally pass `category` to narrow: " +
        "backend, frontend, devops, ai, or other.",
      inputSchema: {
        category: z
          .string()
          .optional()
          .describe("One of: backend, frontend, devops, ai, other."),
      },
    },
    async ({ category }) => ({
      content: [{ type: "text", text: getSkills(category) }],
    }),
  );

  server.registerTool(
    "get_projects",
    {
      title: "Get projects",
      description:
        "Return my personal / side projects with their tech stack and " +
        "GitHub or live links.",
      inputSchema: {},
    },
    async () => ({ content: [{ type: "text", text: getProjects() }] }),
  );

  server.registerTool(
    "get_education",
    {
      title: "Get education",
      description: "Return my degrees, institutions, and dates.",
      inputSchema: {},
    },
    async () => ({ content: [{ type: "text", text: getEducation() }] }),
  );

  server.registerTool(
    "check_availability",
    {
      title: "Check availability",
      description:
        "Am I open to work? Returns my current status and how to reach me.",
      inputSchema: {},
    },
    async () => ({ content: [{ type: "text", text: checkAvailability() }] }),
  );

  server.registerTool(
    "roast_my_cv",
    {
      title: "Roast my CV",
      description:
        "Return a set of pre-written, self-aware zingers about my CV. " +
        "A fixed comedy bit – not a general Q&A tool.",
      inputSchema: {},
    },
    async () => ({ content: [{ type: "text", text: roastMyCv() }] }),
  );

  server.registerTool(
    "deep_dive",
    {
      title: "Technical deep dive",
      description:
        "Return my long-form explanation of a technical topic interviewers " +
        "commonly ask about. Currently: `event-loop` (JavaScript & Node.js " +
        "event loop – call stack, microtasks, libuv phases, nextTick, " +
        "setImmediate, thread pool, blocking). Omit `topic` to list topics.",
      inputSchema: {
        topic: z
          .string()
          .optional()
          .describe("Topic slug, e.g. \"event-loop\". Omit to list available topics."),
      },
    },
    async ({ topic }) => ({
      content: [{ type: "text", text: deepDive(topic) }],
    }),
  );

  server.registerTool(
    "verify_claim",
    {
      title: "Verify a claim",
      description:
        "Fact-check a claim about me against the CV. Pass `claim` (e.g. " +
        "\"has microservices experience\") and get back matching evidence with " +
        "links – or an honest \"no direct evidence\" if there is none.",
      inputSchema: {
        claim: z
          .string()
          .describe("The claim to check, e.g. \"knows NestJS\" or \"used Docker\"."),
      },
    },
    async ({ claim }) => ({
      content: [{ type: "text", text: verifyClaim(claim) }],
    }),
  );
}
