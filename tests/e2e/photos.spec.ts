import { readFile } from "node:fs/promises";
import { expect, test, type FileChooser, type Page } from "@playwright/test";
import { etat } from "./comptes";
import { operationDeTest, supprimerOperations, supprimerPhotosDepuis, titreUnique } from "./donnees";

// Photos choisies dans la photothèque (plusieurs à la fois) et photos d'annonce
// des opérations, visibles sans clic : bandeau de la fiche, vignettes des listes.

const CH1 = "c4000000-0000-4000-8000-000000000001";
const DEMO = "supabase/photos-demo";
const FICHIERS = [`${DEMO}/operations/0b000000-0000-4000-8000-000000000005/annonce-facade.jpg`, `${DEMO}/operations/0b000000-0000-4000-8000-000000000003/annonce-jardin.jpg`];

async function choisir(page: Page, declencheur: () => Promise<void>): Promise<FileChooser> {
  const [selecteur] = await Promise.all([page.waitForEvent("filechooser"), declencheur()]);
  await selecteur.setFiles(await Promise.all(FICHIERS.map(async (f, i) => ({ name: `photo-${i}.jpg`, mimeType: "image/jpeg", buffer: await readFile(f) }))));
  return selecteur;
}

test.describe("photothèque du téléphone", () => {
  test.use({ storageState: etat("execution") });

  test("« + » puis « Photothèque » envoie plusieurs photos d'un coup", async ({ page }) => {
    const depuis = new Date().toISOString();
    try {
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: "Ajouter", exact: true }).click();
      await page.getByLabel("Chantier concerné").selectOption(CH1);
      const selecteur = await choisir(page, () => page.getByRole("button", { name: "Photothèque" }).click());
      expect(selecteur.isMultiple()).toBe(true);
      await expect(page.getByText("2 photos envoyées · CH-001")).toBeVisible({ timeout: 30_000 });
    } finally {
      await supprimerPhotosDepuis(CH1, depuis);
    }
  });
});

test.describe("photos des opérations", () => {
  test.use({ storageState: etat("developpement") });

  test("les photos de l'annonce s'affichent sur la fiche, la liste et le kanban", async ({ page }, info) => {
    const titre = titreUnique(info, "Photos");
    const op = await operationDeTest(titre);
    try {
      await page.goto(`/immobilier/${op.ref}`);
      await page.waitForLoadState("networkidle");
      const bandeau = page.getByRole("region", { name: `Photos de ${op.ref}` });
      await expect(bandeau.getByRole("img")).toHaveCount(0);

      await choisir(page, () => bandeau.getByRole("button", { name: /Ajouter des photos/ }).click());
      await expect(page.getByText(`2 photos envoyées · ${op.ref}`)).toBeVisible({ timeout: 30_000 });
      await expect(bandeau.getByRole("img")).toHaveCount(2);

      // La seconde devient la couverture.
      await bandeau.getByRole("button", { name: `Photo 2 de ${op.ref}` }).click();
      await page.getByRole("button", { name: "Mettre en couverture" }).click();
      await expect(page.getByText("Photo de couverture choisie.")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(bandeau.getByText("Couverture")).toBeVisible();

      // Vignette dans la liste (tableau sur ordinateur, cartes sur téléphone)…
      await page.goto(`/immobilier?q=${encodeURIComponent(titre)}`);
      const ligne = info.project.name === "mobile" ? page.locator("ul li", { hasText: op.ref }) : page.getByRole("row", { name: new RegExp(op.ref) });
      await expect(ligne.locator("img[data-photo-operation]")).toBeVisible();

      // … et sur la carte du kanban.
      await page.goto(`/immobilier?vue=kanban&q=${encodeURIComponent(titre)}`);
      await expect(page.locator("article", { hasText: op.ref }).locator("img[data-photo-operation]")).toBeVisible();

      // Retirer une photo demande une confirmation.
      await page.goto(`/immobilier/${op.ref}`);
      await bandeau.getByRole("button", { name: `Photo 1 de ${op.ref}` }).click();
      await page.getByRole("button", { name: "Retirer" }).click();
      await page.getByRole("button", { name: "Confirmer le retrait" }).click();
      await expect(page.getByText("Photo retirée.")).toBeVisible();
      await expect(bandeau.getByRole("img")).toHaveCount(1);
    } finally {
      await supprimerOperations(titre);
    }
  });
});
