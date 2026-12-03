import { defineConfig } from "vitest/config";

// The existing suite is `node --test` over test/*.test.js (against dist); vitest owns test/vitest.
export default defineConfig({
  test: {
    include: ["test/vitest/**/*.test.{ts,tsx}"],
    environment: "happy-dom",
  },
});
