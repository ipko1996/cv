// Anonymous, aggregate-only visitor counter.
//
// Every GET / does a single +1 to one of three audience buckets (human /
// crawler / bot) in D1 — no IP, no cookie, no dates, no per-visitor rows,
// nothing tied to a person. That's the whole dataset. Every function is guarded:
// with no D1 binding (tests / local without a database) writes no-op and reads
// return zeros, so the app runs fine anywhere.

import type { Audience } from "./negotiate";

export type Totals = { human: number; crawler: number; bot: number };

const ZERO: Totals = { human: 0, crawler: 0, bot: 0 };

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
    if (r.audience === "human" || r.audience === "crawler" || r.audience === "bot") {
      t[r.audience] = Number(r.n) || 0;
    }
  }
  return t;
}

/** Increment the counter for one visit. No-op without a DB. Never throws. */
export async function recordHit(
  db: D1Database | undefined,
  audience: Audience,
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

/** All-time totals per audience. Zeros without a DB. */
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
