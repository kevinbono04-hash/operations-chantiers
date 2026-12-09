import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { admin } from "../rls/aide";
import { etat } from "./comptes";
import { chantierDeTest, supprimerChantiers, supprimerPhotosDepuis, titreUnique } from "./donnees";

// Phase 3 : chantiers. Les tests travaillent sur leurs propres chantiers, ou
// retirent ce qu'ils ont ajouté aux chantiers de la démonstration.

const CH1 = "c4000000-0000-4000-8000-000000000001";
const PHOTO = "supabase/photos-demo/chantiers/c4000000-0000-4000-8000-000000000002/demo-sdb-apres.jpg";

async function prendrePhoto(page: Page, declencheur: () => Promise<void>) {
  const [selecteur] = await Promise.all([page.waitForEvent("filechooser"), declencheur()]);
  await selecteur.setFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: await readFile(PHOTO) });
}

test.describe("critère de la phase 3", () => {
  test.use({ storageState: etat("execution") });

  test("depuis le téléphone, une photo en 2 clics apparaît sur le tableau de bord de la direction", async ({ page, browser }, info) => {
    test.skip(info.project.name !== "mobile", "Le critère se joue sur téléphone.");
    const depuis = new Date().toISOString();
    const directionCtx = await browser.newContext({ storageState: etat("direction"), viewport: { width: 1440, height: 900 } });
    const direction = await directionCtx.newPage();
    try {
      await direction.goto("/");
      await direction.waitForLoadState("networkidle");
      const mur = direction.getByTestId("mur-photos");
      await expect(mur).toBeVisible();
      const avant = await mur.getByRole("img").count();

      await page.goto("/");
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: "Ajouter" }).click(); // clic 1
      await page.getByLabel("Chantier concerné").selectOption(CH1);
      await prendrePhoto(page, () => page.getByRole("button", { name: "Photo", exact: true }).click()); // clic 2
      await expect(page.getByText("Photo envoyée · CH-001")).toBeVisible({ timeout: 20_000 });

      // Sans recharger : la photo arrive en direct chez la direction.
      await expect(mur.getByRole("img", { name: "Photo CH-001" })).toBeVisible({ timeout: 20_000 });
      expect(await mur.getByRole("img").count()).toBeGreaterThanOrEqual(Math.min(avant, 7));
    } finally {
      await directionCtx.close();
      await supprimerPhotosDepuis(CH1, depuis);
    }
  });

  test("sans réseau, la photo attend dans le téléphone puis part toute seule", async ({ page, context }, info) => {
    test.skip(info.project.name !== "mobile", "Parcours téléphone.");
    const depuis = new Date().toISOString();
    try {
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      await page.getByLabel("Chantier de la photo").selectOption({ index: 0 });
      const cible = await page.getByLabel("Chantier de la photo").inputValue();
      await context.setOffline(true);
      await prendrePhoto(page, () => page.getByRole("button", { name: "Prendre une photo" }).click());
      await expect(page.getByText("Pas de réseau")).toBeVisible();
      await expect(page.getByRole("button", { name: /1 photo en attente/ })).toBeVisible();

      await context.setOffline(false);
      await expect(page.getByText(/Photo envoyée · CH-00/)).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole("button", { name: /en attente/ })).toHaveCount(0);
      await supprimerPhotosDepuis(cible, depuis);
    } finally {
      await context.setOffline(false);
      await supprimerPhotosDepuis(CH1, depuis);
      await supprimerPhotosDepuis("c4000000-0000-4000-8000-000000000002", depuis);
    }
  });
});

test.describe("direction : planning et démarrage", () => {
  test.use({ storageState: etat("direction") });

  test("déplacer une tâche décale celles qui en dépendent, week-ends exclus", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Le planning se modifie sur ordinateur.");
    const nom = titreUnique(info);
    try {
      // Lundi 4 → mercredi 6 janvier 2027, puis jeudi 7 → vendredi 8.
      const ch = await chantierDeTest(nom, {}, [{ titre: "Dépose", debut: "2027-01-04", fin: "2027-01-06", ordre: 1 }]);
      const { data: suite } = await admin()
        .from("taches")
        .insert({ chantier_id: ch.id, titre: "Plomberie", debut: "2027-01-07", fin: "2027-01-08", depend_de: ch.taches[0], ordre: 2 })
        .select("id")
        .single();

      await page.goto(`/chantiers/${ch.ref}?onglet=planning`);
      await page.waitForLoadState("networkidle");
      await page.locator(`[data-tache="${ch.taches[0]}"]`).focus();
      await page.keyboard.press("ArrowRight");
      await expect(page.getByText("2 tâches replanifiées (décalage en cascade).")).toBeVisible();

      const { data } = await admin().from("taches").select("id, debut, fin").in("id", [ch.taches[0]!, suite!.id]);
      const parId = new Map((data ?? []).map((t) => [t.id, t]));
      expect(parId.get(ch.taches[0]!)).toMatchObject({ debut: "2027-01-05", fin: "2027-01-07" });
      // Plomberie : vendredi 8 et lundi 11 (le week-end ne compte pas).
      expect(parId.get(suite!.id)).toMatchObject({ debut: "2027-01-08", fin: "2027-01-11" });
    } finally {
      await supprimerChantiers(nom);
    }
  });

  test("sans acompte, le démarrage se force après avertissement", async ({ page }, info) => {
    const nom = titreUnique(info);
    try {
      const ch = await chantierDeTest(nom, { statut: "Planifié", devis_ht: 40_000 });
      await page.goto(`/chantiers/${ch.ref}`);
      await page.waitForLoadState("networkidle");
      await page.getByLabel("Statut du chantier").selectOption("En cours");
      // 3 chantiers sont déjà en cours pour un maximum conseillé de 2.
      await expect(page.getByRole("heading", { name: "Beaucoup de chantiers en cours" })).toBeVisible();
      await page.getByRole("button", { name: "Démarrer quand même" }).click();
      await expect(page.getByRole("heading", { name: "Acompte non encaissé" })).toBeVisible();
      await expect(page.getByText(/Acompte insuffisant : 0 % encaissé sur 30 % demandé/)).toBeVisible();
      await page.getByRole("button", { name: "Forcer le démarrage" }).click();
      await expect(page.getByText("Statut : En cours.")).toBeVisible();
      const { data } = await admin().from("chantiers").select("statut, demarrage_force").eq("id", ch.id).single();
      expect(data).toEqual({ statut: "En cours", demarrage_force: true });
    } finally {
      await supprimerChantiers(nom);
    }
  });

  test("annoter une photo garde l'originale", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Tracé à la souris.");
    const nom = titreUnique(info);
    try {
      const ch = await chantierDeTest(nom);
      const chemin = `chantiers/${ch.id}/test-annotation.jpg`;
      await admin().storage.from("photos").upload(chemin, await readFile(PHOTO), { contentType: "image/jpeg" });
      const { data: media } = await admin()
        .from("medias")
        .insert({ bucket_path: chemin, objet_type: "chantier", objet_id: ch.id, legende: "Mur à reprendre", auteur_id: "11111111-1111-4111-8111-111111111111" })
        .select("id")
        .single();

      await page.goto(`/chantiers/${ch.ref}?onglet=photos`);
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: /Mur à reprendre/ }).click();
      await page.getByRole("button", { name: "Annoter" }).click();
      const zone = page.getByLabel("Zone d'annotation : tracez au doigt ou à la souris");
      await expect(zone).toBeVisible();
      await page.waitForTimeout(300); // l'image source se charge dans le canevas
      const b = (await zone.boundingBox())!;
      await page.mouse.move(b.x + b.width * 0.3, b.y + b.height * 0.3);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width * 0.6, b.y + b.height * 0.5, { steps: 8 });
      await page.mouse.up();
      await page.getByRole("button", { name: "Enregistrer l'annotation" }).click();
      await expect(page.getByText("Annotation enregistrée.")).toBeVisible();

      const { data } = await admin().from("medias").select("bucket_path, annotation_path").eq("id", media!.id).single();
      expect(data!.bucket_path).toBe(chemin);
      expect(data!.annotation_path).toMatch(new RegExp(`^chantiers/${ch.id}/${media!.id}-annotee-\\d+\\.jpg$`));
    } finally {
      await supprimerChantiers(nom);
    }
  });

  test("galerie : filtres et comparateur avant / après", async ({ page }) => {
    await page.goto("/chantiers/CH-002?onglet=photos");
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("list", { name: "Photos de CH-002" }).getByRole("listitem")).toHaveCount(3);
    await page.getByLabel("Moment").selectOption("Après");
    await expect(page.getByRole("list", { name: "Photos de CH-002" }).getByRole("listitem")).toHaveCount(1);
    await page.getByRole("button", { name: "Avant / après" }).click();
    await expect(page.getByRole("slider", { name: "Comparer avant et après : Salle de bain" })).toBeVisible();
  });
});

test.describe("exécution : le terrain", () => {
  test.use({ storageState: etat("execution") });

  test("cocher la checklist et changer le statut d'une tâche", async ({ page }, info) => {
    const nom = titreUnique(info);
    try {
      const ch = await chantierDeTest(nom, {}, [
        { titre: "Pose du receveur", checklist: [{ texte: "Pente vérifiée", fait: false }], ordre: 1 },
      ]);
      await page.goto(`/chantiers/${ch.ref}?onglet=taches`);
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: /Pose du receveur/ }).click();
      await page.getByRole("checkbox", { name: "Pente vérifiée" }).check();
      await expect(page.getByText("Checklist (1/1)")).toBeVisible();
      await page.getByRole("button", { name: "En cours", exact: true }).click();
      await expect(page.getByText("Tâche : En cours.")).toBeVisible();
      const { data } = await admin().from("taches").select("statut, checklist").eq("id", ch.taches[0]!).single();
      expect(data).toEqual({ statut: "En cours", checklist: [{ texte: "Pente vérifiée", fait: true }] });
    } finally {
      await supprimerChantiers(nom);
    }
  });

  test("« + » puis « Note » ou « Problème » ouvre le formulaire du chantier", async ({ page }, info) => {
    const nom = titreUnique(info);
    try {
      const ch = await chantierDeTest(nom);
      await page.goto(`/chantiers/${ch.ref}`);
      await page.waitForLoadState("networkidle");
      const ajouter = page.getByRole("button", { name: "Ajouter", exact: true }).locator("visible=true").first();
      await ajouter.click();
      await page.getByRole("button", { name: "Note" }).click();
      await expect(page).toHaveURL(new RegExp(`/chantiers/${ch.ref}\\?onglet=journal`));
      await expect(page.getByLabel("Note du jour")).toBeFocused();
      await page.getByLabel("Note du jour").fill("Chape coulée dans l'entrée.");
      await page.getByRole("button", { name: "Ajouter au journal" }).click();
      await expect(page.getByText("Note ajoutée au journal.")).toBeVisible();
      await expect(page.getByText("Chape coulée dans l'entrée.")).toBeVisible();

      await ajouter.click();
      await page.getByRole("button", { name: "Problème" }).click();
      await page.getByLabel("Problème", { exact: true }).fill("Fuite sous l'évier");
      await page.getByLabel("Gravité").selectOption("Haute");
      await page.getByRole("button", { name: "Signaler" }).click();
      await expect(page.getByText("Problème signalé.")).toBeVisible();
      await page.getByRole("button", { name: "Résolu" }).click();
      await expect(page.getByText("Problème résolu.")).toBeVisible();

      await page.goto(`/chantiers/${ch.ref}?onglet=fil`);
      await expect(page.getByText(/Problème résolu : Fuite sous l'évier/)).toBeVisible();
      await expect(page.getByText(/Chape coulée dans l'entrée/)).toBeVisible();
    } finally {
      await supprimerChantiers(nom);
    }
  });
});
