import { expect, test } from "@playwright/test";
import { etat, MOT_DE_PASSE_DEMO } from "./comptes";

test.describe("sans être connecté", () => {
  test("toute page renvoie vers la connexion, en gardant la destination", async ({ page }) => {
    await page.goto("/chantiers");
    await expect(page).toHaveURL(/\/connexion\?suite=%2Fchantiers/);
    await expect(page.getByRole("heading", { name: "Connexion" })).toBeVisible();
  });

  test("mauvais mot de passe : message clair en français", async ({ page }) => {
    await page.goto("/connexion");
    await page.getByLabel("Email").fill("direction@example.com");
    await page.getByLabel("Mot de passe", { exact: true }).fill("faux-mot-de-passe");
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page.locator("form").getByRole("alert")).toHaveText("Email ou mot de passe incorrect.");
  });

  test("après connexion, retour à la page demandée", async ({ page }) => {
    await page.goto("/sous-traitants");
    await page.getByLabel("Email").fill("execution@example.com");
    await page.getByLabel("Mot de passe", { exact: true }).fill(MOT_DE_PASSE_DEMO);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page).toHaveURL(/\/sous-traitants$/);
    await expect(page.getByRole("heading", { name: "Sous-traitants" })).toBeVisible();
  });

  test("mot de passe oublié : même réponse que le compte existe ou non", async ({ page }) => {
    await page.goto("/mot-de-passe-oublie");
    await page.getByLabel("Email").fill("inconnu@example.com");
    await page.getByRole("button", { name: "Recevoir un lien" }).click();
    await expect(page.getByRole("status")).toContainText("Si un compte existe");
  });
});

test.describe("déconnexion", () => {
  // Session dédiée : se déconnecter invalide la session, on ne touche pas à celle des autres tests.
  test("depuis la page « Moi »", async ({ page }) => {
    await page.goto("/connexion");
    await page.getByLabel("Email").fill("developpement@example.com");
    await page.getByLabel("Mot de passe", { exact: true }).fill(MOT_DE_PASSE_DEMO);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Hugo");
    await page.goto("/moi");
    await page.getByRole("button", { name: "Se déconnecter" }).click();
    await expect(page).toHaveURL(/\/connexion/);
    await page.goto("/");
    await expect(page).toHaveURL(/\/connexion/);
  });
});

test.describe("accès refusé", () => {
  test.use({ storageState: etat("execution") });
  test("l'exécution qui tape /immobilier revient à son tableau de bord", async ({ page }) => {
    await page.goto("/immobilier");
    await expect(page).toHaveURL(/\/\?acces=refuse/);
    await expect(page.getByRole("status").first()).toContainText("réservée à d'autres rôles");
  });
});
