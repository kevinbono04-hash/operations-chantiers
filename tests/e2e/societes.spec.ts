import { expect, test } from "@playwright/test";
import { etat } from "./comptes";

// Critère « terminé » de l'étape 7a : « Je choisis une société en haut de l'écran :
// opérations et chiffres ne montrent plus que cette société ».
test.describe("direction : sociétés du groupe", () => {
  test.use({ storageState: etat("direction") });

  test("le sélecteur du haut filtre les opérations sur une société", async ({ page }) => {
    await page.goto("/immobilier");
    await expect(page.getByRole("link", { name: /IM-001/ }).locator("visible=true").first()).toBeVisible();

    await page.getByTestId("selecteur-societe").click();
    await page.getByRole("menuitem", { name: /Cargnoni Immobilier/ }).click();
    await expect(page.getByTestId("selecteur-societe")).toHaveAccessibleName(/actuellement : Cargnoni Immobilier/);
    await expect(page.getByRole("link", { name: /IM-008/ }).locator("visible=true").first()).toBeVisible();
    await expect(page.getByRole("link", { name: /IM-001\b/ }).locator("visible=true")).toHaveCount(0);

    // Retour à la vue du groupe.
    await page.getByTestId("selecteur-societe").click();
    await page.getByRole("menuitem", { name: /Toutes les sociétés/ }).click();
    await expect(page.getByRole("link", { name: /IM-001\b/ }).locator("visible=true").first()).toBeVisible();
  });

  test("Paramètres → Sociétés : une fiche par société", async ({ page }) => {
    await page.goto("/parametres/societes");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sociétés du groupe");
    await expect(page.getByTestId("fiche-societe")).toHaveCount(4);
    await expect(page.getByRole("navigation", { name: "Onglets de la section Paramètres" })).toBeVisible();
  });
});

test.describe("exécution : pas de sélecteur de société", () => {
  test.use({ storageState: etat("execution") });
  test("le chef de chantier ne voit que ses chantiers", async ({ page }) => {
    await page.goto("/chantiers");
    await expect(page.getByTestId("selecteur-societe")).toHaveCount(0);
  });
});
