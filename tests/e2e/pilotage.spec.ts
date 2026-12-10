import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { admin } from "../rls/aide";
import { etat } from "./comptes";

// Phase 5 : alertes et cloche, relances, compte rendu du soir, objectifs, rapport de chantier.
// Le critère « chaque règle de la section 5 déclenche une alerte » est vérifié règle par règle
// dans tests/rls/pilotage.test.ts ; ici, on vérifie que les alertes arrivent à l'écran.

const DIRECTION = "11111111-1111-4111-8111-111111111111";
const DEVELOPPEMENT = "22222222-2222-4222-8222-222222222222";

test.describe("Alertes et cloche (direction)", () => {
  // Les notifications vues sont propres à la personne : un seul projet, un test après l'autre.
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: etat("direction") });
  test.beforeEach(async ({}, info) => {
    test.skip(info.project.name !== "desktop", "Les notifications vues de la direction ne sont manipulées que par un projet.");
    await admin().from("alertes_vues").delete().eq("profil_id", DIRECTION);
  });

  test("les règles non respectées remontent en alertes cliquables, la cloche les compte", async ({ page }) => {
    await page.goto("/alertes");
    await expect(page.getByRole("heading", { name: "Alertes", level: 1 })).toBeVisible();
    for (const regle of ["immo_marge_min", "immo_benefice_min", "reno_delai_devis_h", "seuil_validation_depense_ht", "chantiers_simultanes_max", "assurance_alerte_jours", "parametre_a_definir"]) {
      await expect(page.locator(`[data-regle="${regle}"]`).first()).toBeVisible();
    }
    await page.getByRole("link", { name: "Urgentes" }).click();
    // Un document à renouveler n'est pas urgent ; un document expiré l'est (RC Pro de ST-004).
    await expect(page.locator('[data-regle="assurance_alerte_jours"]').filter({ hasText: "à renouveler" })).toHaveCount(0);
    await expect(page.locator('[data-regle="assurance_alerte_jours"]').filter({ hasText: "RC Pro expirée" }).first()).toBeVisible();

    const compteur = page.getByTestId("cloche-compteur");
    await expect(compteur).toBeVisible();
    expect(Number(await compteur.textContent())).toBeGreaterThan(5);
    await page.getByTestId("cloche").click();
    await expect(page.getByRole("link", { name: "Toutes les alertes" })).toBeVisible();
    await expect(compteur).toBeHidden();
    await page.keyboard.press("Escape");
    await page.reload();
    await expect(page.getByTestId("cloche")).toBeVisible();
    await expect(page.getByTestId("cloche-compteur")).toBeHidden();
  });

  test("une dépense proposée fait sonner la cloche sans recharger", async ({ page }) => {
    await page.goto("/");
    const cloche = page.getByTestId("cloche");
    await expect(page.getByTestId("cloche-compteur")).toBeVisible();
    await cloche.click();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("cloche-compteur")).toBeHidden();
    const base = admin();
    const { data: ch } = await base.from("chantiers").select("id").eq("ref", "CH-003").single();
    const { data: dep } = await base
      .from("depenses")
      .insert({ chantier_id: ch!.id, libelle: `Test cloche ${Date.now()}`, montant_ht: 4200, date_depense: "2026-12-10", proposee_par: "33333333-3333-4333-8333-333333333333" })
      .select("id, validation_statut")
      .single();
    try {
      expect(dep?.validation_statut).toBe("En attente");
      await expect(page.getByTestId("cloche-compteur")).toHaveText("1", { timeout: 15_000 });
    } finally {
      await base.from("depenses").delete().eq("id", dep!.id);
    }
  });
});

test.describe("Développement : relances et compte rendu", () => {
  test.use({ storageState: etat("developpement") });

  test("les relances du jour se traitent depuis le tableau de bord", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Un seul projet modifie les relances de démonstration.");
    const base = admin();
    const { data: avant } = await base.from("relances").select("id, statut").eq("statut", "À faire").lte("date_prevue", "2026-12-10");
    try {
      await page.goto("/");
      const liste = page.getByTestId("liste-relances").first();
      await expect(liste).toBeVisible();
      const n = await liste.locator("li").count();
      expect(n).toBeGreaterThan(0);
      await expect(liste.getByText(/Bonjour/).first()).toBeVisible();
      await liste.getByRole("button", { name: "Fait" }).first().click();
      await expect(page.getByText("Relance : faite.")).toBeVisible();
      await expect(liste.locator("li")).toHaveCount(n - 1);
    } finally {
      for (const r of avant ?? []) await base.from("relances").update({ statut: r.statut }).eq("id", r.id);
    }
  });

  test("le compte rendu du soir est prérempli, s'envoie et rejoint l'historique", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile", "Un compte rendu par jour et par personne : le téléphone s'en charge.");
    const base = admin();
    const jour = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
    await base.from("comptes_rendus").delete().eq("profil_id", DEVELOPPEMENT).eq("date_cr", jour);
    try {
      await page.goto("/");
      await page.getByRole("link", { name: "Mon compte rendu" }).click();
      await expect(page).toHaveURL(/\/comptes-rendus/);
      await expect(page.getByText("Dans l'application :").first()).toBeVisible();
      await page.getByRole("button", { name: "Appels : plus un" }).click();
      await page.getByLabel("Meilleure opportunité du jour").fill("Immeuble rue de France, 3 lots");
      await page.getByLabel("Priorité 1").fill("Rappeler l'agence du port");
      await page.getByRole("button", { name: "Envoyer le compte rendu" }).click();
      await expect(page.getByText("Compte rendu envoyé à la direction.")).toBeVisible();
      const { data } = await base.from("comptes_rendus").select("statut, appels, priorites").eq("profil_id", DEVELOPPEMENT).eq("date_cr", jour).single();
      expect(data).toMatchObject({ statut: "Envoyé", priorites: ["Rappeler l'agence du port"] });
      expect(data!.appels).toBeGreaterThan(0);
      await expect(page.getByTestId("historique-cr").getByText("Envoyé").first()).toBeVisible();
    } finally {
      await base.from("comptes_rendus").delete().eq("profil_id", DEVELOPPEMENT).eq("date_cr", jour);
    }
  });
});

test.describe("Direction : objectifs et rapport de chantier", () => {
  test.use({ storageState: etat("direction") });

  test("un objectif fixé affiche son réalisé calculé", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Un seul projet crée des objectifs.");
    const base = admin();
    try {
      await page.goto("/objectifs");
      await page.getByRole("button", { name: "Nouvel objectif" }).click();
      await page.getByLabel("Pour").selectOption({ label: "Hugo Lambert" });
      await page.getByLabel("Indicateur").selectOption({ label: "Relances faites" });
      await page.getByLabel("Cible").fill("40");
      await page.locator("form").getByRole("button", { name: "Ajouter", exact: true }).click();
      await expect(page.getByText("Objectif ajouté.")).toBeVisible();
      const ligne = page.getByTestId("objectif").filter({ hasText: "Relances faites" });
      await expect(ligne).toBeVisible();
      await expect(ligne).toContainText("/ 40");
    } finally {
      await base.from("objectifs").delete().eq("indicateur", "relances").eq("cible", 40);
    }
  });

  test("le rapport de la semaine se télécharge en PDF en deux clics", async ({ page }) => {
    await page.goto("/chantiers/CH-002");
    const telechargement = page.waitForEvent("download");
    await page.getByRole("button", { name: "Rapport de la semaine" }).click();
    const fichier = await telechargement;
    expect(fichier.suggestedFilename()).toMatch(/^Rapport CH-002 \d{4}-\d{2}-\d{2}\.pdf$/);
    const contenu = await readFile((await fichier.path())!);
    expect(contenu.subarray(0, 5).toString()).toBe("%PDF-");
    expect(contenu.length).toBeGreaterThan(5_000);
  });
});
