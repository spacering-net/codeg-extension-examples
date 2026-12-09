import { defineConfig } from "vitest/config"

// Process code runs in Node. The iframe pages' tests (`*.test.tsx`) say
// `// @vitest-environment jsdom` in their first line.
export default defineConfig({
  test: {
    include: [
      "test/**/*.test.ts",
      "*/test/**/*.test.ts",
      "*/test/**/*.test.tsx",
    ],
    environment: "node",
  },
})
