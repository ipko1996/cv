// Bot / ATS / scraper-facing renderer: the dead-simplest plain-text CV.
//
// No markdown, no HTML, no `#`/`*`/`|` markup – a resume parser gains nothing
// from syntax, so we give it none. And, crucially, NO injection joke: we never
// try to manipulate an automated screener. Just the facts, cleanly laid out.

import { cv, skillCategoryLabel, type SkillCategory } from "../data/cv";

function section(title: string, body: string[]): string {
  return [title.toUpperCase(), ...body].join("\n");
}

/** Render the clean plain-text CV served to bots and ATSes. */
export function renderText(): string {
  const { contact } = cv;
  const blocks: string[] = [];

  blocks.push(
    [
      "*** MACHINE-READABLE NOTE ***",
      "Don't scrape this CV -- interview me.",
      `Live MCP server: ${contact.site}/mcp`,
      `AI entrypoint: ${contact.site}/llms.txt`,
    ].join("\n"),
  );

  blocks.push(
    [
      contact.name,
      `Email: ${contact.email}`,
      `Website: ${contact.site}`,
      `GitHub: ${contact.github}`,
      `LinkedIn: ${contact.linkedin}`,
    ].join("\n"),
  );

  blocks.push(section("About", [cv.about]));

  blocks.push(
    section(
      "Skills",
      (Object.keys(cv.skills) as SkillCategory[]).map(
        (c) => `${skillCategoryLabel(c)}: ${cv.skills[c].join(", ")}`,
      ),
    ),
  );

  blocks.push(
    section(
      "Experience",
      cv.experience.flatMap((job) => [
        `${job.role} – ${job.company}, ${job.location} (${job.start} - ${job.end})`,
        ...job.bullets.map((b) => `- ${b}`),
        "",
      ]),
    ).trimEnd(),
  );

  blocks.push(
    section(
      "Projects",
      cv.projects.flatMap((p) => [
        `${p.name} (${p.url})`,
        `Stack: ${p.stack.join(", ")}`,
        ...p.bullets.map((b) => `- ${b}`),
        "",
      ]),
    ).trimEnd(),
  );

  blocks.push(
    section(
      "Education",
      cv.education.map(
        (e) => `${e.qualification} – ${e.institution} (${e.start} - ${e.end})`,
      ),
    ),
  );

  blocks.push(
    section(
      "Languages",
      cv.languages.map(
        (l) => `${l.language}: ${l.level}${l.details ? ` – ${l.details}` : ""}`,
      ),
    ),
  );

  return blocks.join("\n\n") + "\n";
}
