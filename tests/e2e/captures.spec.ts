import { test, type Page } from "@playwright/test";
import { etat, type RoleDemo } from "./comptes";

// Captures des écrans d'une phase, en téléphone et en ordinateur (dossier captures/, ignoré par git).
// CAPTURES_PHASE=1 npx playwright test captures  → écrans de la phase 1 ; par défaut, la dernière phase.
// « chemin#Onglet » : ouvre la page puis clique sur l'onglet de ce nom.
const AGENCE_ROQUEBRUNE = "c0000000-0000-4000-8000-000000000014";
const PHASES: Record<string, Record<RoleDemo, string[]>> = {
  "1": {
    direction: ["/", "/immobilier", "/renovation", "/chantiers", "/taches", "/contacts", "/contacts?onglet=agences", "/sous-traitants", "/finances", "/comptes-rendus", "/parametres", "/moi"],
    developpement: ["/", "/immobilier", "/chantiers", "/comptes-rendus"],
    execution: ["/", "/chantiers", "/taches", "/moi"],
    sous_traitant: ["/", "/taches", "/sous-traitants/moi"],
  },
  "2": {
    direction: [
      "/",
      "/immobilier",
      "/immobilier?vue=kanban",
      "/immobilier/nouvelle",
      "/immobilier/IM-008",
      "/immobilier/IM-008?onglet=scenarios",
      "/immobilier/IM-008?onglet=verifications",
      "/immobilier/IM-008?onglet=contacts",
      "/immobilier/IM-008?onglet=historique",
      "/immobilier/IM-015",
      "/contacts",
      "/contacts?onglet=agences",
      `/contacts/${AGENCE_ROQUEBRUNE}`,
      "/contacts/nouveau",
      "/parametres#Modèles",
    ],
    developpement: ["/", "/immobilier?vue=kanban", `/contacts/${AGENCE_ROQUEBRUNE}`],
    execution: [],
    sous_traitant: [],
  },
  "3": {
    direction: [
      "/",
      "/chantiers",
      "/chantiers/nouveau",
      "/chantiers/CH-001",
      "/chantiers/CH-001?onglet=planning",
      "/chantiers/CH-002?onglet=taches",
      "/chantiers/CH-002?onglet=photos",
      "/chantiers/CH-002?onglet=problemes",
      "/chantiers/CH-001?onglet=fil",
      "/chantiers/CH-004",
      "/parametres#Lots types",
    ],
    developpement: ["/chantiers/CH-001?onglet=planning", "/immobilier", "/immobilier?vue=kanban", "/immobilier/IM-001"],
    execution: ["/", "/chantiers/CH-001?onglet=journal", "/chantiers/CH-002?onglet=taches", "/taches"],
    sous_traitant: ["/taches"],
  },
  "4": {
    direction: [
      "/",
      "/renovation",
      "/renovation?vue=tableau",
      "/renovation/nouveau",
      "/renovation/RV-004",
      "/renovation/RV-004/visite",
      "/renovation/devis/DV-001",
      "/finances",
      "/chantiers/CH-002?onglet=finances",
      "/chantiers/CH-002?onglet=problemes",
      "/parametres#Prix",
    ],
    developpement: ["/renovation", "/renovation/RV-008", "/renovation/devis/DV-003", "/depenses/nouvelle"],
    execution: ["/depenses/nouvelle", "/depenses", "/chantiers/CH-001?onglet=finances"],
    sous_traitant: [],
  },
  "5": {
    direction: ["/", "/alertes", "/objectifs", "/comptes-rendus", "/chantiers/CH-002", "/parametres?onglet=stockage"],
    developpement: ["/", "/relances", "/comptes-rendus", "/objectifs", "/alertes"],
    execution: ["/", "/alertes", "/comptes-rendus"],
    sous_traitant: [],
  },
  "6": {
    direction: ["/", "/parametres?onglet=donnees", "/chantiers", "/finances"],
    developpement: ["/renovation"],
    execution: ["/chantiers"],
    sous_traitant: [],
  },
};
const ECRANS = PHASES[process.env.CAPTURES_PHASE ?? "6"] ?? PHASES["6"]!;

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
  chemin === "/"
    ? "tableau-de-bord"
    : chemin
        .slice(1)
        .replace(AGENCE_ROQUEBRUNE, "fiche-agence")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[/?=&#]/g, "-")
        .toLowerCase();

for (const role of Object.keys(ECRANS) as RoleDemo[]) {
  test.describe(`captures ${role}`, () => {
    test.use({ storageState: etat(role) });
    test(`écrans ${role}`, async ({ page }, info) => {
      test.skip(ECRANS[role].length === 0, "aucun nouvel écran pour ce rôle dans cette phase");
      for (const chemin of ECRANS[role]) {
        const [adresse, onglet] = chemin.split("#");
        await page.goto(adresse ?? chemin);
        await page.waitForLoadState("networkidle");
        if (onglet) await page.getByRole("tab", { name: onglet }).click();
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
