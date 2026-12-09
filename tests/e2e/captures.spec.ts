import { test, type Page } from "@playwright/test";
import { etat, type RoleDemo } from "./comptes";

// Captures de chaque écran de la phase, en téléphone et en ordinateur (dossier captures/, ignoré par git).
const ECRANS: Record<RoleDemo, string[]> = {
  direction: ["/", "/immobilier", "/renovation", "/chantiers", "/taches", "/contacts", "/contacts?onglet=agences", "/sous-traitants", "/finances", "/comptes-rendus", "/parametres", "/moi"],
  developpement: ["/", "/immobilier", "/chantiers", "/comptes-rendus"],
  execution: ["/", "/chantiers", "/taches", "/moi"],
  sous_traitant: ["/", "/taches", "/sous-traitants/moi"],
};

/**
 * Capture pleine page. La fenêtre est d'abord agrandie à la hauteur du contenu,
 * pour que la barre d'onglets du téléphone (fixe) apparaisse en bas, pas au milieu.
 */
async function capturer(page: Page, chemin: string) {
  const taille = page.viewportSize();
  if (!taille) return;
  const hauteur = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: taille.width, height: Math.max(taille.height, hauteur) });
  await page.waitForTimeout(150);
  await page.screenshot({ path: chemin });
  await page.setViewportSize(taille);
}

const nomFichier = (chemin: string) =>
  chemin === "/" ? "tableau-de-bord" : chemin.slice(1).replace(/[/?=&]/g, "-");

for (const role of Object.keys(ECRANS) as RoleDemo[]) {
  test.describe(`captures ${role}`, () => {
    test.use({ storageState: etat(role) });
    test(`écrans ${role}`, async ({ page }, info) => {
      for (const chemin of ECRANS[role]) {
        await page.goto(chemin);
        await page.waitForLoadState("networkidle");
        await capturer(page, `captures/${info.project.name}/${role}-${nomFichier(chemin)}.png`);
      }
    });
  });
}

test.describe("captures sans connexion", () => {
  test("page de connexion", async ({ page }, info) => {
    await page.goto("/connexion");
    await page.waitForLoadState("networkidle");
    await capturer(page, `captures/${info.project.name}/connexion.png`);
  });
});
