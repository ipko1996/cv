import { describe, it, expect } from "vitest";
import {
  machines,
  machinesRatio,
  formatInt,
  recordHit,
  readTotals,
  isMcpInitialize,
  type Totals,
} from "../src/lib/stats";
import { renderStatsPage, homepageStatsLine } from "../src/render/stats";

const T = (human: number, crawler: number, bot: number, mcp = 0): Totals => ({ human, crawler, bot, mcp });

describe("stats pure helpers", () => {
  it("machines() = crawlers + bots", () => {
    expect(machines(T(10, 3, 40))).toBe(43);
  });

  it("machinesRatio() frames the human-vs-machine story", () => {
    expect(machinesRatio(T(0, 0, 0))).toContain("no visitors");
    expect(machinesRatio(T(0, 1, 9))).toContain("not a single human");
    expect(machinesRatio(T(10, 0, 2740))).toContain("274× more machines");
    expect(machinesRatio(T(100, 0, 10))).toContain("humans still ahead");
  });

  it("isMcpInitialize() spots a connection, alone or in a batch, and nothing else", () => {
    expect(isMcpInitialize({ jsonrpc: "2.0", id: 1, method: "initialize" })).toBe(true);
    expect(isMcpInitialize([{ method: "notifications/initialized" }, { method: "initialize" }])).toBe(true);
    expect(isMcpInitialize({ jsonrpc: "2.0", id: 2, method: "tools/call" })).toBe(false);
    expect(isMcpInitialize({ method: "notifications/initialized" })).toBe(false);
    expect(isMcpInitialize(null)).toBe(false);
    expect(isMcpInitialize("initialize")).toBe(false);
  });

  it("formatInt() groups thousands", () => {
    expect(formatInt(3847)).toBe("3,847");
  });
});

describe("D1-guarded access (no binding → safe defaults)", () => {
  it("recordHit no-ops without a DB (never throws)", async () => {
    await expect(recordHit(undefined, "human")).resolves.toBeUndefined();
  });

  it("readTotals returns zeros without a DB", async () => {
    expect(await readTotals(undefined)).toEqual(T(0, 0, 0, 0));
  });

  it("readTotals reads the mcp row next to the audiences and ignores unknown rows", async () => {
    const rows = [
      { audience: "human", n: 5 },
      { audience: "bot", n: 40 },
      { audience: "mcp", n: 3 },
      { audience: "something-else", n: 99 },
    ];
    const db = { prepare: () => ({ all: async () => ({ results: rows }) }) } as unknown as D1Database;
    expect(await readTotals(db)).toEqual(T(5, 0, 40, 3));
  });
});

describe("stats renderers", () => {
  it("homepageStatsLine shows both counts and links to /stats", () => {
    const line = homepageStatsLine(T(14, 3, 3844));
    expect(line).toContain("14");
    expect(line).toContain("3,847"); // machines = 3 + 3844
    expect(line).toContain("/stats");
  });

  it("renderStatsPage shows the three totals + anonymity note, no breakdowns", () => {
    const html = renderStatsPage(T(14, 3, 3844));
    expect(html).toContain("3,844"); // bot total
    expect(html).toContain("humans");
    expect(html).toContain("crawlers");
    expect(html).toContain("bots");
    expect(html.replace(/\s+/g, " ")).toContain("No IP is stored, no cookie is set");
    expect(html).toContain("/stats.json");
    expect(html).toContain('name="robots" content="noindex"'); // keep stats out of search
    // simplified: no country / month / year breakdowns
    expect(html).not.toContain("By country");
    expect(html).not.toContain("By month");
  });

  it("renderStatsPage shows the MCP connections under the bars, not in them", () => {
    const html = renderStatsPage(T(14, 3, 3844, 27));
    expect(html).toContain("<strong>27</strong> MCP connections");
    expect(html.indexOf('class="mcp"')).toBeGreaterThan(html.indexOf('class="bars"'));
    expect(renderStatsPage(T(0, 0, 0, 1))).toContain("MCP connection —");
    expect(html.replace(/\s+/g, " ")).toContain("Four anonymous numbers");
  });
});
