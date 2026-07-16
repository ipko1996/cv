import { describe, it, expect } from "vitest";
import {
  machines,
  machinesRatio,
  formatInt,
  recordHit,
  readTotals,
  type Totals,
} from "../src/lib/stats";
import { renderStatsPage, homepageStatsLine } from "../src/render/stats";

const T = (human: number, crawler: number, bot: number): Totals => ({ human, crawler, bot });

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

  it("formatInt() groups thousands", () => {
    expect(formatInt(3847)).toBe("3,847");
  });
});

describe("D1-guarded access (no binding → safe defaults)", () => {
  it("recordHit no-ops without a DB (never throws)", async () => {
    await expect(recordHit(undefined, "human")).resolves.toBeUndefined();
  });

  it("readTotals returns zeros without a DB", async () => {
    expect(await readTotals(undefined)).toEqual(T(0, 0, 0));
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
});
