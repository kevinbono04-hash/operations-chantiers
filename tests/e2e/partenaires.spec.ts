import { expect, test } from "@playwright/test";
import { admin } from "../rls/aide";
import { etat } from "./comptes";
import { titreUnique } from "./donnees";

// Critère « terminé » de l'étape 7c : « Je passe un investisseur de « Accord verbal »
// à « Contrat signé » : le total signé se met à jour ».

const IM_001 = "0b000000-0000-4000-8000-000000000001";
const ST_004 = "5a000000-0000-4000-8000-000000000004";

test.describe("direction : investisseurs", () => {
  test.use({ storageState: etat("direction") });

  test("les trois niveaux et les totaux de démonstration", async ({ page }) => {
    await page.goto("/contacts/investisseurs");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Investisseurs");
    await expect(page.getByTestId("colonne-engagements")).toHaveCount(3);
    await expect(page.getByTestId("carte-engagement").filter({ hasText: "Famille Ravel" })).toHaveCount(2);
    await expect(page.getByRole("navigation", { name: "Onglets de la section Partenaires" })).toBeVisible();
    await expect(page.getByTestId("ligne-investisseur").filter({ hasText: "Famille Ravel" })).toContainText("200 000 €");
  });

  test("un accord verbal passe en contrat signé : le total signé et les financements suivent", async ({ page }, info) => {
    const nom = titreUnique(info, "Investisseur E2E");
    const { data: contact } = await admin().from("contacts").insert({ type: "investisseur", nom }).select("id").single();
    try {
      await page.goto("/contacts/investisseurs");
      await page.getByRole("button", { name: "Nouvel engagement" }).click();
      const dialogue = page.getByRole("dialog");
      await dialogue.getByLabel("Investisseur").selectOption({ label: nom });
      await dialogue.getByLabel("Niveau").selectOption("Accord verbal");
      await dialogue.getByLabel("Opération").selectOption(IM_001);
      await dialogue.getByLabel("Montant", { exact: true }).fill("75 000");
      await dialogue.getByLabel("Prochaine étape").fill("Signer le contrat");
      await dialogue.getByRole("button", { name: "Ajouter" }).click();
      await expect(page.getByText("Engagement ajouté.")).toBeVisible();

      const ligne = page.getByTestId("ligne-investisseur").filter({ hasText: nom });
      await expect(ligne.getByRole("cell").nth(1)).toHaveText("0 €");
      await expect(ligne.getByRole("cell").nth(2)).toHaveText("75 000 €");

      await page.getByLabel(`Niveau de l'engagement de ${nom} (75 000 €)`).selectOption("Contrat signé");
      await expect(page.getByText("Engagement : contrat signé. Financement ajouté à IM-001.")).toBeVisible();
      await expect(ligne.getByRole("cell").nth(1)).toHaveText("75 000 €");
      const carte = page.getByTestId("carte-engagement").filter({ hasText: nom });
      await expect(carte).toContainText("Dans les financements");

      const { data: f } = await admin().from("financements").select("statut, montant").eq("contact_id", contact!.id).single();
      expect(f).toMatchObject({ statut: "Signé", montant: 75_000 });
    } finally {
      const { data: e } = await admin().from("engagements_investisseurs").select("id, financement_id").eq("contact_id", contact!.id);
      const ids = (e ?? []).map((x) => x.id);
      const fins = (e ?? []).map((x) => x.financement_id).filter((x): x is string => Boolean(x));
      await admin().from("engagements_investisseurs").delete().in("id", ids);
      await admin().from("financements").delete().in("id", fins);
      await admin().from("journal_activite").delete().in("record_id", [...ids, ...fins, contact!.id]);
      await admin().from("contacts").delete().eq("id", contact!.id);
    }
  });
});

test.describe("direction : conformité des sous-traitants", () => {
  test.use({ storageState: etat("direction") });

  test("quatre documents par sous-traitant ; la direction met une date à jour", async ({ page, isMobile }) => {
    await page.goto("/sous-traitants");
    const bouton = page.getByRole("button", { name: /^Conformité de Peinture & Déco 06/ });
    await expect(bouton).toHaveAccessibleName(/RC Pro : expirée le/);
    await bouton.click();
    const dialogue = page.getByRole("dialog");
    await expect(dialogue.getByTestId("document-conformite")).toHaveCount(4);
    // Une seule des deux vues modifie la fiche (les deux tournent en même temps).
    if (isMobile) return;
    const { data: avant } = await admin().from("sous_traitants").select("rc_pro_expire_le").eq("id", ST_004).single();
    try {
      await dialogue.getByLabel("RC Pro valable jusqu'au").fill("2030-12-31");
      await dialogue.getByRole("button", { name: "Enregistrer" }).click();
      await expect(page.getByText("Conformité mise à jour.")).toBeVisible();
      await expect(bouton).toHaveAccessibleName(/RC Pro : valable jusqu'au 31\/12\/2030/);
    } finally {
      await admin().from("sous_traitants").update({ rc_pro_expire_le: avant!.rc_pro_expire_le }).eq("id", ST_004);
      await admin().from("journal_activite").delete().eq("record_id", ST_004).gte("created_at", new Date(Date.now() - 600_000).toISOString());
    }
  });
});

test.describe("développement : investisseurs sans modifier la conformité", () => {
  test.use({ storageState: etat("developpement") });

  test("voit les engagements ; la conformité est en lecture seule", async ({ page }) => {
    await page.goto("/contacts/investisseurs");
    await expect(page.getByTestId("carte-engagement").filter({ hasText: "Famille Ravel" })).toHaveCount(2);
    await page.goto("/sous-traitants");
    await page.getByRole("button", { name: /^Conformité de Peinture & Déco 06/ }).click();
    await expect(page.getByRole("dialog").getByTestId("document-conformite")).toHaveCount(4);
    await expect(page.getByRole("dialog").getByLabel("RC Pro valable jusqu'au")).toHaveCount(0);
  });
});

test.describe("exécution : pas d'investisseurs", () => {
  test.use({ storageState: etat("execution") });

  test("la page des investisseurs est refusée", async ({ page }) => {
    await page.goto("/contacts/investisseurs");
    await expect(page).toHaveURL(/acces=refuse/);
  });
});
