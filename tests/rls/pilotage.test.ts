import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, type Client, connecte, ID } from "./aide";

// Phase 5 : vue `alertes` (critère : chaque règle de la section 5 déclenche une alerte),
// droits sur les alertes, relances automatiques, objectifs face au réalisé.

let direction: Client;
let developpement: Client;
let execution: Client;
let soustraitant: Client;
const base = admin();
const interactions: string[] = [];
const leads: string[] = [];

beforeAll(async () => {
  [direction, developpement, execution, soustraitant] = await Promise.all([
    connecte("direction"),
    connecte("developpement"),
    connecte("execution"),
    connecte("sous_traitant"),
  ]);
});

afterAll(async () => {
  for (const lead of leads) {
    const { data } = await base.from("devis").select("id").eq("lead_id", lead);
    const ids = (data ?? []).map((d) => d.id);
    if (ids.length) await base.from("relances").delete().in("objet_id", ids);
    await base.from("devis").delete().eq("lead_id", lead);
  }
  if (leads.length) await base.from("leads_renovation").delete().in("id", leads);
  if (interactions.length) {
    await base.from("relances").delete().eq("objet_type", "agence").gte("created_at", new Date(Date.now() - 600_000).toISOString());
    await base.from("interactions").delete().in("id", interactions);
  }
});

async function regles(client: Client) {
  const { data, error } = await client.from("alertes").select("regle, cle, titre, href, gravite");
  expect(error).toBeNull();
  return data ?? [];
}

/** Applique une règle (paramètre) le temps d'un contrôle, puis remet la valeur d'origine. */
async function avecParametre<T>(cle: string, valeur: number | null, controle: () => Promise<T>): Promise<T> {
  const { data } = await base.from("parametres").select("valeur").eq("cle", cle).single();
  await base.from("parametres").update({ valeur }).eq("cle", cle);
  try {
    return await controle();
  } finally {
    await base.from("parametres").update({ valeur: data?.valeur ?? null }).eq("cle", cle);
  }
}

describe("Critère de la phase 5 : chaque règle de la section 5 déclenche une alerte", () => {
  // Valeur qui met au moins une donnée de démonstration hors règle.
  const cas: [string, number][] = [
    ["immo_marge_min", 99],
    ["immo_benefice_min", 10_000_000],
    ["immo_duree_max_mois", 1],
    ["immo_apport_max", 1],
    ["immo_frais_notaire_pct", 50],
    ["immo_frais_vente_pct", 50],
    ["tva_taux", 99],
    ["reno_marge_min", 99],
    ["reno_delai_devis_h", 1],
    ["chantiers_simultanes_max", 0],
    ["seuil_validation_depense_ht", 1500],
    ["assurance_alerte_jours", 3650],
  ];

  it.each(cas)("%s", async (cle, valeur) => {
    const alertes = await avecParametre(cle, valeur, () => regles(direction));
    expect(alertes.map((a) => a.regle)).toContain(cle);
  });

  it("immo_taux_credit_annuel", async () => {
    const { data: op } = await base.from("operations").select("financement_calcule, montant_emprunte, taux_credit_annuel, duree_mois").eq("id", ID.im1).single();
    await base.from("operations").update({ financement_calcule: true, montant_emprunte: 100_000, taux_credit_annuel: 1, duree_mois: 8 }).eq("id", ID.im1);
    try {
      const alertes = await avecParametre("immo_taux_credit_annuel", 4, () => regles(direction));
      expect(alertes.map((a) => a.regle)).toContain("immo_taux_credit_annuel");
    } finally {
      await base.from("operations").update(op ?? {}).eq("id", ID.im1);
    }
  });

  it("acompte_min : démarrage bloqué tant que l'acompte n'est pas encaissé", async () => {
    const { data: ch } = await base.from("chantiers").select("id, devis_ht").eq("ref", "CH-004").single();
    await base.from("chantiers").update({ devis_ht: 20_000 }).eq("id", ch!.id);
    try {
      const alertes = await regles(direction);
      expect(alertes.find((a) => a.cle === "acompte-CH-004")?.gravite).toBe("haute");
      // La direction force le démarrage : l'alerte disparaît.
      await base.from("chantiers").update({ demarrage_force: true }).eq("id", ch!.id);
      expect((await regles(direction)).map((a) => a.cle)).not.toContain("acompte-CH-004");
    } finally {
      await base.from("chantiers").update({ devis_ht: ch!.devis_ht, demarrage_force: false }).eq("id", ch!.id);
    }
  });

  it("une règle sans valeur (« à définir ») est signalée à la direction", async () => {
    const alertes = await avecParametre("immo_apport_max", null, () => regles(direction));
    expect(alertes.map((a) => a.cle)).toContain("parametre-immo_apport_max");
  });

  it("stockage presque plein", async () => {
    const alertes = await avecParametre("stockage_alerte_pct", 0, () => regles(direction));
    expect(alertes.map((a) => a.regle)).toContain("stockage_alerte_pct");
  });

  it("échéances, tâches bloquées, problèmes bloquants et relances en retard remontent aussi", async () => {
    const r = new Set((await regles(direction)).map((a) => a.regle));
    for (const regle of ["immo_alerte_echeance_jours", "tache_bloquee", "probleme_bloquant", "relance"]) expect(r).toContain(regle);
  });
});

describe("Droits sur les alertes", () => {
  it("l'exécution ne voit que les alertes de ses chantiers, sans immobilier ni devis", async () => {
    const alertes = await regles(execution);
    expect(alertes.length).toBeGreaterThan(0);
    expect(alertes.every((a) => (a.href ?? "").startsWith("/chantiers") || (a.href ?? "") === "/finances" || (a.href ?? "") === "/sous-traitants")).toBe(true);
    const { data: siens } = await execution.from("chantiers_vue").select("ref");
    const refs = new Set((siens ?? []).map((c) => c.ref));
    const chantiersVus = alertes.filter((a) => (a.href ?? "").startsWith("/chantiers/")).map((a) => (a.href ?? "").split("/")[2].split("?")[0]);
    expect(chantiersVus.every((ref) => refs.has(ref))).toBe(true);
  });

  it("le sous-traitant ne voit aucune alerte ; le développement ne voit pas les alertes système", async () => {
    expect(await regles(soustraitant)).toHaveLength(0);
    const alertes = await avecParametre("immo_apport_max", null, () => regles(developpement));
    expect(alertes.some((a) => a.regle === "parametre_a_definir" || a.regle === "stockage_alerte_pct")).toBe(false);
  });

  it("chacun marque ses notifications comme vues, sans toucher à celles des autres", async () => {
    const { data: moi } = await developpement.auth.getUser();
    const { error } = await developpement.from("alertes_vues").upsert({ cle: "test-vue" });
    expect(error).toBeNull();
    const { data: vuesDirection } = await direction.from("alertes_vues").select("cle").eq("profil_id", moi.user!.id);
    expect(vuesDirection).toHaveLength(0);
    const { error: usurpation } = await direction.from("alertes_vues").insert({ cle: "test-vue", profil_id: moi.user!.id });
    expect(usurpation).not.toBeNull();
    await developpement.from("alertes_vues").delete().eq("cle", "test-vue");
  });
});

describe("Relances automatiques", () => {
  it("un devis envoyé crée les relances J+1, J+4, J+10 ; elles s'annulent au refus", async () => {
    const { data: lead, error: e1 } = await developpement
      .from("leads_renovation")
      .insert({ besoin: `Test phase 5 ${Date.now()}`, segment: "Particulier", ville: "Nice", etape: "Qualifié", probabilite: 40 })
      .select("id")
      .single();
    expect(e1).toBeNull();
    leads.push(lead!.id);
    const { data: dv } = await developpement.from("devis").insert({ lead_id: lead!.id, tva_taux: 20 }).select("id, ref").single();
    await developpement
      .from("lignes_devis")
      .insert({ devis_id: dv!.id, ordre: 1, lot: "Peinture", designation: "Murs", quantite: 1, unite: "u", prix_unitaire_ht: 1000, cout_unitaire: 600 });
    expect((await developpement.from("devis").update({ statut: "Envoyé" }).eq("id", dv!.id)).error).toBeNull();
    const { data: creees } = await developpement.from("relances").select("modele, texte").eq("objet_id", dv!.id).order("date_prevue");
    expect(creees?.map((r) => r.modele)).toEqual(["Relance devis J+1", "Relance devis J+4", "Relance devis J+10"]);
    expect(creees?.[0].texte).toContain(dv!.ref);
    expect((await developpement.from("devis").update({ statut: "Refusé" }).eq("id", dv!.id)).error).toBeNull();
    const { data: apres } = await developpement.from("relances").select("statut").eq("objet_id", dv!.id);
    expect(new Set(apres?.map((r) => r.statut))).toEqual(new Set(["Annulée"]));
  });

  it("un échange avec une agence programme sa relance à J+3", async () => {
    const { data: ag } = await base.from("agences").select("id, contact_id").eq("ref", "AG-001").single();
    const { data, error } = await developpement
      .from("interactions")
      .insert({ contact_id: ag!.contact_id, objet_type: "agence", objet_id: ag!.id, type: "Appel", date_interaction: new Date().toISOString() })
      .select("id")
      .single();
    expect(error).toBeNull();
    interactions.push(data!.id);
    const { data: relances } = await developpement.from("relances").select("modele, date_prevue").eq("objet_id", ag!.id).eq("statut", "À faire");
    expect(relances).toHaveLength(1);
    expect(relances?.[0].modele).toBe("Relance agence J+3");
  });
});

describe("Objectifs et activité", () => {
  it("le réalisé est calculé à partir des données", async () => {
    const { data } = await direction.from("objectifs_vue").select("indicateur, cible, realise");
    expect(data?.length).toBeGreaterThan(0);
    expect(data?.every((o) => typeof o.realise === "number")).toBe(true);
    const { data: activite, error } = await developpement.rpc("mon_activite");
    expect(error).toBeNull();
    expect(activite?.map((a) => a.indicateur)).toContain("appels");
  });

  it("seule la direction crée des objectifs", async () => {
    const { error } = await developpement
      .from("objectifs")
      .insert({ indicateur: "appels", cible: 10, date_debut: "2026-12-01", date_fin: "2026-12-31" });
    expect(error).not.toBeNull();
  });
});
