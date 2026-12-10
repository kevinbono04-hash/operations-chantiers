import { expect, test } from "@playwright/test";
import { admin } from "../rls/aide";
import { etat } from "./comptes";

test.describe("tableau de bord de la direction", () => {
  test.use({ storageState: etat("direction") });

  test("chiffres clés, alertes et dépense en attente", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("carte-societe")).toHaveCount(4);
    await expect(page.getByTestId("carte-societe").filter({ hasText: "AM INVEST" })).toContainText("Opérations actives");
    await expect(page.getByTestId("carte-societe").filter({ hasText: "Devis en attente" })).toContainText("Chantiers en cours");
    await expect(page.getByText("IM-005 : marge de 6,7 %")).toBeVisible();
    await expect(page.getByText("CH-003 : budget dépassé")).toBeVisible();
    await expect(page.getByText("Faïence de remplacement (teinte sable)").first()).toBeVisible();
  });

  test("recherche globale (Ctrl+K) sur une référence", async ({ page, isMobile }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    if (isMobile) await page.getByRole("button", { name: "Rechercher (Ctrl+K)" }).click();
    else await page.keyboard.press("Control+k");
    await page.getByPlaceholder("IM-001, Antibes, Girard…").fill("Girard");
    await expect(page.getByRole("option").filter({ hasText: "Girard" }).first()).toBeVisible();
    await page.getByPlaceholder("IM-001, Antibes, Girard…").fill("CH-002");
    await page.getByRole("option").filter({ hasText: "CH-002" }).first().click();
    await expect(page).toHaveURL(/\/chantiers\?q=CH-002/);
  });

  test("Paramètres : modifier une règle", async ({ page }) => {
    const debut = new Date().toISOString();
    try {
      await page.goto("/parametres");
      const champ = page.getByLabel("Marge minimale d'une opération", { exact: false });
      await champ.fill("16");
      await champ.press("Enter");
      await expect(page.getByText("Règle enregistrée.")).toBeVisible();
      // Une seule écriture par validation : Entrée puis perte du focus n'enregistre pas deux fois.
      await page.waitForLoadState("networkidle");
      expect(await page.getByText("Règle enregistrée.").count()).toBeLessThanOrEqual(1);
      await champ.fill("15");
      await champ.press("Enter");
      await expect(page.getByText("Règle enregistrée.").first()).toBeVisible();
    } finally {
      // Remet la règle et le journal d'activité dans leur état d'origine, même en cas d'échec.
      const base = admin();
      await base.from("parametres").update({ valeur: 15 }).eq("cle", "immo_marge_min");
      const { error } = await base.from("journal_activite").delete().eq("table_name", "parametres").gte("created_at", debut);
      expect(error).toBeNull();
    }
  });

  test("Immobilier : pastille rouge sous la marge minimale", async ({ page }) => {
    await page.goto("/immobilier?q=IM-009");
    await expect(page.getByText("10,4 %").locator("visible=true").first()).toBeVisible();
  });
});

test.describe("le développement voit les chantiers sans montants", () => {
  test.use({ storageState: etat("developpement") });
  test("aucun budget sur les cartes chantier", async ({ page }) => {
    await page.goto("/chantiers");
    await expect(page.getByText("Lecture seule")).toBeVisible();
    await expect(page.getByText("Budget", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Devis HT")).toHaveCount(0);
  });
});

test.describe("l'exécution voit ses 2 chantiers, sans prix de vente", () => {
  test.use({ storageState: etat("execution") });
  test("CH-001 et CH-002, pas CH-003", async ({ page }) => {
    await page.goto("/chantiers");
    await expect(page.getByText("CH-001 · Opération interne")).toBeVisible();
    await expect(page.getByText("CH-002 · Client")).toBeVisible();
    await expect(page.getByText("CH-003")).toHaveCount(0);
    await expect(page.getByText("Devis HT")).toHaveCount(0);
    await expect(page.getByText("Budget", { exact: true }).first()).toBeVisible();
  });
});

test.describe("le sous-traitant voit sa fiche et ses tâches, rien d'autre", () => {
  test.use({ storageState: etat("sous_traitant") });
  test("Ma fiche porte le nom de son entreprise", async ({ page }) => {
    await page.goto("/sous-traitants/moi");
    await expect(page.getByRole("heading", { name: "Roux Plomberie" })).toBeVisible();
    await page.goto("/taches");
    await expect(page.getByText("Roux Plomberie").locator("visible=true").first()).toBeVisible();
    await expect(page.getByText("€")).toHaveCount(0);
  });
});
