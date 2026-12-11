import { expect, test } from "@playwright/test";
import { admin } from "../rls/aide";
import { etat } from "./comptes";
import { titreUnique } from "./donnees";

// Critère « terminé » de l'étape 7b : « Je saisis les soldes et je vois la trésorerie
// de chaque société et ses sorties des 30 prochains jours ».

const COMPTE_TRAVAUX = "cb000000-0000-4000-8000-000000000002";

async function nettoyer(table: "soldes_bancaires" | "mouvements_prevus", ids: string[]) {
  if (!ids.length) return;
  await admin().from("journal_activite").delete().in("record_id", ids);
  await admin().from(table).delete().in("id", ids);
}

test.describe("direction : trésorerie", () => {
  test.use({ storageState: etat("direction") });

  test("une carte et une courbe par société, sans compensation", async ({ page }) => {
    await page.goto("/finances/tresorerie");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Trésorerie");
    const cartes = page.getByTestId("carte-tresorerie");
    await expect(cartes).toHaveCount(3);
    await expect(cartes.filter({ hasText: "AM INVEST" })).toContainText("À actualiser");
    await expect(page.getByRole("img", { name: /Solde prévu sur 30 jours/ })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Onglets de la section Argent" })).toBeVisible();
    // Les sorties à venir sont listées, saisies ou calculées (prêt remboursé à la vente).
    await expect(page.getByText("Acompte de TVA sur marge")).toBeVisible();
    await expect(page.getByText("IM-012 · Prêt de la famille Ravel : remboursement")).toBeVisible();
  });

  test("saisir un solde met la carte à jour", async ({ page }) => {
    const depuis = new Date().toISOString();
    try {
      await page.goto("/finances/tresorerie");
      const compte = page.getByTestId("compte-bancaire").filter({ hasText: "Compte travaux" });
      await compte.getByLabel("Nouveau solde").fill("30 000");
      await compte.getByRole("button", { name: /Enregistrer le solde/ }).click();
      await expect(compte.getByRole("status")).toHaveText("Solde enregistré.");
      const carte = page.getByTestId("carte-tresorerie").filter({ hasText: "AM INVEST" });
      await expect(carte).not.toContainText("À actualiser");
      await expect(carte).toContainText("148 300 €");
    } finally {
      const { data } = await admin().from("soldes_bancaires").select("id").eq("compte_id", COMPTE_TRAVAUX).gte("created_at", depuis);
      await nettoyer("soldes_bancaires", (data ?? []).map((s) => s.id));
    }
  });

  test("ajouter une sortie prévue puis la marquer comme faite", async ({ page }, info) => {
    const libelle = titreUnique(info, "Sortie E2E");
    try {
      await page.goto("/finances/tresorerie");
      await page.getByLabel("Société", { exact: true }).first().selectOption({ label: "Cargnoni Immobilier" });
      await page.getByLabel("Libellé").fill(libelle);
      await page.getByLabel("Montant", { exact: true }).fill("4 500");
      await page.getByRole("button", { name: "Ajouter le mouvement" }).click();
      await expect(page.getByRole("cell", { name: new RegExp(libelle) }).first()).toBeVisible();
      await page.getByRole("button", { name: `${libelle} : fait` }).first().click();
      await expect(page.getByText(libelle)).toHaveCount(0);
    } finally {
      const { data } = await admin().from("mouvements_prevus").select("id").eq("libelle", libelle);
      await nettoyer("mouvements_prevus", (data ?? []).map((m) => m.id));
    }
  });

  test("registre des financements et onglet Financement de la fiche", async ({ page, isMobile }) => {
    await page.goto("/finances/financements");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Financements");
    if (!isMobile) await expect(page.getByTestId("ligne-financement")).toHaveCount(8);
    await page.goto("/immobilier/IM-012?onglet=financement");
    await expect(page.getByTestId("financement-operation")).toHaveCount(2);
    await expect(page.getByRole("cell", { name: "Bénéfice" })).toBeVisible();
    await page.goto("/immobilier/IM-013?onglet=financement");
    await expect(page.getByText(/Résultat figé le/)).toBeVisible();
  });
});

test.describe("développement : pas de trésorerie", () => {
  test.use({ storageState: etat("developpement") });
  test("la trésorerie est réservée à la direction", async ({ page }) => {
    await page.goto("/finances/tresorerie");
    await expect(page).toHaveURL(/acces=refuse/);
    await page.goto("/immobilier/IM-012?onglet=financement");
    await expect(page.getByTestId("financement-operation")).toHaveCount(2);
  });
});
