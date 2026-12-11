import { expect, test } from "@playwright/test";
import { etat, ROLES_DEMO, type RoleDemo } from "./comptes";

// Critère « terminé » de la phase 1 : « Je me connecte avec chacun des 4 rôles et je vois des menus différents ».
// Phase 7 (D-072) : 7 rubriques, les onglets de chaque rubrique suivent le rôle.
const MENU_ORDINATEUR: Record<RoleDemo, [string, string][]> = {
  direction: [
    ["Ma semaine", "/"],
    ["Opérations", "/immobilier"],
    ["Chantiers", "/chantiers"],
    ["Argent", "/finances"],
    ["Partenaires", "/contacts"],
    ["Équipe", "/comptes-rendus"],
    ["Paramètres", "/parametres"],
  ],
  developpement: [
    ["Ma semaine", "/"],
    ["Opérations", "/immobilier"],
    ["Chantiers", "/chantiers"],
    ["Partenaires", "/contacts"],
    ["Équipe", "/comptes-rendus"],
  ],
  execution: [
    ["Ma semaine", "/"],
    ["Chantiers", "/chantiers"],
    ["Sous-traitants", "/sous-traitants"],
    ["Équipe", "/comptes-rendus"],
  ],
  sous_traitant: [
    ["Ma semaine", "/"],
    ["Tâches", "/taches"],
  ],
};

const ONGLETS_TELEPHONE: Record<RoleDemo, string[]> = {
  direction: ["Accueil", "Chantiers", "Tâches", "Moi"],
  developpement: ["Accueil", "Opérations", "Devis", "Moi"],
  execution: ["Accueil", "Chantiers", "Tâches", "Moi"],
  sous_traitant: ["Accueil", "Mes tâches", "Ma fiche", "Moi"],
};

const libelles = (role: RoleDemo) => MENU_ORDINATEUR[role].map(([l]) => l);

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
        await expect(rubriques).toHaveText(libelles(role));
      } else {
        const menu = page.getByRole("navigation", { name: "Menu principal" }).getByRole("link");
        await expect(menu).toHaveText(libelles(role));
      }
    });

    test("ouvre chaque rubrique de son menu sans erreur", async ({ page }) => {
      const erreurs: string[] = [];
      page.on("pageerror", (e) => erreurs.push(e.message));
      for (const [libelle, chemin] of MENU_ORDINATEUR[role].slice(1)) {
        const reponse = await page.goto(chemin);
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
