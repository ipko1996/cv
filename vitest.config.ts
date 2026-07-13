import { defineConfig } from "vitest/config";

// Phase 1 tools are pure data lookups off `src/data/cv.ts` with no Workers-only
// runtime dependency, so the default Node environment is enough (faster and
// simpler than the workers pool). The MCP Inspector / a live agent are the
// integration gates — see ROADMAP Phase 1.
export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
  },
});
