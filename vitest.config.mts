import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests unitaires : calculs, formats, rôles. Aucun réseau, aucune base.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
  },
});
