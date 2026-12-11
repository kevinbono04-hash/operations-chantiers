import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { admin } from "../rls/aide";
import { etat } from "./comptes";
import { lireOperation, operationDeTest, supprimerOperations, titreUnique } from "./donnees";

// Phase 2 : immobilier. Chaque test travaille sur sa propre opération, supprimée à la fin.

const visible = (page: Page, nom: string | RegExp) => page.getByRole("button", { name: nom }).locator("visible=true").first();

test.describe("direction : opérations", () => {
  test.use({ storageState: etat("direction") });

  test("critère de la phase 2 : 5 champs, puis la marge se calcule en direct", async ({ page }, info) => {
    const titre = titreUnique(info);
    try {
      await page.goto("/immobilier/nouvelle");
      await page.getByLabel("Ville").fill("Antibes");
      await page.getByLabel("Type de bien").selectOption("Appartement");
      await page.getByLabel("Prix demandé").fill("250000");
      await page.getByLabel("Surface").fill("60");
      await page.getByLabel("Source").selectOption("Agence");
      await page.getByLabel("Nom du bien (facultatif)").fill(titre);
      await page.getByRole("button", { name: "Créer et calculer la marge" }).click();

      await expect(page).toHaveURL(/\/immobilier\/IM-\d+\?nouvelle=1/);
      await expect(page.getByText("Opération créée.")).toBeVisible();
      const marge = page.getByTestId("marge");
      await expect(marge).toHaveText("—");

      // Revente saisie : la marge apparaît pendant la frappe, sans enregistrer.
      await page.getByLabel("Revente FAI estimée", { exact: true }).fill("400000");
      await expect(marge).toHaveText(/^\d+,\d\s%$/);
      await expect(page.getByTestId("benefice")).not.toHaveText("—");

      await visible(page, "Enregistrer").click();
      await expect(page.getByText("Opération enregistrée.")).toBeVisible();
      await expect.poll(async () => Number((await lireOperation(titre))?.revente_fai)).toBe(400_000);
      // Les 39 vérifications sont créées avec l'opération.
      await expect(page.getByRole("link", { name: /Vérifications\s*0\/39/ })).toBeVisible();
    } finally {
      await supprimerOperations(titre);
    }
  });

  test("kanban : glisser une carte vers l'étape suivante", async ({ page, isMobile }, info) => {
    test.skip(isMobile, "glisser à la souris (sur téléphone : appui long ou menu de la carte)");
    const titre = titreUnique(info);
    try {
      const op = await operationDeTest(titre, { statut: "À chiffrer" });
      await page.goto(`/immobilier?vue=kanban&q=${encodeURIComponent(titre)}`);
      const carte = page.getByTestId(`carte-${op.ref}`);
      const cible = page.getByRole("region", { name: /^Analyse/ });
      await expect(page.getByRole("region", { name: /^Opportunité : 1 opération/ })).toBeVisible();

      const depart = (await carte.boundingBox())!;
      const arrivee = (await cible.boundingBox())!;
      await page.mouse.move(depart.x + depart.width / 2, depart.y + 20);
      await page.mouse.down();
      await page.mouse.move(depart.x + depart.width / 2 + 20, depart.y + 30, { steps: 5 });
      await page.mouse.move(arrivee.x + arrivee.width / 2, arrivee.y + 80, { steps: 15 });
      await page.mouse.up();

      await expect(page.getByText(`${op.ref} : Analyse · Chiffrée.`)).toBeVisible();
      await expect(page.getByRole("region", { name: /^Analyse : 1 opération/ })).toBeVisible();
      await expect.poll(async () => (await lireOperation(titre))?.statut).toBe("Analysé");
    } finally {
      await supprimerOperations(titre);
    }
  });

  test("kanban : menu de la carte et motif d'abandon", async ({ page }, info) => {
    const titre = titreUnique(info);
    try {
      const op = await operationDeTest(titre, { statut: "Visité" });
      await page.goto(`/immobilier?vue=kanban&q=${encodeURIComponent(titre)}`);
      await page.getByRole("button", { name: `Changer l'étape de ${op.ref}` }).click();
      await page.getByRole("menuitem", { name: "Abandonnée" }).click();
      await page.getByLabel("Motif d'abandon").fill("Marge insuffisante après visite");
      await page.getByRole("button", { name: "Abandonner" }).click();

      await expect(page.getByText(`${op.ref} : Abandonnée.`)).toBeVisible();
      await expect.poll(async () => (await lireOperation(titre))?.motif).toBe("Marge insuffisante après visite");
      expect((await lireOperation(titre))?.statut).toBe("Abandonné");
    } finally {
      await supprimerOperations(titre);
    }
  });

  test("tableau filtré puis export CSV des mêmes lignes", async ({ page }) => {
    await page.goto("/immobilier?q=IM-009");
    await expect(page.getByRole("link", { name: /IM-009/ }).locator("visible=true")).toHaveCount(1);
    await expect(page.getByRole("link", { name: /IM-008/ }).locator("visible=true")).toHaveCount(0);

    const telechargement = page.waitForEvent("download");
    await page.getByRole("link", { name: /CSV/ }).click();
    const fichier = await telechargement;
    expect(fichier.suggestedFilename()).toMatch(/^operations-\d{4}-\d{2}-\d{2}\.csv$/);
    const csv = await readFile((await fichier.path())!, "utf8");
    const lignes = csv.trim().split("\r\n");
    expect(lignes[0]).toContain("Réf.;Société;Titre;Type;Ville");
    expect(lignes).toHaveLength(2);
    expect(lignes[1]).toMatch(/^IM-009;/);
    expect(lignes[1]).toContain("Compromis");
  });

  test("lettre d'offre en PDF", async ({ page }) => {
    await page.goto("/immobilier/IM-008");
    const telechargement = page.waitForEvent("download");
    await page.getByRole("button", { name: "Lettre d'offre (PDF)" }).click();
    const fichier = await telechargement;
    expect(fichier.suggestedFilename()).toBe("Offre IM-008.pdf");
    const contenu = await readFile((await fichier.path())!);
    expect(contenu.subarray(0, 5).toString()).toBe("%PDF-");
    // Le PDF est fabriqué dans le navigateur (D-044) : le serveur ne renvoie que les données.
    const reponse = await page.request.get("/immobilier/IM-008/offre");
    expect(reponse.headers()["content-type"]).toContain("application/json");
    expect((await reponse.json()).destinataire).toContain("pour transmission au vendeur");
  });

  test("vérifications : cocher un point fait avancer la barre", async ({ page }, info) => {
    const titre = titreUnique(info);
    try {
      const op = await operationDeTest(titre);
      await page.goto(`/immobilier/${op.ref}?onglet=verifications`);
      const groupe = page.getByRole("radiogroup").first();
      await groupe.getByRole("radio", { name: "OK" }).click();
      await expect(groupe.getByRole("radio", { name: "OK" })).toHaveAttribute("aria-checked", "true");
      await expect(page.getByRole("link", { name: /Vérifications\s*1\/39/ })).toBeVisible();
      await expect.poll(async () => {
        const { data } = await admin().from("verifications").select("statut").eq("operation_id", op.id).eq("statut", "OK");
        return data?.length;
      }).toBe(1);
    } finally {
      await supprimerOperations(titre);
    }
  });

  test("scénarios Prudent / Cible / Optimiste calculés depuis l'opération", async ({ page }, info) => {
    const titre = titreUnique(info);
    try {
      const op = await operationDeTest(titre);
      await page.goto(`/immobilier/${op.ref}?onglet=scenarios`);
      await page.getByRole("button", { name: "Calculer les 3 scénarios" }).click();
      await expect(page.getByText("Scénarios calculés à partir de l'opération.")).toBeVisible();
      for (const nom of ["Prudent", "Cible", "Optimiste"]) {
        await expect(page.getByRole("heading", { name: nom })).toBeVisible();
      }
    } finally {
      await supprimerOperations(titre);
    }
  });

  test("revente par lots : la revente est la somme des lots", async ({ page }, info) => {
    const titre = titreUnique(info);
    try {
      const op = await operationDeTest(titre, { type: "Division" });
      await page.goto(`/immobilier/${op.ref}`);
      await page.getByRole("radio", { name: "Par lots (division)" }).click();
      await visible(page, "Enregistrer").click();
      await expect(page.getByText("Opération enregistrée.")).toBeVisible();
      await page.getByLabel("Nom du nouveau lot").fill("Lot A – studio");
      await page.getByLabel("Nom du nouveau lot").press("Enter");
      await expect(page.getByText("Lot ajouté.")).toBeVisible();
      await expect.poll(async () => (await lireOperation(titre))?.mode_revente).toBe("lots");
    } finally {
      await supprimerOperations(titre);
    }
  });
});

test.describe("développement : jalons d'achat réservés à la direction", () => {
  test.use({ storageState: etat("developpement") });

  test("« Offre envoyée » refusée depuis le kanban", async ({ page }, info) => {
    const titre = titreUnique(info);
    try {
      const op = await operationDeTest(titre, { statut: "Visité" });
      await page.goto(`/immobilier?vue=kanban&q=${encodeURIComponent(titre)}`);
      await page.getByRole("button", { name: `Changer l'étape de ${op.ref}` }).click();
      await expect(page.getByRole("menuitem", { name: /Offre envoyée/ })).toHaveAttribute("aria-disabled", "true");
      await expect(page.getByRole("menuitem", { name: /Financement/ })).toHaveAttribute("aria-disabled", "true");
      await page.getByRole("menuitem", { name: "Chiffrée" }).click();
      await expect(page.getByText(`${op.ref} : Analyse · Chiffrée.`)).toBeVisible();
      await expect.poll(async () => (await lireOperation(titre))?.statut).toBe("Analysé");
    } finally {
      await supprimerOperations(titre);
    }
  });

  test("« Offre envoyée » grisée sur la fiche", async ({ page }) => {
    await page.goto("/immobilier/IM-006");
    await expect(page.getByLabel("Étape de l'opération").locator("option", { hasText: "Offre envoyée" })).toBeDisabled();
  });
});
