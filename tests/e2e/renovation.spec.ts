import { expect, test } from "@playwright/test";
import { admin } from "../rls/aide";
import { etat } from "./comptes";
import { titreUnique } from "./donnees";

// Phase 4 : le parcours d'un lead de rénovation, du premier appel au chantier.

const CH2 = "c4000000-0000-4000-8000-000000000002";

/** Supprime un lead de test et tout ce qu'il a créé (visite, devis, chantier). Base locale seulement. */
async function supprimerLead(besoin: string) {
  const base = admin();
  const { data: leads } = await base.from("leads_renovation").select("id").eq("besoin", besoin);
  for (const { id } of leads ?? []) {
    const [{ data: devis }, { data: visites }, { data: chantiers }] = await Promise.all([
      base.from("devis").select("id").eq("lead_id", id),
      base.from("visites_techniques").select("id").eq("lead_id", id),
      base.from("chantiers").select("id").eq("lead_id", id),
    ]);
    const idsDevis = (devis ?? []).map((d) => d.id);
    const idsVisites = (visites ?? []).map((v) => v.id);
    const idsChantiers = (chantiers ?? []).map((c) => c.id);
    if (idsDevis.length) {
      await base.from("relances").delete().in("objet_id", idsDevis);
      await base.from("lignes_devis").delete().in("devis_id", idsDevis);
      await base.from("devis").update({ chantier_id: null }).in("id", idsDevis);
      await base.from("devis").delete().in("id", idsDevis);
    }
    if (idsVisites.length) {
      await base.from("lignes_visite").delete().in("visite_id", idsVisites);
      await base.from("visites_techniques").delete().in("id", idsVisites);
    }
    if (idsChantiers.length) {
      await base.from("lots").delete().in("chantier_id", idsChantiers);
      await base.from("chantiers").delete().in("id", idsChantiers);
    }
    await base.from("leads_renovation").delete().eq("id", id);
    await base.from("journal_activite").delete().in("record_id", [id, ...idsDevis, ...idsVisites, ...idsChantiers]);
  }
}

test.describe("rénovation (direction)", () => {
  test.use({ storageState: etat("direction") });

  test("kanban des 9 étapes, avec la marge pondérée et le compte à rebours", async ({ page }) => {
    await page.goto("/renovation");
    await expect(page.getByText("Marge pondérée des leads ouverts")).toBeVisible();
    for (const etape of ["Nouveau", "Visite faite", "Devis envoyé", "Signé", "Perdu"]) {
      await expect(page.getByRole("region", { name: "Leads par étape" }).getByRole("region", { name: new RegExp(`^${etape} :`) })).toBeAttached();
    }
    await expect(page.getByTestId("carte-RV-004").getByText(/Devis (attendu sous|en retard)/)).toBeVisible();
    await page.getByRole("link", { name: "Tableau", exact: true }).click();
    await expect(page.getByRole("link", { name: "RV-008" }).first()).toBeVisible();
  });

  test("du lead au chantier : visite, devis par la bibliothèque, alerte de marge, envoi, signature", async ({ page }, info) => {
    test.setTimeout(120_000);
    const besoin = titreUnique(info, "Rénovation cuisine");
    try {
      // 1. Nouveau lead, budget en fourchette
      await page.goto("/renovation/nouveau");
      await page.getByLabel("Besoin").fill(besoin);
      await page.getByLabel("Ville").fill("Antibes");
      await page.getByLabel("Budget estimé minimum").fill("20000");
      await page.getByLabel("Budget estimé maximum").fill("35000");
      await page.getByRole("button", { name: "Créer le lead" }).click();
      await expect(page).toHaveURL(/\/renovation\/RV-\d+$/);
      await expect(page.getByRole("heading", { name: besoin })).toBeVisible();
      await expect(page.getByText(/20\s000\s€ – 35\s000\s€/)).toBeVisible();

      // 2. Visite technique : une rubrique par écran, enregistrement automatique, conclusion
      await page.getByRole("button", { name: "Commencer la visite" }).click();
      await expect(page).toHaveURL(/\/visite$/);
      await expect(page.getByText(/Écran 1 sur \d+/)).toBeVisible();
      const premier = page.locator("article").first();
      await premier.getByLabel("Constat").fill("Tableau électrique ancien, sans différentiel.");
      await premier.getByText("Élevé", { exact: true }).click();
      await expect(premier.getByText("Enregistré")).toBeVisible();
      await page.getByRole("button", { name: "Conclusion" }).click();
      await expect(page.getByText("Points de vigilance")).toBeVisible();
      await page.getByText("Devis", { exact: true }).click();
      await page.getByLabel("Synthèse de la visite").fill("Cuisine à refaire, électricité à reprendre.");
      await page.getByRole("button", { name: "Conclure la visite" }).click();
      await expect(page.getByText(/compte à rebours du devis démarre/)).toBeVisible();
      await expect(page.getByLabel("Étape du lead")).toHaveValue("Visite faite");
      await expect(page.getByText(/Devis attendu sous 7\d h/)).toBeVisible();

      // 3. Devis : lignes depuis la bibliothèque, marge en direct, alerte sous le minimum
      await page.getByRole("button", { name: "Nouveau devis" }).click();
      await expect(page).toHaveURL(/\/renovation\/devis\/DV-\d+$/);
      await page.getByRole("button", { name: "Bibliothèque de prix" }).click();
      await page.getByRole("dialog").getByRole("button", { name: /Pose d'une cuisine équipée/ }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Fermer" }).click();
      await page.getByLabel(/Quantité, Pose d'une cuisine/).fill("4");
      await expect(page.getByTestId("total-ht")).toHaveText(/1\s520,00\s€/);
      await expect(page.getByTestId("marge")).toContainText("42,1");

      // Un prix bradé fait passer la marge sous le minimum : l'envoi demande confirmation.
      await page.getByLabel(/Prix unitaire HT, Pose d'une cuisine/).fill("250");
      await expect(page.getByRole("alert").filter({ hasText: "Marge sous le minimum" })).toBeVisible();
      await page.getByRole("button", { name: "Marquer comme envoyé" }).click();
      await expect(page.getByRole("dialog", { name: "Marge sous le minimum" })).toBeVisible();
      await page.getByRole("button", { name: "Revoir les prix" }).click();

      // Prix par la marge : 30 % visés sur un coût de 220 € → 314,29 €
      await page.getByLabel("Prix par la marge").check();
      await page.getByLabel("Marge visée").fill("30");
      await expect(page.getByLabel(/Prix unitaire HT, Pose d'une cuisine/)).toHaveValue("314,29");
      await expect(page.getByRole("alert").filter({ hasText: "Marge sous le minimum" })).toHaveCount(0);

      // PDF à notre en-tête
      const telechargement = page.waitForEvent("download");
      await page.getByRole("button", { name: "Télécharger le PDF" }).click();
      expect((await telechargement).suggestedFilename()).toMatch(/^Devis DV-\d+\.pdf$/);

      await page.getByRole("button", { name: "Marquer comme envoyé" }).click();
      await expect(page.getByText("Devis marqué comme envoyé.")).toBeVisible();
      await expect(page.getByText("Un devis envoyé ne se modifie plus")).toBeVisible();

      // 4. Accepté : le lead est signé, le chantier se crée tout seul avec le budget du devis
      await page.getByRole("button", { name: "Accepté" }).click();
      await expect(page.getByText(/Devis accepté : chantier CH-\d+ créé/)).toBeVisible();
      const { data: lead } = await admin().from("leads_renovation").select("id, etape").eq("besoin", besoin).single();
      expect(lead?.etape).toBe("Signé");
      const { data: chantier } = await admin().from("chantiers").select("budget, devis_ht").eq("lead_id", lead?.id ?? "").single();
      expect(Number(chantier?.devis_ht)).toBeCloseTo(1257.16, 2);
      expect(Number(chantier?.budget)).toBe(880);
    } finally {
      await supprimerLead(besoin);
    }
  });

  test("un avenant accepté augmente le budget du chantier", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Un seul projet modifie le budget du chantier de démonstration.");
    const base = admin();
    const { data: avant } = await base.from("chantiers").select("budget, devis_ht").eq("id", CH2).single();
    let avenant: string | null = null;
    try {
      await page.goto("/chantiers/CH-002?onglet=finances");
      await expect(page.getByRole("list", { name: "Devis et avenants" }).getByText("DV-004")).toBeVisible();
      await page.getByRole("button", { name: "Nouvel avenant" }).click();
      await expect(page).toHaveURL(/\/renovation\/devis\/DV-\d+$/);
      avenant = page.url().split("/").at(-1) ?? null;
      await page.getByRole("button", { name: "Ligne libre" }).click();
      await page.getByLabel("Désignation, ligne 1").fill("Prise supplémentaire cuisine");
      await page.getByLabel("Quantité, Prise supplémentaire cuisine").fill("2");
      await page.getByLabel("Coût unitaire, Prise supplémentaire cuisine").fill("60");
      await page.getByLabel("Prix unitaire HT, Prise supplémentaire cuisine").fill("110");
      await page.getByRole("button", { name: "Marquer comme envoyé" }).click();
      await expect(page.getByText("Devis marqué comme envoyé.")).toBeVisible();
      await page.getByRole("button", { name: "Accepté" }).click();
      await expect(page.getByText("Avenant accepté : budget du chantier mis à jour.")).toBeVisible();
      const { data: apres } = await base.from("chantiers").select("budget, devis_ht").eq("id", CH2).single();
      expect(Number(apres?.budget)).toBe(Number(avant?.budget) + 120);
      expect(Number(apres?.devis_ht)).toBe(Number(avant?.devis_ht) + 220);
    } finally {
      await base.from("chantiers").update({ budget: avant?.budget, devis_ht: avant?.devis_ht }).eq("id", CH2);
      if (avenant) {
        const { data: d } = await base.from("devis").select("id").eq("ref", avenant).maybeSingle();
        if (d) {
          await base.from("lignes_devis").delete().eq("devis_id", d.id);
          await base.from("devis").delete().eq("id", d.id);
          await base.from("journal_activite").delete().eq("record_id", d.id);
        }
      }
    }
  });
});

test.describe("visite technique sur téléphone", () => {
  test.use({ storageState: etat("developpement") });

  test("une rubrique par écran, avec photo et dictée par point", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile", "La visite se fait sur téléphone.");
    const besoin = titreUnique(info, "Visite salle de bain");
    const { data: lead } = await admin().from("leads_renovation").insert({ besoin, ville: "Cannes", etape: "Visite planifiée" }).select("ref").single();
    try {
      await page.goto(`/renovation/${lead?.ref}`);
      await page.getByRole("button", { name: "Commencer la visite" }).click();
      await expect(page.getByText(/Écran 1 sur \d+/)).toBeVisible();
      const titre = page.getByRole("navigation", { name: "Avancement de la visite" }).locator("span.font-medium");
      const rubrique = await titre.textContent();
      await expect(page.locator("article").first().getByRole("button", { name: /^Photo :/ })).toBeVisible();
      await page.getByRole("button", { name: "Suivant" }).click();
      await expect(page.getByText(/Écran 2 sur \d+/)).toBeVisible();
      await expect(titre).not.toHaveText(rubrique ?? "");
      const largeur = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(largeur).toBeLessThanOrEqual(390);
    } finally {
      await supprimerLead(besoin);
    }
  });
});

test.describe("réserves pointées sur le plan", () => {
  test.use({ storageState: etat("direction") });

  test("ajouter le plan, puis pointer une réserve dessus", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Un seul plan de démonstration à la fois.");
    const titre = titreUnique(info, "Joint de douche");
    const base = admin();
    const { data: ch4 } = await base.from("chantiers").select("id").eq("ref", "CH-004").single();
    const CH4 = ch4?.id ?? "";
    try {
      await page.goto("/chantiers/CH-004?onglet=problemes");
      await page.waitForLoadState("networkidle");
      const [selecteur] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Ajouter le plan" }).click()]);
      await selecteur.setFiles("supabase/photos-demo/chantiers/c4000000-0000-4000-8000-000000000002/demo-cuisine-meubles.jpg");
      await expect(page.getByRole("img", { name: "Plan du chantier", exact: true })).toBeVisible({ timeout: 15_000 });

      await page.getByLabel("Problème", { exact: true }).fill(titre);
      await page.getByLabel("Réserve émise à la réception").check();
      await page.getByTestId("plan-repere").click({ position: { x: 40, y: 30 } });
      await page.getByRole("button", { name: "Signaler" }).click();
      await expect(page.getByText("Réserve enregistrée.")).toBeVisible();
      await expect(page.getByRole("figure").getByText(`1. ${titre}`)).toBeVisible();
      const { data } = await base.from("problemes").select("plan_x, plan_y, plan_media_id").eq("titre", titre).single();
      expect(data?.plan_media_id).toBeTruthy();
      expect(Number(data?.plan_x)).toBeGreaterThan(0);
    } finally {
      const { data: pbs } = await base.from("problemes").select("id").eq("titre", titre);
      await base.from("problemes").delete().eq("titre", titre);
      const { data: plans } = await base.from("medias").select("id, bucket_path, miniature_path").eq("chantier_id", CH4).eq("type", "plan");
      const fichiers = (plans ?? []).flatMap((m) => [m.bucket_path, m.miniature_path]).filter((f): f is string => !!f);
      if (fichiers.length) await base.storage.from("photos").remove(fichiers);
      if (plans?.length) await base.from("medias").delete().in("id", plans.map((m) => m.id));
      await base.from("journal_activite").delete().in("record_id", [...(pbs ?? []).map((p) => p.id), ...(plans ?? []).map((m) => m.id)]);
    }
  });
});
