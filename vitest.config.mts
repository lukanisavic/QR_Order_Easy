import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx"],
    environment: "jsdom",
    fileParallelism: false, // živi testovi dijele bazu; serijski rad uklanja tajmaute pod opterećenjem
    testTimeout: 60000, // testovi protiv žive baze (više uzastopnih poziva preko mreže) pod opterećenjem
    hookTimeout: 60000,
    setupFiles: ["tests/setup.ts"],
    globalSetup: ["tests/helpers/live-global-setup.ts"], // oznaka pokretanja + čišćenje sopstvenih ostataka živih testova
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "json-summary"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/components/ui/**",
        "**/*.d.ts",
        "**/*.config.*",
        "src/app/dev/**",
        // Guest route: server components + server-only fetch cannot run in jsdom (actions.ts counts toward the gate)
        "src/app/m/**/layout.tsx",
        "src/app/m/**/page.tsx",
        "src/lib/guest/fetch.ts",
      ],
      thresholds: { statements: 90, lines: 90, functions: 90, branches: 90 },
    },
  },
});
