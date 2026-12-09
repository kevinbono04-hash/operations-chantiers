import { expect, test } from "@playwright/test";
import { etat, ROLES_DEMO, type RoleDemo } from "./comptes";

// Critère « terminé » de la phase 1 : « Je me connecte avec chacun des 4 rôles et je vois des menus différents ».
const MENU_ORDINATEUR: Record<RoleDemo, string[]> = {
  direction: ["Tableau de bord", "Immobilier", "Rénovation", "Chantiers", "Tâches", "Contacts", "Sous-traitants", "Finances", "Comptes rendus", "Paramètres"],
  developpement: ["Tableau de bord", "Immobilier", "Rénovation", "Chantiers", "Contacts", "Sous-traitants", "Comptes rendus"],
  execution: ["Tableau de bord", "Chantiers", "Tâches", "Sous-traitants", "Comptes rendus"],
  sous_traitant: ["Tableau de bord", "Tâches"],
};

const ONGLETS_TELEPHONE: Record<RoleDemo, string[]> = {
  direction: ["Accueil", "Chantiers", "Tâches", "Moi"],
  developpement: ["Accueil", "Immobilier", "Rénovation", "Moi"],
  execution: ["Accueil", "Chantiers", "Tâches", "Moi"],
  sous_traitant: ["Accueil", "Mes tâches", "Ma fiche", "Moi"],
};

for (const role of Object.keys(ROLES_DEMO) as RoleDemo[]) {
  test.describe(`rôle ${role}`, () => {
    test.use({ storageState: etat(role) });

    test("voit son propre menu", async ({ page, isMobile }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toContainText(ROLES_DEMO[role].nom);
      if (isMobile) {
        const onglets = page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link");
        await expect(onglets).toHaveText(ONGLETS_TELEPHONE[role]);
        await expect(page.getByRole("button", { name: "Ajouter" })).toBeVisible();
        // Le menu complet est dans « Moi »
        await page.goto("/moi");
        const rubriques = page.getByRole("navigation", { name: "Toutes les rubriques" }).getByRole("link");
        await expect(rubriques).toHaveText(MENU_ORDINATEUR[role]);
      } else {
        const menu = page.getByRole("navigation", { name: "Menu principal" }).getByRole("link");
        await expect(menu).toHaveText(MENU_ORDINATEUR[role]);
      }
    });

    test("ouvre chaque rubrique de son menu sans erreur", async ({ page }) => {
      const erreurs: string[] = [];
      page.on("pageerror", (e) => erreurs.push(e.message));
      for (const libelle of MENU_ORDINATEUR[role].slice(1)) {
        const chemin = {
          Immobilier: "/immobilier",
          Rénovation: "/renovation",
          Chantiers: "/chantiers",
          Tâches: "/taches",
          Contacts: "/contacts",
          "Sous-traitants": "/sous-traitants",
          Finances: "/finances",
          "Comptes rendus": "/comptes-rendus",
          Paramètres: "/parametres",
        }[libelle];
        const reponse = await page.goto(chemin ?? "/");
        expect(reponse?.status(), libelle).toBe(200);
        await expect(page).not.toHaveURL(/acces=refuse/);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      }
      expect(erreurs).toEqual([]);
    });
  });
}

test.describe("bouton « + » sur téléphone", () => {
  test.use({ storageState: etat("execution") });
  test("ouvre les actions terrain de l'exécution", async ({ page, isMobile }) => {
    test.skip(!isMobile, "bouton central de la barre d'onglets");
    await page.goto("/");
    await page.getByRole("button", { name: "Ajouter" }).click();
    const feuille = page.getByRole("dialog", { name: "Ajouter" });
    for (const action of ["Photo", "Photothèque", "Note", "Problème", "Dépense"]) {
      await expect(feuille.getByRole("button", { name: action, exact: true })).toBeVisible();
    }
    await expect(feuille.getByRole("button", { name: "Contact" })).toHaveCount(0);
    await expect(feuille.getByRole("button", { name: "Opération" })).toHaveCount(0);
  });
});
