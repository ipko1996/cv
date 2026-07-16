-- Anonymous, aggregate-only visitor counter for cv.ipko.hu.
--
-- Three rows, one per audience, each a running total. No IP, no cookie, no
-- dates, no per-visitor rows — nothing tied to a person. That's the whole
-- dataset. (For anything deeper, use the Cloudflare/D1 dashboard.)

CREATE TABLE IF NOT EXISTS counters (
  audience TEXT    NOT NULL PRIMARY KEY,   -- 'human' | 'crawler' | 'bot'
  n        INTEGER NOT NULL DEFAULT 0
);
