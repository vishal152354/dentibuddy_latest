import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/api/**/*.api.test.ts"],
    environment: "node",
    reporters: ["default", "junit"],
    outputFile: { junit: "tests/reports/api-results.xml" },
    // These hit a real running server over HTTP; some share state (bookings, seeded data).
    fileParallelism: false,
  },
});
