import { expect, test } from "@playwright/test";
import { admin } from "../rls/aide";
import { etat } from "./comptes";
import { supprimerOperations, titreUnique } from "./donnees";

// Critère « terminé » de l'étape 7e : « Je crée une opération SPV depuis son modèle et je
// vois la part de chaque investisseur à la revente ».

async function creer(page: import("@playwright/test").Page, titre: string, modele: RegExp) {
  await page.goto("/immobilier/nouvelle");
  await page.getByRole("radio", { name: modele }).check();
  await page.getByLabel("Ville").fill("Cannes");
  await page.getByLabel("Type de bien").selectOption("Appartement");
  await page.getByLabel("Prix demandé").fill("300000");
  await page.getByLabel("Surface").fill("60");
  await page.getByLabel("Source").selectOption("Agence");
  await page.getByLabel("Nom du bien (facultatif)").fill(titre);
}

test.describe("direction : modèles d'opération", () => {
  test.use({ storageState: etat("direction") });

  test("SPV : créé depuis son modèle, la part de chaque investisseur se calcule", async ({ page }, info) => {
    const titre = titreUnique(info, "SPV E2E");
    try {
      await creer(page, titre, /SPV investisseurs/);
      await page.getByRole("button", { name: "Créer et calculer la marge" }).click();
      await expect(page).toHaveURL(/\/immobilier\/IM-\d+\?nouvelle=1/);
      const ref = page.url().match(/IM-\d+/)![0];
      // Une revente renseignée, pour un bénéfice positif à partager.
      await admin().from("operations").update({ revente_fai: 520_000, travaux: 60_000 }).eq("ref", ref);

      await page.getByRole("link", { name: "Investisseurs", exact: true }).click();
      await expect(page.getByText("Aucun apport")).toBeVisible();
      await page.getByLabel("Qui apporte").selectOption({ label: "Famille Ravel" });
      await page.getByLabel("Montant apporté").fill("100 000");
      await page.getByRole("button", { name: "Ajouter l'apport" }).click();
      await expect(page.getByTestId("ligne-spv")).toHaveCount(1);
      await page.getByLabel("Montant apporté").fill("50 000");
      await page.getByRole("button", { name: "Ajouter l'apport" }).click();

      const lignes = page.getByTestId("ligne-spv");
      await expect(lignes).toHaveCount(2);
      await expect(lignes.filter({ hasText: "Famille Ravel" })).toContainText("66,7 %");
      await expect(lignes.filter({ hasText: "(opérateur)" })).toContainText("33,3 %");
      await expect(page.getByTestId("repartition-spv")).toContainText("Rémunération de l'opérateur");
      await expect(page.getByRole("button", { name: "Compte rendu investisseurs (PDF)" })).toBeVisible();
    } finally {
      await supprimerOperations(titre);
    }
  });

  test("Club : la société du Club est proposée, et les 7 étapes sont prêtes", async ({ page }, info) => {
    const titre = titreUnique(info, "Club E2E");
    try {
      await creer(page, titre, /Accompagnement Club/);
      await expect(page.getByLabel("Société").locator("option:checked")).toHaveText("Club des marchands de biens");
      await page.getByRole("button", { name: "Créer et calculer la marge" }).click();
      await expect(page).toHaveURL(/\/immobilier\/IM-\d+\?nouvelle=1/);
      await page.getByRole("link", { name: "Accompagnement", exact: true }).click();
      await expect(page.getByTestId("etapes-club").getByRole("listitem")).toHaveCount(7);
      await page.getByLabel("Étape « Projet et budget du membre »").selectOption("Faite");
      await expect(page.getByText("Projet et budget du membre : faite.")).toBeVisible();
      await expect(page.getByText("1 / 7")).toBeVisible();
    } finally {
      await supprimerOperations(titre);
    }
  });
});

test.describe("développement : SPV de démonstration", () => {
  test.use({ storageState: etat("developpement") });

  test("voit la répartition des 4 apports de la maison avec piscine", async ({ page }) => {
    await page.goto("/immobilier/IM-010?onglet=investisseurs");
    await expect(page.getByTestId("ligne-spv")).toHaveCount(4);
    await expect(page.getByTestId("ligne-spv").filter({ hasText: "Famille Ravel" })).toContainText("37,5 %");
  });
});
