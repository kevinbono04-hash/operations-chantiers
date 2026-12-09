import { defineConfig, devices } from "@playwright/test";
import { loadEnvConfig } from "@next/env";

// Lit .env.local (clé secrète locale) pour que les tests puissent nettoyer derrière eux.
loadEnvConfig(process.cwd());

// Parcours principaux, sur téléphone (390 px) et sur ordinateur.
// Prérequis : base locale lancée et remplie (npx supabase start, npm run db:reset).
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "off",
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    // Les champs date du navigateur suivent la langue du processus, pas seulement `locale`.
    launchOptions: { args: ["--lang=fr"], env: { ...process.env, LANGUAGE: "fr" } },
  },
  projects: [
    { name: "connexion", testMatch: /connexion\.setup\.ts/ },
    {
      name: "mobile",
      dependencies: ["connexion"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
    {
      name: "desktop",
      dependencies: ["connexion"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000/connexion",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
