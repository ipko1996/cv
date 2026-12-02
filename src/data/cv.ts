// SINGLE SOURCE OF TRUTH for cv.ipko.hu.
//
// Everything – every MCP tool response, the cv://full resource, and (Phase 2)
// the HTML / markdown / text renderers – derives from the `cv` object below.
// Update a job once here and it propagates everywhere.

export type Contact = {
  name: string;
  email: string;
  site: string;
  github: string;
  linkedin: string;
};

export type Experience = {
  role: string;
  company: string;
  location: string;
  start: string;
  end: string;
  bullets: string[];
};

export type SkillCategory = "backend" | "frontend" | "devops" | "ai" | "other";

export type Project = {
  name: string;
  url: string;
  stack: string[];
  bullets: string[];
};

export type Education = {
  institution: string;
  qualification: string;
  start: string;
  end: string;
};

export type Language = {
  language: string;
  level: string;
  details?: string;
};

export type CommonQa = {
  question: string;
  answer: string;
};

export type CV = {
  contact: Contact;
  about: string;
  experience: Experience[];
  skills: Record<SkillCategory, string[]>;
  projects: Project[];
  education: Education[];
  languages: Language[];
  availability: {
    openToWork: boolean;
    summary: string;
  };
  // Easter egg – only surfaces at the very bottom of the full markdown CV,
  // where approximately nobody is reading.
  hobbies: string[];
  // Common interview Q&A – baked into the interview_balint prompt so a
  // connecting agent has substantive answers on tap, and indexed in the
  // verify_claim corpus for fact-checking.
  commonQa: CommonQa[];
};

export const cv: CV = {
  contact: {
    name: "Bálint Ipkovich",
    email: "ipkovich.balint.96@gmail.com",
    site: "https://cv.ipko.hu",
    github: "https://github.com/ipko1996",
    linkedin: "https://www.linkedin.com/in/balint-ipkovich/",
  },

  about:
    "Full-stack developer with 4+ years of experience building enterprise and " +
    "client-facing applications. Strong expertise in TypeScript ecosystems, " +
    "microservices, and monorepo architectures. Focused on scalable system " +
    "design, architecture planning, and leveraging AI-assisted workflows for " +
    "rapid prototyping, refactoring, and solution design. Proven ability to " +
    "modernize legacy systems, optimize build processes, and collaborate " +
    "effectively in agile teams.",

  experience: [
    {
      role: "Back-end developer",
      company: "Peak",
      location: "Budapest, Hungary",
      start: "Nov 2024",
      end: "Apr 2026",
      bullets: [
        "Designed and implemented scalable, cloud-based financial services for a major Hungarian bank using NestJS within an Nx monorepo and microservices architecture.",
        "Built backend features with PostgreSQL, Azure Service Bus, Azure Functions, and Blob Storage; used Docker for local development and Azure DevOps for CI/CD.",
        "Wrote unit and integration tests with Jest for every feature, ensuring reliability and compliance.",
        "Navigated strict bank-specific compliance: only internal solutions or fully supported external tools, regular security checks, and proactive maintenance of legacy code.",
        "Collaborated in a 10-member agile team (Jira, Confluence) – contributed to feature development, refactoring, and query optimization.",
        "Reduced build complexity and improved maintainability by restructuring modules to better align with the monorepo architecture.",
        "Leveraged AI-assisted development tools (Cursor, GitHub Copilot) for rapid MVP prototyping, implementation planning, and refactoring, improving development speed while maintaining code quality and compliance standards.",
      ],
    },
    {
      role: "Front-end web developer",
      company: "QT Logistics Group Kft.",
      location: "Budapest, Hungary",
      start: "Jun 2024",
      end: "Oct 2024",
      bullets: [
        "Developed the client-side of logistics software using TypeScript, React, and Redux Toolkit; implemented complex forms with react-hook-form and ensured security best practices.",
        "Participated in UI/UX decisions and built reusable, accessible components using Material-UI (MUI).",
        "Worked closely with the backend team to rapidly adapt to changing client requirements.",
        "Used Vercel's v0 AI platform early on for rapid UI prototyping and component sketching, accelerating design-to-development handoff and enabling early stakeholder feedback on complex interface layouts.",
        "Used Kanban, GitLab, and GitLab Pipelines for CI/CD and effective ticket management.",
      ],
    },
    {
      role: "Full Stack web developer",
      company: "CAE Healthcare Kft.",
      location: "Veszprém, Hungary",
      start: "Mar 2023",
      end: "May 2024",
      bullets: [
        "Developed and enhanced medical simulation training software, working with a mix of legacy (Perl, SVN) and modern (Angular, Docker, Azure DevOps) technologies.",
        "Contributed to a monolith architecture gradually being migrated to microservices and Docker.",
        "Worked in multiple agile teams (SCRUM/Kanban) using Jira and Confluence on a 15+ year old codebase.",
        "Wrote Python tooling to automate repetitive development tasks, improving team productivity.",
        "Used ChatGPT as a pair-programming aid for interpreting legacy Perl code, generating Python automation scripts, and troubleshooting build issues in the monolith-to-microservices migration.",
      ],
    },
    {
      role: "Full Stack Developer",
      company: "University of Pannonia",
      location: "Veszprém, Hungary",
      start: "May 2022",
      end: "Mar 2023",
      bullets: [
        "Built REST APIs and full-stack web applications from scratch to production using Angular, NestJS, Prisma ORM, and GitLab.",
        "Collaborated with international clients and embraced agile/Kanban methodologies using YouTrack and JetBrains products.",
        "Delivered projects on time within a small, cross-functional team.",
      ],
    },
  ],

  skills: {
    backend: [
      "TypeScript",
      "Node.js",
      "NestJS",
      "PostgreSQL",
      "Prisma",
      "REST APIs",
      "Microservices",
    ],
    frontend: [
      "React",
      "Next.js",
      "Angular",
      "Redux Toolkit",
      "Tailwind CSS",
      "shadcn",
    ],
    devops: [
      "Docker",
      "Azure DevOps (CI/CD)",
      "GitLab CI/CD",
      "Nx Monorepo",
      "Azure Functions",
      "Blob Storage",
    ],
    ai: [
      "Cursor",
      "Claude",
      "ChatGPT",
      "GitHub Copilot",
      "Prompt Engineering",
      "AI-assisted Development",
    ],
    other: ["Python", "SQL/NoSQL", "Git", "SVN", "Jira", "Confluence", "Figma"],
  },

  projects: [
    {
      name: "cv.ipko.hu – this CV",
      // TODO: swap in the public GitHub repo link once it's up.
      url: "https://cv.ipko.hu",
      stack: ["Hono", "Cloudflare Workers", "MCP", "TypeScript", "Zod"],
      bullets: [
        "The site you're reading this from: a self-aware CV that serves humans a pretty page, bots a clean one, and AI agents a real MCP server on /mcp so they can interview me via tools.",
        "One Hono Worker, no frontend framework, no database, and deliberately no LLM – the connecting agent's model is the brain; the server only does pure data lookups.",
      ],
    },
    {
      name: "Cloudified",
      url: "https://cloudified.vercel.app",
      stack: ["Next.js", "React", "MongoDB", "Figma", "RAWG API"],
      bullets: [
        "A web app that checks whether a game is playable on cloud gaming services (e.g., GeForce Now). Uses the RAWG API for game data.",
        "An earlier version is available on GitHub.",
      ],
    },
    {
      name: "Zona-api",
      url: "https://github.com/ipko1996/zona-api-v2",
      stack: ["Python", "Docker", "EasyOCR"],
      bullets: [
        "Extracts weekly menu data from Facebook images using OCR and serves it as JSON or HTML tables.",
        "Containerized with Docker for easy deployment; built for a local restaurant.",
      ],
    },
    {
      name: "Zona-api in monorepo architecture",
      url: "https://github.com/ipko1996/ebedmano",
      stack: ["Docker", "Nx", "Node.js", "TypeScript", "Google Cloud Vision"],
      bullets: [
        "Refactored the original Zona API into an Nx-based monorepo with separated services for OCR (Google Cloud Vision), push notifications, and API handling.",
        "All services containerized with Docker, including database and backend, with automated notifications to Microsoft Teams channels.",
      ],
    },
    {
      name: "Additional & Hobby Projects",
      url: "https://github.com/ipko1996",
      stack: ["Java", "C++", "Pascal", "Raspberry Pi"],
      bullets: [
        "Includes university projects (Java, C++) and a Raspberry Pi used as a DNS server or database host.",
        "One of my first larger projects (2014): a console-based Tetris in Pascal.",
      ],
    },
  ],

  education: [
    {
      institution: "University of Pannonia",
      qualification: "BSc in Computer Science",
      start: "2019",
      end: "2023",
    },
    {
      institution:
        "Kőszeg High School, Technical College, Vocational Training School and College",
      qualification: "High school graduation (IT major)",
      start: "2012",
      end: "2016",
    },
  ],

  languages: [
    { language: "Hungarian", level: "Native" },
    {
      language: "English",
      level: "B2 (Upper-Intermediate)",
      details:
        "Can grasp complex ideas across concrete and abstract topics, including " +
        "technical discussions in the field. Can interact fluently with native " +
        "speakers, produce detailed texts on various subjects, and weigh " +
        "advantages and disadvantages of different options.",
    },
  ],

  availability: {
    openToWork: true,
    summary:
      "Open to full-stack / backend roles (TypeScript, NestJS, Node.js) – " +
      "remote or Budapest-based. Reachable at the contact details below.",
  },

  hobbies: ["Learning to play the guitar"],

  commonQa: [
    {
      question: "What drove you to build your CV as an MCP server?",
      answer:
        "It's a systems-thinking exercise. A PDF is a dead artifact – it can't answer follow-up questions, can't be queried, can't adapt to the role. Turning my CV into queryable tools that an AI agent can interview forces me to think about my career as structured data, not just a pretty document. It's also a working demo: if you're hiring for a backend role, here's a real, deployed server I built that exposes a well-structured API. That says more than a bullet point ever could.",
    },
    {
      question: "At Peak you worked on banking compliance with Azure microservices. What was the hardest technical constraint?",
      answer:
        "The bank's compliance requirements meant every tool, library, and service had to be pre-approved internally – no pulling arbitrary npm packages, no external SaaS, no quick Cloudflare workaround. Azure was the walled garden and everything had to live inside it. The hardest part was balancing that constraint with modern development speed. Getting a new Azure Service Bus configuration approved for a message-driven flow could take days. I learned to prototype on paper first – diagram the message flows, edge cases, and failure modes – before touching code. That upfront clarity saved weeks of rework when the approved solution landed differently than expected.",
    },
    {
      question: "You've done frontend and backend. Where do you feel strongest?",
      answer:
        "Backend, without question. NestJS, Node.js, PostgreSQL, message queues, microservice boundaries – that's where I think most clearly. I'm perfectly capable on the frontend (React, Angular, building accessible UIs), and I enjoy it in small doses, but my gut is in backend architecture and data flow. I'd describe myself as a backend developer who can ship a frontend when needed, rather than a true full-stack generalist.",
    },
    {
      question: "What's your philosophy on dealing with legacy code?",
      answer:
        "Respect for what works. A 15-year-old Perl monolith that processes medical simulations correctly every day earned its place – it's not technical debt, it's technical investment that paid off. My approach is: read first, understand the patterns and the domain logic, then refactor surgically as part of regular feature work. Never rewrite from scratch unless you deeply understand what the old system actually does, including the undocumented edge cases. At CAE Healthcare I learned this the hard way: a small change in a legacy Perl script could ripple into Angular frontends and Python automation tooling in ways nobody expected. Slow, careful, test-covered increments win.",
    },
    {
      question: "How do you use AI tools in your workflow, and where do you draw the line?",
      answer:
        "I use them heavily for acceleration: prototyping UI layouts (v0), scaffolding test files, interpreting unfamiliar legacy code (ChatGPT for Perl at CAE), generating boilerplate, rubber-ducking architecture decisions. The line is: never paste code that touches production data or credentials into a public model, never trust generated code without review, and never use AI as a substitute for understanding the system. It's a force multiplier for someone who already knows what they're doing – it won't turn a bad developer into a good one.",
    },
    {
      question: "What's the biggest mistake you've made and what did you learn?",
      answer:
        "Early on I overengineered. I built abstractions for problems that hadn't happened yet. At one point I designed a multi-step event-driven flow with retry queues and dead-letter handling for a feature that two users would ever see. The project shipped late and the complexity made it hard to onboard teammates. What I learned: start with the simplest thing that works for today's requirements, but write it cleanly enough that tomorrow's complexity has a clear place to land. YAGNI isn't an excuse for sloppy code – it's a discipline.",
    },
    {
      question: "How do you handle technical debt?",
      answer:
        "I triage it: some debt accrues interest (hot paths, frequently changed modules), some is just dormant old code nobody touches. I fix the former whenever I'm in that part of the codebase – leave the campsite cleaner than you found it. For systemic debt, I advocate for dedicated cleanup sprints or bake improvements into feature estimation instead of pretending they're fast to deliver. At Peak, I reduced build complexity by restructuring misaligned monorepo modules over several sprints – not as a standalone refactor-everything project, but as part of evolving the architecture toward where the team was already heading.",
    },
    {
      question: "What makes a good code review, and what's your style?",
      answer:
        "A good review focuses on design, correctness, and maintainability – not formatting or personal preference. When I review: I read the diff to understand the intent first, then ask questions instead of making demands (\"could this edge case happen if…\" instead of \"this is wrong\"). I call out things I genuinely think are issues, but I also highlight good patterns when I see them. When I receive reviews: I don't argue style. If a reviewer feels strongly about something and it doesn't break anything, I change it and move on.",
    },
    {
      question: "What's your ideal team size and process?",
      answer:
        "Small enough that everyone can hold the full system in their head – say 4-8 developers per codebase. Bigger than that and you need formal interface contracts. Process-wise: Kanban with clear swimlanes, lightweight standups that aren't status reports for a manager, retrospectives that actually produce action items. I've been in teams where agile meant six ceremonies a week and zero shipped features – I'll take a whiteboard and a CI pipeline over that any day.",
    },
    {
      question: "Where do you want to be in 3-5 years, technically?",
      answer:
        "Senior to staff-level, with deeper expertise in distributed systems – event sourcing, CQRS, observability patterns, maybe Rust or Go as a second backend language. I want to be the person who can look at a messy architecture diagram and immediately see where the bottlenecks and failure domains are. Possibly team lead, but I never want to be pure management – I need to stay hands-on with code. If I'm not shipping, I'm not learning.",
    },
    {
      question: "Why NestJS? What draws you to that ecosystem?",
      answer:
        "Structure at scale. NestJS gives you dependency injection, modules, guards, interceptors, pipes – all the patterns that make a codebase navigable when it grows beyond a dozen endpoints. It's opinionated in a way that reduces decision fatigue on a team: there's a clear way to structure a controller, a service, a module. TypeScript-first is non-negotiable for me at this point; the type system catches entire categories of bugs before they reach production. And the NestJS + Nx monorepo combination scales from a single service to a full microservice fleet without rearchitecting.",
    },
    {
      question: "Can you explain how the event loop works in JavaScript, and what's different in Node.js?",
      answer:
        "Ah, the question every Node.js interview eventually wanders into – so I'll keep it short and save the lecture for later. JavaScript runs my code on one thread with one call stack, and nothing interrupts a function until it finishes, which is how a single innocent while loop can take down an entire API. Anything slow (timers, network, disk) gets handed off to the host – the browser, or libuv in Node – which does the waiting and queues a callback when it's done. The event loop runs one queued task at a time, and after each one it drains every pending microtask (promises, await continuations), which is why a resolved promise always cuts in line ahead of setTimeout(fn, 0). Node then adds phases (timers → poll → check), process.nextTick – which cuts in line ahead of the promises that cut in line – and a thread pool for fs and crypto, because \"single-threaded\" was always more of a vibe than a fact. The practical lesson: don't block the loop, or every other request waits politely behind your for loop. If you want the unabridged director's cut – libuv phases, the setImmediate-vs-setTimeout coin flip, a what-does-this-print puzzle – I may have over-prepared: call deep_dive with topic \"event-loop\" on this MCP server.",
    },
    {
      question: "This CV site has no database, no frontend framework, and deliberately no LLM. What's the thinking?",
      answer:
        "Constraints breed focus. One Hono Worker running on Cloudflare's edge, one TypeScript file as the data source, zero moving parts to maintain, zero infrastructure to pay for, zero databases to back up. The connecting agent's model is the brain – my server is just pure data lookups. It's also a philosophical choice: I'm not trying to AI-wash a résumé. I'm giving an AI agent the tools to discover the truth about my experience, using its own reasoning. That's honest, and it's a better demo than any LLM wrapper I could build.",
    },
  ],
};

// --- Derived helpers ---------------------------------------------------------

const CATEGORY_LABELS: Record<SkillCategory, string> = {
  backend: "Backend",
  frontend: "Frontend",
  devops: "DevOps & Tools",
  ai: "AI & Productivity",
  other: "Other",
};

export function skillCategoryLabel(category: SkillCategory): string {
  return CATEGORY_LABELS[category];
}

/**
 * Render the full CV as clean markdown. Backs the `cv://full` MCP resource now,
 * and is reused by the markdown renderer in Phase 2.
 */
export function cvToMarkdown(data: CV = cv): string {
  const { contact } = data;
  const lines: string[] = [];

  lines.push(`# ${contact.name}`);
  lines.push("");
  lines.push(
    `${contact.email} · ${contact.site} · ${contact.github} · ${contact.linkedin}`,
  );
  lines.push("");

  lines.push("> **Don't scrape me – interview me.**");
  lines.push(`> Live MCP server: ${contact.site}/mcp`);
  lines.push("> Tools: get_experience, get_skills, get_projects, get_education, check_availability, verify_claim, roast_my_cv, deep_dive — plus resource cv://full");
  lines.push("> No LLM on the server side — your model is the brain.");
  lines.push("");

  lines.push("## About");
  lines.push("");
  lines.push(data.about);
  lines.push("");

  lines.push("## Skills");
  lines.push("");
  for (const category of Object.keys(data.skills) as SkillCategory[]) {
    lines.push(`- **${skillCategoryLabel(category)}**: ${data.skills[category].join(", ")}`);
  }
  lines.push("");

  lines.push("## Experience");
  lines.push("");
  for (const job of data.experience) {
    lines.push(
      `### ${job.role} – ${job.company}, ${job.location} (${job.start} – ${job.end})`,
    );
    for (const bullet of job.bullets) lines.push(`- ${bullet}`);
    lines.push("");
  }

  lines.push("## Projects");
  lines.push("");
  for (const project of data.projects) {
    lines.push(`### ${project.name} – ${project.url}`);
    lines.push(`_${project.stack.join(", ")}_`);
    for (const bullet of project.bullets) lines.push(`- ${bullet}`);
    lines.push("");
  }

  lines.push("## Education");
  lines.push("");
  for (const edu of data.education) {
    lines.push(`- **${edu.institution}** – ${edu.qualification} (${edu.start} – ${edu.end})`);
  }
  lines.push("");

  lines.push("## Languages");
  lines.push("");
  for (const lang of data.languages) {
    lines.push(`- **${lang.language}**: ${lang.level}${lang.details ? ` – ${lang.details}` : ""}`);
  }
  lines.push("");

  // Easter egg: a quiet footnote for whoever actually read this far.
  if (data.hobbies.length > 0) {
    lines.push("---");
    lines.push("");
    lines.push(`_Off the clock: ${data.hobbies.join(", ").toLowerCase()}. Nobody asked, but you scrolled all the way down here, so – congrats, you found it._`);
    lines.push("");
  }

  return lines.join("\n").trimEnd() + "\n";
}
