import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { admin } from "../rls/aide";
import { etat } from "./comptes";
import { contactDeTest, supprimerContacts, titreUnique } from "./donnees";

// Phase 2 : contacts, agences, échanges et RGPD. Chaque test crée et supprime ses propres fiches.

test.describe("direction : contacts", () => {
  test.use({ storageState: etat("direction") });

  test("créer un contact, puis noter un appel sur sa fiche", async ({ page }, info) => {
    const nom = titreUnique(info, "Vendeur");
    try {
      await page.goto("/contacts");
      await page.getByRole("link", { name: "Nouveau contact" }).click();
      await page.getByLabel("Type de contact").selectOption("vendeur");
      await page.getByLabel("Prénom").fill("Jeanne");
      await page.getByLabel("Nom", { exact: true }).fill(nom);
      await page.getByLabel("Téléphone").fill(`06 ${String(Date.now()).slice(-8).replace(/(\d{2})(?=\d)/g, "$1 ")}`);
      await page.getByRole("button", { name: "Créer le contact" }).click();

      await expect(page.getByRole("heading", { level: 1, name: `Jeanne ${nom}` })).toBeVisible();
      await page.getByLabel("Résumé").fill("Vendeur pressé, succession à régler");
      await page.getByLabel("Résultat").fill("Rappeler lundi avec une offre");
      await page.getByRole("button", { name: "Noter l'échange" }).click();
      await expect(page.getByText("Échange noté.")).toBeVisible();
      await expect(page.getByRole("heading", { name: "Échanges (1)" })).toBeVisible();
      await expect(page.getByText("→ Rappeler lundi avec une offre")).toBeVisible();
    } finally {
      await supprimerContacts(nom);
    }
  });

  test("fiche unique : un téléphone déjà connu propose la fiche existante", async ({ page }, info) => {
    const nom = titreUnique(info, "Doublon");
    try {
      await page.goto("/contacts/nouveau?type=agence");
      await page.getByLabel(/^Société/).fill("Agence en double");
      await page.getByLabel("Nom", { exact: true }).fill(nom);
      // Même numéro que Roquebrune Conseil (04 93 10 20 14), écrit autrement.
      await page.getByLabel("Téléphone").fill("+33 4 93 10 20 14");
      await page.getByRole("button", { name: "Créer le contact" }).click();

      await expect(page.getByRole("alert").filter({ hasText: "existe déjà" })).toContainText("Ce contact existe déjà : Lucas Garcia");
      // La saisie est conservée pour pouvoir corriger.
      await expect(page.getByLabel("Nom", { exact: true })).toHaveValue(nom);
      await page.getByRole("link", { name: "Ouvrir la fiche de Lucas Garcia" }).click();
      await expect(page.getByRole("heading", { level: 1, name: "Roquebrune Conseil" })).toBeVisible();
    } finally {
      await supprimerContacts(nom);
    }
  });

  test("agence : un échange planifie la prochaine relance", async ({ page }, info) => {
    const societe = titreUnique(info, "Agence");
    try {
      const id = await contactDeTest({ type: "agence", societe, nom: "Testeur", prenom: "Paul", ville: "Antibes" }, true);
      await page.goto(`/contacts/${id}`);
      await expect(page.getByText(/Suivi de l'agence AG-/)).toBeVisible();
      await page.getByRole("radio", { name: "WhatsApp" }).click();
      await page.getByLabel("Résumé").fill("Présentation de nos critères");
      await page.getByLabel("Prochaine relance").fill("2026-12-20");
      // Le formulaire « Noter un échange » (la fiche agence a aussi un champ « Prochaine action »).
      await page.locator("#echange-action").fill("Relancer pour les mandats de janvier");
      await page.getByRole("button", { name: "Noter l'échange" }).click();
      await expect(page.getByText("Échange noté, relance planifiée.")).toBeVisible();

      await expect
        .poll(async () => (await admin().from("agences").select("prochaine_date, statut").eq("contact_id", id).single()).data)
        .toMatchObject({ prochaine_date: "2026-12-20", statut: "Contacté" });
    } finally {
      await supprimerContacts(societe);
    }
  });

  test("RGPD : exporter les données puis anonymiser", async ({ page }, info) => {
    const nom = titreUnique(info, "Rgpd");
    try {
      const id = await contactDeTest({ type: "vendeur", nom, prenom: "Alice", telephone: "06 00 00 00 01", email: "alice@exemple.test" });
      await admin().from("interactions").insert({ contact_id: id, type: "Appel", resume: "Information sensible" });
      await page.goto(`/contacts/${id}`);

      const telechargement = page.waitForEvent("download");
      await page.getByRole("link", { name: "Exporter ses données" }).click();
      const fichier = await telechargement;
      const donnees = JSON.parse(await readFile((await fichier.path())!, "utf8"));
      expect(donnees.contact).toMatchObject({ nom, prenom: "Alice", email: "alice@exemple.test" });
      expect(donnees.echanges).toHaveLength(1);

      await page.getByRole("button", { name: "Anonymiser" }).click();
      await page.getByRole("button", { name: "Anonymiser définitivement" }).click();
      await expect(page).toHaveURL(/\/contacts$/);
      const { data } = await admin().from("contacts").select("nom, prenom, telephone, email").eq("id", id).single();
      expect(data).toEqual({ nom: "Contact anonymisé", prenom: null, telephone: null, email: null });
      await admin().from("contacts").update({ nom }).eq("id", id); // pour le nettoyage
    } finally {
      await supprimerContacts(nom);
    }
  });

  test("liste des agences : chaque ligne ouvre la fiche", async ({ page }) => {
    await page.goto("/contacts?onglet=agences&q=Roquebrune");
    await page.getByRole("link", { name: "Roquebrune Conseil" }).locator("visible=true").click();
    await expect(page.getByRole("heading", { level: 1, name: "Roquebrune Conseil" })).toBeVisible();
    await expect(page.getByRole("link", { name: /^IM-008 · / })).toBeVisible(); // « Dossiers liés »
    await expect(page.getByText("à propos de").first()).toBeVisible(); // échanges de la démo
  });

  test("Paramètres : modifier un modèle de document", async ({ page }) => {
    const { data: avant } = await admin().from("modeles_messages").select("id, texte").eq("code", "entete_documents").single();
    const debut = new Date().toISOString();
    try {
      await page.goto("/parametres");
      await page.getByRole("tab", { name: "Modèles" }).click();
      const champ = page.getByLabel("En-tête des documents");
      await champ.fill("SAS Exemple\n1 rue du Port, Antibes");
      await page.getByRole("button", { name: "Enregistrer le modèle" }).click();
      await expect(page.getByText("Modèle enregistré.")).toBeVisible();
      await expect.poll(async () => (await admin().from("modeles_messages").select("texte").eq("id", avant!.id).single()).data?.texte).toBe(
        "SAS Exemple\n1 rue du Port, Antibes",
      );
    } finally {
      await admin().from("modeles_messages").update({ texte: avant!.texte }).eq("id", avant!.id);
      await admin().from("journal_activite").delete().eq("table_name", "modeles_messages").gte("created_at", debut);
    }
  });
});

test.describe("développement : contacts", () => {
  test.use({ storageState: etat("developpement") });

  test("voit la fiche et note des échanges, sans les actions RGPD", async ({ page }) => {
    await page.goto("/contacts?q=Lucas");
    await page.getByRole("link", { name: "Lucas Garcia" }).click();
    await expect(page.getByRole("heading", { name: "Noter un échange" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Données personnelles (RGPD)" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Anonymiser" })).toHaveCount(0);
  });

  test("l'export RGPD est refusé", async ({ page }) => {
    const { data } = await admin().from("contacts").select("id").eq("nom", "Garcia").limit(1).single();
    const reponse = await page.request.get(`/contacts/${data!.id}/export`);
    expect(reponse.status()).toBe(403);
  });
});
