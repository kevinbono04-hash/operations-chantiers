import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { admin } from "../rls/aide";
import { etat } from "./comptes";
import { titreUnique } from "./donnees";

// Phase 4 : une dépense de 2 000 € HT proposée depuis un téléphone attend la
// validation de la direction et apparaît aussitôt sur son écran.

const CH1 = "c4000000-0000-4000-8000-000000000001";
const TICKET = "supabase/photos-demo/chantiers/c4000000-0000-4000-8000-000000000002/demo-cuisine-meubles.jpg";

async function supprimerDepenses(libelle: string) {
  const base = admin();
  const { data } = await base.from("depenses").select("id").eq("libelle", libelle);
  const ids = (data ?? []).map((d) => d.id);
  if (!ids.length) return;
  const { data: medias } = await base.from("medias").select("id, bucket_path, miniature_path").eq("objet_type", "depense").in("objet_id", ids);
  const fichiers = (medias ?? []).flatMap((m) => [m.bucket_path, m.miniature_path]).filter((f): f is string => !!f);
  if (fichiers.length) await base.storage.from("photos").remove(fichiers);
  await base.from("depenses").update({ justificatif_media_id: null }).in("id", ids);
  if (medias?.length) await base.from("medias").delete().in("id", medias.map((m) => m.id));
  await base.from("journal_activite").delete().in("record_id", [...ids, ...(medias ?? []).map((m) => m.id)]);
  await base.from("depenses").delete().in("id", ids);
}

test.describe("critère de la phase 4", () => {
  test.use({ storageState: etat("execution") });

  test("2 000 € HT proposés depuis le téléphone apparaissent aussitôt chez la direction, qui valide", async ({ page, browser }, info) => {
    test.skip(info.project.name !== "mobile", "Le critère se joue sur téléphone.");
    const libelle = titreUnique(info, "Carrelage");
    const directionCtx = await browser.newContext({ storageState: etat("direction"), viewport: { width: 1440, height: 900 } });
    const direction = await directionCtx.newPage();
    try {
      await direction.goto("/");
      await direction.waitForLoadState("networkidle");

      await page.goto("/");
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: "Ajouter", exact: true }).click();
      await page.getByRole("button", { name: "Dépense", exact: true }).click();
      await page.waitForURL("**/depenses/nouvelle");
      await page.getByLabel("Sur").selectOption(CH1);
      await page.getByLabel("Ce qui a été acheté").fill(libelle);
      await page.getByRole("radio", { name: "HT" }).click();
      await page.getByLabel("Montant HT").fill("2000");
      await expect(page.getByText("la direction devra la valider")).toBeVisible();
      const [selecteur] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Photo du ticket" }).click()]);
      await selecteur.setFiles({ name: "ticket.jpg", mimeType: "image/jpeg", buffer: await readFile(TICKET) });
      await page.getByRole("button", { name: "Proposer la dépense" }).click();
      await expect(page.getByText("elle attend la validation de la direction")).toBeVisible({ timeout: 15_000 });
      await page.waitForURL("**/depenses");
      await expect(page.getByRole("list", { name: "Mes dépenses" }).getByText(libelle)).toBeVisible();

      // Chez la direction, sans recharger.
      const aValider = direction.getByTestId("depenses-a-valider");
      await expect(aValider.getByText(libelle)).toBeVisible({ timeout: 15_000 });
      await expect(direction.getByText(`Dépense à valider : ${libelle}`)).toBeVisible();

      // La direction valide ; la décision arrive sur le téléphone.
      await direction.getByRole("button", { name: `Valider : ${libelle}` }).click();
      await expect(direction.getByText(/Dépense validée\./)).toBeVisible();
      await expect(page.getByText(`Dépense validée par la direction : ${libelle}`)).toBeVisible({ timeout: 15_000 });

      // Le ticket est bien rattaché.
      const { data } = await admin().from("depenses").select("validation_statut, montant_ht, justificatif_media_id").eq("libelle", libelle).single();
      expect(data).toMatchObject({ validation_statut: "Validée", montant_ht: 2000 });
      await expect.poll(async () => (await admin().from("depenses").select("justificatif_media_id").eq("libelle", libelle).single()).data?.justificatif_media_id, { timeout: 15_000 }).toBeTruthy();
    } finally {
      await directionCtx.close();
      await supprimerDepenses(libelle);
    }
  });
});

test.describe("finances de la direction", () => {
  test.use({ storageState: etat("direction") });

  test("refuser une dépense, émettre une facture d'acompte et l'encaisser", async ({ page }, info) => {
    const libelle = titreUnique(info, "Benne");
    const base = admin();
    await base.from("depenses").insert({ chantier_id: CH1, libelle, montant_ht: 1800, tva: 360, proposee_par: "33333333-3333-4333-8333-333333333333", validation_statut: "En attente", validation_requise: true });
    const debut = new Date().toISOString();
    try {
      await page.goto("/finances");
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: `Refuser : ${libelle}` }).click();
      await page.getByLabel("Motif (facultatif)").fill("Déjà commandée");
      await page.getByRole("button", { name: "Refuser la dépense" }).click();
      await expect(page.getByTestId("finances-a-valider").getByText(libelle)).toHaveCount(0);

      await page.getByRole("button", { name: "Nouvelle facture" }).click();
      // Un chantier par projet de test, pour ne pas se gêner quand ils tournent en même temps.
      const [chantier, acompte] = info.project.name === "mobile" ? ["c4000000-0000-4000-8000-000000000003", /13\s?200/] : ["c4000000-0000-4000-8000-000000000002", /20\s?400/];
      await page.getByRole("dialog").getByLabel("Chantier", { exact: true }).selectOption(chantier);
      await expect(page.getByLabel("Montant HT")).toHaveValue(acompte);
      await page.getByRole("button", { name: "Émettre la facture" }).click();
      const message = page.getByText(/Facture FA-\d+ émise\./);
      await expect(message).toBeVisible();
      const ref = (await message.textContent())!.match(/FA-\d+/)![0];

      const ligne = page.getByRole("list", { name: "Factures" }).getByRole("listitem").filter({ hasText: ref });
      await ligne.getByRole("button", { name: /Encaisser/ }).click();
      await page.getByRole("button", { name: "Enregistrer l'encaissement" }).click();
      await expect(ligne.getByText("Payée")).toBeVisible({ timeout: 10_000 });
    } finally {
      const { data: f } = await base.from("factures").select("id").gte("created_at", debut);
      if (f?.length) {
        await base.from("encaissements").delete().in("facture_id", f.map((x) => x.id));
        await base.from("journal_activite").delete().in("record_id", f.map((x) => x.id));
        await base.from("factures").delete().in("id", f.map((x) => x.id));
      }
      await supprimerDepenses(libelle);
    }
  });
});
