import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx"],
    environment: "jsdom",
    fileParallelism: false, // živi testovi dijele bazu; serijski rad uklanja tajmaute pod opterećenjem
    testTimeout: 30000, // testovi protiv žive baze pod opterećenjem
    hookTimeout: 30000,
    setupFiles: ["tests/setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/components/ui/**",
        "**/*.d.ts",
        "**/*.config.*",
        "src/app/dev/**",
        // Guest route: server components + server-only fetch cannot run in jsdom
        "src/app/m/**",
        "src/lib/guest/fetch.ts",
      ],
      thresholds: { lines: 90, functions: 90, branches: 90 },
    },
  },
});
