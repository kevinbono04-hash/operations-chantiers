import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { calculerHypotheses } from "@/lib/calculs/operation";
import { admin, type Client, connecte } from "./aide";

// Phase 2 : la base et le calculateur en direct donnent les mêmes chiffres, les
// vérifications naissent avec l'opération, et les nouvelles règles de droits tiennent.

let direction: Client;
let developpement: Client;
let execution: Client;
const crees: string[] = [];
const contactsCrees: string[] = [];
const debut = new Date().toISOString();

beforeAll(async () => {
  [direction, developpement, execution] = await Promise.all([
    connecte("direction"),
    connecte("developpement"),
    connecte("execution"),
  ]);
});

afterAll(async () => {
  const base = admin();
  if (crees.length) await base.from("operations").delete().in("id", crees);
  if (contactsCrees.length) {
    await base.from("interactions").delete().in("contact_id", contactsCrees);
    await base.from("agences").delete().in("contact_id", contactsCrees);
    await base.from("contacts").delete().in("id", contactsCrees);
  }
  await base.from("relances").delete().gte("created_at", debut);
  await base.from("journal_activite").delete().gte("created_at", debut);
});

async function creerOperation(client: Client, champs: Record<string, unknown>) {
  const { data, error } = await client
    .from("operations")
    .insert({ ville: "Antibes", type: "Appartement", source: "Agence", ...champs })
    .select("id, ref, frais_notaire_pct, frais_vente_pct")
    .single();
  expect(error).toBeNull();
  if (data) crees.push(data.id);
  return data!;
}

describe("création d'une opération", () => {
  it("le développement crée une opération : 39 vérifications et hypothèses de Paramètres", async () => {
    const op = await creerOperation(developpement, { prix_demande: 320_000, surface_m2: 80 });
    expect(op.ref).toMatch(/^IM-\d{3}$/);
    expect(op.frais_notaire_pct).toBe(3);
    expect(op.frais_vente_pct).toBe(3);
    const { count } = await developpement
      .from("verifications")
      .select("*", { count: "exact", head: true })
      .eq("operation_id", op.id);
    expect(count).toBe(39);
  });

  it("l'exécution ne crée pas d'opération", async () => {
    const { error } = await execution.from("operations").insert({ ville: "Antibes", type: "Maison" });
    expect(error).not.toBeNull();
  });
});

describe("la base calcule comme le calculateur en direct", () => {
  it("exemple D-011 avec pourcentages et financement calculé", async () => {
    const champs = {
      prix_demande: 320_000,
      offre_cible: 300_000,
      surface_m2: 80,
      travaux: 100_000,
      portage: 5_000,
      revente_fai: 520_000,
      duree_mois: 10,
      financement_calcule: true,
      montant_emprunte: 400_000,
      taux_credit_annuel: 4.5,
      frais_financement: 2_000,
      regime_tva: "marge",
    };
    const op = await creerOperation(direction, champs);
    const { data: vue } = await direction.from("operations_vue").select("*").eq("id", op.id).single();
    const ts = calculerHypotheses(
      {
        prixDemande: 320_000,
        offreCible: 300_000,
        surfaceM2: 80,
        fraisNotairePct: 3,
        fraisVentePct: 3,
        travaux: 100_000,
        portage: 5_000,
        reventeFai: 520_000,
        dureeMois: 10,
        financementCalcule: true,
        montantEmprunte: 400_000,
        tauxCreditAnnuel: 4.5,
        fraisFinancement: 2_000,
        regimeTva: "marge",
      },
      20,
    );
    expect(vue!.frais_notaire_retenus).toBe(9_000);
    expect(vue!.financement_retenu).toBe(17_000);
    expect(vue!.frais_vente_retenus).toBe(15_600);
    expect(vue!.cout_total).toBe(ts.coutTotal);
    expect(vue!.benefice).toBe(ts.benefice);
    expect(Number(vue!.marge_pct)).toBeCloseTo(ts.margePct ?? 0, 6);
    expect(Number(vue!.benefice_avec_tva)).toBeCloseTo(ts.beneficeAvecTva ?? 0, 6);
  });

  it("changer le paramètre ne modifie pas une opération existante (D-012)", async () => {
    const op = await creerOperation(direction, { prix_demande: 200_000 });
    await direction.from("parametres").update({ valeur: 4 }).eq("cle", "immo_frais_notaire_pct");
    try {
      const { data } = await direction.from("operations_vue").select("frais_notaire_retenus").eq("id", op.id).single();
      expect(data!.frais_notaire_retenus).toBe(6_000);
    } finally {
      await direction.from("parametres").update({ valeur: 3 }).eq("cle", "immo_frais_notaire_pct");
    }
  });
});

describe("droits de la phase 2", () => {
  it("le développement ne passe pas une opération à « Offre faite » (D-017)", async () => {
    const op = await creerOperation(developpement, { prix_demande: 100_000 });
    const { error } = await developpement.from("operations").update({ statut: "Offre faite" }).eq("id", op.id);
    expect(error?.message).toContain("Seule la direction");
    const ok = await developpement.from("operations").update({ statut: "Visité" }).eq("id", op.id);
    expect(ok.error).toBeNull();
  });

  it("seule la direction modifie le modèle des 39 vérifications", async () => {
    const { data: point } = await direction.from("modele_verifications").select("id, point").limit(1).single();
    const refus = await developpement
      .from("modele_verifications")
      .update({ point: "Essai" }, { count: "exact" })
      .eq("id", point!.id);
    expect(refus.count ?? 0).toBe(0);
    const lecture = await execution.from("modele_verifications").select("id");
    expect(lecture.data ?? []).toHaveLength(0);
  });

  it("un échange avec une agence met sa fiche à jour", async () => {
    const { data: contact } = await developpement
      .from("contacts")
      .insert({ type: "agence", nom: "Essai", societe: "Agence d'essai" })
      .select("id")
      .single();
    contactsCrees.push(contact!.id);
    await developpement.from("agences").insert({ contact_id: contact!.id, ville: "Antibes" });
    await developpement.from("interactions").insert({ contact_id: contact!.id, type: "Appel", resume: "Présentation" });
    const { data: agence } = await developpement
      .from("agences")
      .select("statut, dernier_contact, date_premier_appel")
      .eq("contact_id", contact!.id)
      .single();
    expect(agence!.statut).toBe("Contacté");
    expect(agence!.dernier_contact).not.toBeNull();
    expect(agence!.date_premier_appel).toBe(agence!.dernier_contact);
  });

  it("anonymisation RGPD : réservée à la direction, efface les données personnelles", async () => {
    const { data: contact } = await direction
      .from("contacts")
      .insert({ type: "vendeur", nom: "Durand", prenom: "Marie", telephone: "06 00 00 00 00", email: "marie@exemple.test" })
      .select("id")
      .single();
    contactsCrees.push(contact!.id);
    await direction.from("interactions").insert({ contact_id: contact!.id, type: "Appel", resume: "Parle de son divorce" });

    const refus = await developpement.rpc("anonymiser_contact", { p_contact: contact!.id });
    expect(refus.error?.message).toContain("Seule la direction");

    const { error } = await direction.rpc("anonymiser_contact", { p_contact: contact!.id });
    expect(error).toBeNull();
    const { data } = await admin().from("contacts").select("nom, prenom, telephone, email, archived_at").eq("id", contact!.id).single();
    expect(data).toMatchObject({ nom: "Contact anonymisé", prenom: null, telephone: null, email: null });
    expect(data!.archived_at).not.toBeNull();
    const { data: echanges } = await admin().from("interactions").select("resume").eq("contact_id", contact!.id);
    expect(echanges!.every((e) => e.resume === null)).toBe(true);
    // Le journal d'activité ne garde plus le nom du contact.
    const { data: journal } = await admin().from("journal_activite").select("ref").eq("record_id", contact!.id);
    expect(journal!.length).toBeGreaterThan(0);
    expect(journal!.map((j) => j.ref)).not.toContain("Durand");
  });
});
