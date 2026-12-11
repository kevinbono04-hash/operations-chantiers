import { expect, test } from "@playwright/test";
import { admin } from "../rls/aide";
import { etat } from "./comptes";
import { chantierDeTest, supprimerChantiers, titreUnique } from "./donnees";

// Phase 7f : prix conseillé et imprévus dans le devis, échéancier de facturation, agenda.

const jourParis = (decalage: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date(Date.now() + decalage * 86_400_000));

/** Retire un chantier de test avec ses devis et ses factures. Base locale seulement. */
async function nettoyer(nom: string) {
  const base = admin();
  const { data: chantiers } = await base.from("chantiers").select("id").eq("nom", nom);
  for (const { id } of chantiers ?? []) {
    const [{ data: devis }, { data: factures }] = await Promise.all([
      base.from("devis").select("id").eq("chantier_id", id),
      base.from("factures").select("id").eq("chantier_id", id),
    ]);
    const ids = [...(devis ?? []), ...(factures ?? [])].map((x) => x.id);
    const { data: lignes } = await base.from("lignes_devis").select("id").in("devis_id", (devis ?? []).map((d) => d.id));
    ids.push(...(lignes ?? []).map((l) => l.id));
    await base.from("lignes_devis").delete().in("devis_id", (devis ?? []).map((d) => d.id));
    await base.from("devis").delete().eq("chantier_id", id);
    await base.from("factures").delete().eq("chantier_id", id);
    if (ids.length) await base.from("journal_activite").delete().in("record_id", ids);
  }
  await supprimerChantiers(nom);
}

test.describe("direction : chantiers (7f)", () => {
  test.use({ storageState: etat("direction") });

  test("le devis affiche le prix conseillé, imprévus compris", async ({ page }) => {
    // DV-002 : 47 000 € de coûts + 5 % d'imprévus = 49 350 € ; 20 % de marge → 61 687,50 € HT.
    await page.goto("/renovation/devis/DV-002");
    const conseil = page.getByTestId("prix-conseille");
    await expect(conseil).toContainText(/61\s687,50/);
    await expect(conseil).toContainText("imprévus de 5 % compris");
    await expect(page.getByTestId("marge-apres-imprevus")).toBeVisible();
  });

  test("brouillon : appliquer le prix conseillé, puis préparer et émettre l'échéancier", async ({ page }, info) => {
    const nom = titreUnique(info, "E2E 7f");
    try {
      const ch = await chantierDeTest(nom, { devis_ht: 10_000, date_debut: jourParis(14), date_fin_prevue: jourParis(74), statut: "Planifié" });
      const { data: devis } = await admin().from("devis").insert({ chantier_id: ch.id, objet: nom, statut: "Brouillon" }).select("id, ref").single();
      await admin().from("lignes_devis").insert({ devis_id: devis!.id, designation: "Peinture", quantite: 1, unite: "forfait", prix_unitaire_ht: 1000, cout_unitaire: 900 });

      // 900 € + 5 % = 945 € ; 20 % de marge → 1 181,25 € HT.
      await page.goto(`/renovation/devis/${devis!.ref}`);
      await expect(page.getByTestId("prix-conseille")).toContainText("Il manque");
      await page.getByRole("button", { name: "Appliquer le prix conseillé" }).click();
      await expect(page.getByTestId("total-ht")).toContainText(/1\s181,25/);
      await expect(page.getByTestId("prix-conseille")).toContainText("au niveau conseillé");

      // Échéancier : 4 factures en brouillon, la somme fait le devis HT.
      await page.goto(`/chantiers/${ch.ref}?onglet=finances`);
      await page.getByRole("button", { name: "Préparer l'échéancier" }).click();
      await expect(page.getByTestId("apercu-echeancier").getByRole("listitem")).toHaveCount(5);
      await page.getByRole("button", { name: "Préparer les 4 factures" }).click();
      await expect(page.getByText("4 factures préparées en brouillon")).toBeVisible();
      const factures = page.getByRole("list", { name: "Factures du chantier" }).getByRole("listitem");
      await expect(factures).toHaveCount(4);
      await expect(factures.filter({ hasText: "Brouillon" })).toHaveCount(4);
      await expect(page.getByRole("button", { name: "Préparer l'échéancier" })).toHaveCount(0);

      await factures.filter({ hasText: "Acompte à la signature" }).getByRole("button", { name: /Émettre la facture/ }).click();
      await expect(page.getByText(/payable à réception/)).toBeVisible();
      await expect(factures.filter({ hasText: "Brouillon" })).toHaveCount(3);
      const { data: emises } = await admin().from("factures").select("montant_ht, montant_ttc").eq("chantier_id", ch.id).eq("statut", "Émise");
      expect(emises).toEqual([{ montant_ht: 3000, montant_ttc: 3600 }]);
    } finally {
      await nettoyer(nom);
    }
  });

  test("agenda : semaine, mois, et un rendez-vous ajouté puis retiré", async ({ page }, info) => {
    const titre = titreUnique(info, "Rdv E2E");
    const demain = jourParis(1);
    try {
      await page.goto(`/agenda?vue=semaine&date=${demain}`);
      const semaine = page.getByTestId("agenda-semaine");
      await expect(semaine.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3 }) })).toHaveCount(7);
      await expect(semaine.getByText("Réunion de chantier hebdomadaire")).toBeVisible();
      await expect(semaine.getByTestId("element-agenda").filter({ hasText: "Réunion de chantier hebdomadaire" })).toContainText("08:30");

      await page.getByRole("button", { name: "Nouveau rendez-vous" }).click();
      const dialogue = page.getByRole("dialog");
      await dialogue.getByLabel("Objet").fill(titre);
      await dialogue.getByLabel("Date", { exact: true }).fill(demain);
      await dialogue.getByLabel("Début", { exact: true }).fill("10:15");
      await page.getByRole("button", { name: "Ajouter à l'agenda" }).click();
      await expect(page.getByText("Rendez-vous ajouté à l'agenda.")).toBeVisible();
      const ajoute = semaine.getByTestId("element-agenda").filter({ hasText: titre });
      await expect(ajoute).toContainText("10:15");
      await page.getByRole("button", { name: `Retirer le rendez-vous « ${titre} »` }).click();
      await expect(ajoute).toHaveCount(0);

      await page.getByRole("link", { name: "Mois", exact: true }).click();
      await expect(page).toHaveURL(/vue=mois/);
      await expect(page.getByTestId("agenda-mois")).toBeVisible();
      await expect(page.getByTestId("titre-periode")).not.toContainText("Semaine");
    } finally {
      await admin().from("rendez_vous").delete().eq("titre", titre);
    }
  });
});

test.describe("exécution : agenda", () => {
  test.use({ storageState: etat("execution") });

  test("ne voit que les rendez-vous où elle est invitée", async ({ page }) => {
    await page.goto(`/agenda?vue=semaine&date=${jourParis(1)}`);
    await expect(page.getByTestId("agenda-semaine").getByText("Réunion de chantier hebdomadaire")).toBeVisible();
    await page.goto(`/agenda?vue=semaine&date=${jourParis(2)}`);
    await expect(page.getByText("Rendez-vous banque : financement du SPV")).toHaveCount(0);
  });
});
