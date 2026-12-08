// Anonymous, aggregate-only visitor counter.
//
// Every GET / does a single +1 to one of three audience buckets (human /
// crawler / bot) in D1, and every MCP connection (an `initialize` on /mcp) a +1
// to a fourth, `mcp` — no IP, no cookie, no dates, no per-visitor rows, nothing
// tied to a person. That's the whole dataset. The `counters` table is one row
// per bucket, so a new bucket needs no migration: its first +1 inserts the row. Every function is guarded:
// with no D1 binding (tests / local without a database) writes no-op and reads
// return zeros, so the app runs fine anywhere.

import type { Audience } from "./negotiate";

/** A counter bucket: one of the page audiences, or `mcp` for MCP connections. */
export type Bucket = Audience | "mcp";

export type Totals = { human: number; crawler: number; bot: number; mcp: number };

const ZERO: Totals = { human: 0, crawler: 0, bot: 0, mcp: 0 };
const BUCKETS: readonly Bucket[] = ["human", "crawler", "bot", "mcp"];

/**
 * True if a JSON-RPC message (or batch) on /mcp opens a connection. Every MCP
 * client starts with `initialize`, so counting these counts connecting agents,
 * not their individual tool calls.
 */
export function isMcpInitialize(msg: unknown): boolean {
  const isInit = (m: unknown) =>
    typeof m === "object" && m !== null && (m as { method?: unknown }).method === "initialize";
  return Array.isArray(msg) ? msg.some(isInit) : isInit(msg);
}

/** "Machines" = crawlers + bots. Humans are humans. */
export function machines(t: Totals): number {
  return t.crawler + t.bot;
}

/** A fun human-readable ratio, e.g. "274× more machines than humans". */
export function machinesRatio(t: Totals): string {
  const m = machines(t);
  if (t.human === 0) return m === 0 ? "no visitors yet" : "∞ — not a single human yet";
  const r = m / t.human;
  if (r < 1) return `humans still ahead (${(t.human / Math.max(m, 1)).toFixed(1)}× the machines)`;
  return `${r.toFixed(r < 10 ? 1 : 0)}× more machines than humans`;
}

export function formatInt(n: number): string {
  return n.toLocaleString("en-US");
}

function rowsToTotals(rows: { audience: string; n: number }[]): Totals {
  const t: Totals = { ...ZERO };
  for (const r of rows) {
    const bucket = BUCKETS.find((b) => b === r.audience);
    if (bucket) t[bucket] = Number(r.n) || 0;
  }
  return t;
}

/** Increment one bucket's counter. No-op without a DB. Never throws. */
export async function recordHit(
  db: D1Database | undefined,
  audience: Bucket,
): Promise<void> {
  if (!db) return;
  try {
    await db
      .prepare(
        "INSERT INTO counters (audience, n) VALUES (?1, 1) " +
          "ON CONFLICT(audience) DO UPDATE SET n = n + 1",
      )
      .bind(audience)
      .run();
  } catch {
    // A failed/limited write must never break a page render.
  }
}

/** All-time totals per bucket. Zeros without a DB. */
export async function readTotals(db: D1Database | undefined): Promise<Totals> {
  if (!db) return { ...ZERO };
  try {
    const { results } = await db
      .prepare("SELECT audience, n FROM counters")
      .all<{ audience: string; n: number }>();
    return rowsToTotals(results ?? []);
  } catch {
    return { ...ZERO };
  }
}
