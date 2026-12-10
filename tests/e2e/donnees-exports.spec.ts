import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { etat } from "./comptes";

// Phase 6 : exports CSV, sauvegarde JSON, carte, contrôle de santé public.

test.describe("direction", () => {
  test.use({ storageState: etat("direction") });

  test("chaque export CSV se télécharge, lisible par Excel", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Téléchargements vérifiés une fois.");
    await page.goto("/parametres?onglet=donnees");
    for (const [libelle, attendu] of [
      ["Chantiers", /^﻿Réf\.;Nom;[^\r]*\r\nCH-001;/],
      ["Leads de rénovation", /^﻿Réf\.;Date;Segment/],
      ["Contacts", /^﻿Type;Société;Prénom/],
      ["Dépenses", /^﻿Date;Chantier;Opération;Libellé/],
      ["Factures", /^﻿Réf\.;Chantier;Type;HT/],
    ] as const) {
      const telechargement = page.waitForEvent("download");
      await page.getByRole("tabpanel").getByRole("link", { name: libelle, exact: true }).click();
      const fichier = await telechargement;
      expect(fichier.suggestedFilename()).toMatch(/\.csv$/);
      expect(await readFile((await fichier.path())!, "utf8")).toMatch(attendu);
    }
  });

  test("la sauvegarde complète se télécharge en JSON", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Téléchargement vérifié une fois.");
    await page.goto("/parametres?onglet=donnees");
    const telechargement = page.waitForEvent("download");
    await page.getByRole("link", { name: "Télécharger la sauvegarde" }).click();
    const fichier = await telechargement;
    expect(fichier.suggestedFilename()).toMatch(/^sauvegarde-\d{4}-\d{2}-\d{2}\.json$/);
    const json = JSON.parse(await readFile((await fichier.path())!, "utf8"));
    expect(json.tables.operations.length).toBeGreaterThan(10);
    expect(json.tables.chantiers.map((c: { ref: string }) => c.ref)).toContain("CH-002");
    expect(json.tables.parametres.length).toBeGreaterThan(20);
  });

  test("la carte place les opérations et les chantiers", async ({ page }) => {
    await page.goto("/");
    const carte = page.getByTestId("carte");
    await carte.scrollIntoViewIfNeeded();
    await expect(carte.locator("path.leaflet-interactive").first()).toBeVisible({ timeout: 15_000 });
    expect(await carte.locator("path.leaflet-interactive").count()).toBeGreaterThan(10);
    await carte.locator("path.leaflet-interactive").last().click({ force: true });
    await expect(carte.locator(".leaflet-popup-content a")).toHaveAttribute("href", /^\/(chantiers|immobilier)\//);
  });
});

test.describe("droits sur les exports", () => {
  test.use({ storageState: etat("execution") });

  test("l'exécution exporte ses chantiers, pas les dépenses ni la sauvegarde", async ({ request }) => {
    const chantiers = await request.get("/exports/chantiers");
    expect(chantiers.status()).toBe(200);
    const csv = await chantiers.text();
    expect(csv).toContain("CH-002");
    expect(csv).not.toContain("CH-003");
    expect((await request.get("/exports/depenses")).status()).toBe(403);
    expect((await request.get("/exports/leads")).status()).toBe(403);
    expect((await request.get("/parametres/sauvegarde")).status()).toBe(403);
    expect((await request.get("/exports/inconnu")).status()).toBe(404);
  });
});

test("contrôle de santé public : l'application et la base répondent, sans données", async ({ request }) => {
  const r = await request.get("/api/sante", { headers: { cookie: "" } });
  expect(r.status()).toBe(200);
  const corps = await r.json();
  expect(corps).toMatchObject({ application: "ok", base: "ok" });
  expect(Object.keys(corps).sort()).toEqual(["application", "base", "le"]);
});
