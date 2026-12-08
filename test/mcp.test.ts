import { describe, it, expect } from "vitest";
import {
  getExperience,
  getSkills,
  getProjects,
  getEducation,
  checkAvailability,
  roastMyCv,
  verifyClaim,
  deepDive,
} from "../src/mcp/tools";
import { cv, cvToMarkdown } from "../src/data/cv";
import { buildInterviewPrompt } from "../src/mcp/prompts";
import app from "../src/index";

describe("get_experience", () => {
  it("returns all jobs by default", () => {
    const text = getExperience();
    for (const job of cv.experience) {
      expect(text).toContain(job.company);
    }
  });

  it("filters to a single employer (case-insensitive)", () => {
    const text = getExperience("peak");
    expect(text).toContain("Peak");
    expect(text).not.toContain("CAE Healthcare");
  });

  it("degrades gracefully for an unknown employer", () => {
    const text = getExperience("Google");
    expect(text).toContain("No experience entry matches");
    expect(text).toContain("Peak"); // lists known employers
  });
});

describe("get_skills", () => {
  it("returns every category by default", () => {
    const text = getSkills();
    expect(text).toContain("Backend");
    expect(text).toContain("AI & Productivity");
    expect(text).toContain("NestJS");
  });

  it("filters by category key", () => {
    const text = getSkills("backend");
    expect(text).toContain("NestJS");
    expect(text).not.toContain("Figma");
  });

  it("filters by human-readable label", () => {
    const text = getSkills("AI & Productivity");
    expect(text).toContain("Cursor");
  });

  it("reports unknown categories", () => {
    const text = getSkills("astrology");
    expect(text).toContain("Unknown skill category");
  });
});

describe("get_projects / get_education / check_availability", () => {
  it("lists projects with links", () => {
    const text = getProjects();
    expect(text).toContain("Cloudified");
    expect(text).toContain("https://github.com/ipko1996/ebedmano");
  });

  it("includes this CV project itself", () => {
    const text = getProjects();
    expect(text).toContain("cv.ipko.hu");
    expect(text).toContain("MCP");
  });

  it("lists education", () => {
    const text = getEducation();
    expect(text).toContain("University of Pannonia");
    expect(text).toContain("BSc in Computer Science");
  });

  it("reports availability with contact info", () => {
    const text = checkAvailability();
    expect(text).toContain("Open to work");
    expect(text).toContain(cv.contact.email);
  });
});

describe("roast_my_cv", () => {
  it("returns multiple pre-written zingers", () => {
    const text = roastMyCv();
    expect(text.split("\n").length).toBeGreaterThanOrEqual(3);
    expect(text).toContain("•");
  });
});

describe("verify_claim", () => {
  it("finds evidence for a real claim", () => {
    const text = verifyClaim("has microservices experience");
    expect(text).toContain("Evidence for");
    // microservices shows up in the Peak role and skills
    expect(text.toLowerCase()).toContain("microservices");
  });

  it("finds evidence for a specific technology", () => {
    const text = verifyClaim("knows NestJS");
    expect(text).toContain("Evidence for");
    expect(text).toContain("NestJS");
  });

  it("is honest when there is no evidence", () => {
    const text = verifyClaim("professional underwater basket weaving");
    expect(text).toContain("No direct evidence");
    expect(text).toContain(cv.contact.github);
  });

  it("rejects vague claims", () => {
    const text = verifyClaim("the and with");
    expect(text).toContain("too vague");
  });

  it("surfaces the guitar hobby on a pointed question", () => {
    const text = verifyClaim("does he play a musical instrument like guitar");
    expect(text).toContain("Evidence for");
    expect(text.toLowerCase()).toContain("guitar");
  });

  it("keeps hobbies out of the structured tools", () => {
    // the easter egg must not leak into skills or projects
    expect(getSkills().toLowerCase()).not.toContain("guitar");
    expect(getProjects().toLowerCase()).not.toContain("guitar");
  });

  it("surfaces interview Q&A in the claim corpus", () => {
    const text = verifyClaim("philosophy on legacy code Perl monolith");
    expect(text).toContain("Evidence for");
    expect(text).toContain("Interview Q&A");
  });

  it("matches AI tool workflow claims against interview Q&A", () => {
    const text = verifyClaim("uses AI tools for prototyping and scaffolding");
    expect(text).toContain("Evidence for");
    expect(text.toLowerCase()).toContain("ai");
  });
});

describe("deep_dive", () => {
  it("lists available topics when called without one", () => {
    const text = deepDive();
    expect(text).toContain("Available deep dives");
    expect(text).toContain("event-loop");
  });

  it("returns the long-form event loop explanation", () => {
    const text = deepDive("event-loop");
    expect(text).toContain("# The JavaScript & Node.js event loop");
    for (const term of ["libuv", "process.nextTick", "setImmediate", "microtask", "UV_THREADPOOL_SIZE"]) {
      expect(text).toContain(term);
    }
    expect(text.length).toBeGreaterThan(8000); // it's meant to be the long version
  });

  it("matches aliases case-insensitively", () => {
    expect(deepDive("Event Loop")).toBe(deepDive("event-loop"));
    expect(deepDive("node_event_loop")).toBe(deepDive("event-loop"));
  });

  it("reports unknown topics honestly and lists what exists", () => {
    const text = deepDive("quantum blockchain");
    expect(text).toContain('No deep dive on "quantum blockchain"');
    expect(text).toContain("event-loop");
  });

  it("is pointed to from the short event loop interview answer", () => {
    const qa = cv.commonQa.find((q) => q.question.toLowerCase().includes("event loop"));
    expect(qa).toBeDefined();
    expect(qa!.answer).toContain("deep_dive");
    expect(qa!.answer.length).toBeLessThan(deepDive("event-loop").length / 5); // short vs long
  });
});

describe("interview_balint prompt", () => {
  it("seeds an evidence-based interview that drives the tools", () => {
    const text = buildInterviewPrompt();
    expect(text).toContain("Bálint Ipkovich");
    expect(text).toContain("verify_claim"); // tells the agent to pressure-test claims
    expect(text).toContain("check_availability");
    expect(text.toLowerCase()).toContain("hire"); // ends with a recommendation
    expect(text).not.toContain("programming languages are just tools");
    expect(text).toContain("pre-answered common interview questions"); // Q&A reference included
    expect(text).toContain("systems-thinking exercise"); // actual Q&A content
    expect(text).toContain("deep_dive"); // points the agent at the long-form answers
  });

  it("threads an optional focus into the prompt", () => {
    const text = buildInterviewPrompt("the senior NestJS role");
    expect(text).toContain("the senior NestJS role");
    expect(text).toContain("programming languages are just tools");
    expect(text).toContain("pre-answered common interview questions"); // Q&A also present with focus
  });
});

describe("cv://full resource content", () => {
  it("renders non-empty markdown covering all sections", () => {
    const md = cvToMarkdown();
    expect(md).toContain("# Bálint Ipkovich");
    expect(md).toContain("## Experience");
    expect(md).toContain("## Projects");
    expect(md).toContain("## Education");
    expect(md.length).toBeGreaterThan(500);
  });

  it("hides the guitar easter egg at the very bottom", () => {
    const md = cvToMarkdown();
    expect(md.toLowerCase()).toContain("guitar");
    // it's an easter egg: it lives after every real section
    expect(md.toLowerCase().indexOf("guitar")).toBeGreaterThan(
      md.indexOf("## Languages"),
    );
  });
});

describe("/mcp endpoint (integration smoke)", () => {
  it("responds to a JSON-RPC initialize with the server identity", async () => {
    const res = await app.request("/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "vitest", version: "1.0.0" },
        },
      }),
    });

    expect(res.status).toBe(200);
    // Works whether the transport replies with application/json or SSE – the
    // initialize result carries serverInfo.name = "cv-ipko".
    const body = await res.text();
    expect(body).toContain("cv-ipko");
  });

  it("counts an initialize as one MCP connection, and nothing else", async () => {
    // A fake D1 that records which bucket each +1 goes to, and an execution
    // context that collects the fire-and-forget promises so the test can await them.
    const buckets: unknown[] = [];
    const db = {
      prepare: () => ({ bind: (b: unknown) => ({ run: async () => void buckets.push(b) }) }),
    } as unknown as D1Database;
    const pending: Promise<unknown>[] = [];
    const ctx = { waitUntil: (p: Promise<unknown>) => void pending.push(p), passThroughOnException() {}, props: {} };
    const post = (body: unknown) =>
      app.request(
        "/mcp",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
          body: JSON.stringify(body),
        },
        { DB: db },
        ctx as unknown as ExecutionContext,
      );

    const init = await post({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "vitest", version: "1.0.0" } },
    });
    expect(await init.text()).toContain("cv-ipko"); // the transport still got the body
    await post({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    await Promise.all(pending);
    expect(buckets).toEqual(["mcp"]);
  });

  it("serves the GET / pointer to /mcp", async () => {
    const res = await app.request("/");
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("/mcp");
  });
});
