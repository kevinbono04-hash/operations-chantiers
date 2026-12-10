import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, type Client, connecte, ID } from "./aide";

// Phase 4 : devis et avenants, lead signé → chantier, visite technique,
// dépenses avec validation, factures et encaissements, justificatifs.

let direction: Client;
let developpement: Client;
let execution: Client;
let soustraitant: Client;
const leads: string[] = [];
const chantiers: string[] = [];
const depenses: string[] = [];
const factures: string[] = [];
const fichiers: string[] = [];
const medias: string[] = [];
const JPEG = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });

beforeAll(async () => {
  [direction, developpement, execution, soustraitant] = await Promise.all([
    connecte("direction"),
    connecte("developpement"),
    connecte("execution"),
    connecte("sous_traitant"),
  ]);
});

afterAll(async () => {
  const base = admin();
  if (medias.length) await base.from("medias").delete().in("id", medias);
  if (fichiers.length) await base.storage.from("photos").remove(fichiers);
  if (factures.length) await base.from("factures").delete().in("id", factures);
  if (depenses.length) await base.from("depenses").delete().in("id", depenses);
  for (const lead of leads) {
    const { data } = await base.from("chantiers").select("id").eq("lead_id", lead);
    chantiers.push(...(data ?? []).map((c) => c.id));
    await base.from("devis").delete().eq("lead_id", lead);
    await base.from("visites_techniques").delete().eq("lead_id", lead);
  }
  if (chantiers.length) {
    await base.from("devis").delete().in("chantier_id", chantiers);
    await base.from("chantiers").delete().in("id", chantiers);
  }
  if (leads.length) await base.from("leads_renovation").delete().in("id", leads);
});

async function leadDeTest(champs: Record<string, unknown> = {}) {
  const { data, error } = await developpement
    .from("leads_renovation")
    .insert({ besoin: `Test phase 4 ${Date.now()}`, segment: "Particulier", ville: "Nice", etape: "Qualifié", probabilite: 40, ...champs })
    .select("id, ref")
    .single();
  expect(error).toBeNull();
  leads.push(data!.id);
  return data!;
}

async function devisAvecLignes(client: Client, champs: Record<string, unknown>, lignes: { lot: string; designation: string; quantite: number; prix: number; cout: number }[]) {
  const { data: d, error } = await client.from("devis").insert({ tva_taux: 10, acompte_pct: 30, ...champs }).select("id").single();
  expect(error).toBeNull();
  const { error: e2 } = await client.from("lignes_devis").insert(
    lignes.map((l, i) => ({ devis_id: d!.id, ordre: i + 1, lot: l.lot, designation: l.designation, quantite: l.quantite, unite: "u", prix_unitaire_ht: l.prix, cout_unitaire: l.cout })),
  );
  expect(e2).toBeNull();
  return d!.id;
}

describe("Devis", () => {
  it("se calcule, se verrouille à l'envoi et se décline en versions", async () => {
    const lead = await leadDeTest();
    const id = await devisAvecLignes(developpement, { lead_id: lead.id }, [
      { lot: "Plomberie", designation: "Douche", quantite: 1, prix: 3000, cout: 2000 },
      { lot: "Peinture", designation: "Murs", quantite: 40, prix: 25, cout: 15 },
    ]);
    const { data: v } = await developpement.from("devis_vue").select("total_ht, cout_total, marge_pct, total_ttc, acompte_ttc").eq("id", id).single();
    expect(v).toMatchObject({ total_ht: 4000, cout_total: 2600, marge_pct: 35, total_ttc: 4400, acompte_ttc: 1320 });

    expect((await developpement.from("devis").update({ statut: "Envoyé" }).eq("id", id)).error).toBeNull();
    const modif = await developpement.from("lignes_devis").update({ quantite: 2 }).eq("devis_id", id);
    expect(modif.error?.message).toContain("nouvelle version");
    expect((await developpement.from("devis").update({ statut: "Brouillon" }).eq("id", id)).error).not.toBeNull();

    const { data: v2, error } = await developpement.rpc("nouvelle_version_devis", { p_devis: id });
    expect(error).toBeNull();
    const { data: copie } = await developpement.from("devis_vue").select("version, statut, total_ht").eq("id", v2!).single();
    expect(copie).toMatchObject({ version: 2, statut: "Brouillon", total_ht: 4000 });
  });

  it("un devis vide ne s'envoie pas ; l'exécution ne voit aucun devis", async () => {
    const lead = await leadDeTest();
    const { data: d } = await developpement.from("devis").insert({ lead_id: lead.id }).select("id").single();
    const r = await developpement.from("devis").update({ statut: "Envoyé" }).eq("id", d!.id);
    expect(r.error?.message).toContain("au moins une ligne");
    const { data } = await execution.from("devis").select("id");
    expect(data).toEqual([]);
  });

  it("accepté : le lead est signé et son chantier créé avec les lots et le budget du devis", async () => {
    const lead = await leadDeTest({ adresse: "3 rue du Test" });
    const v1 = await devisAvecLignes(developpement, { lead_id: lead.id }, [{ lot: "Cuisine", designation: "Meubles", quantite: 1, prix: 9000, cout: 6000 }]);
    const v2 = await devisAvecLignes(developpement, { lead_id: lead.id, version: 2 }, [
      { lot: "Cuisine", designation: "Meubles", quantite: 1, prix: 8000, cout: 6000 },
      { lot: "Électricité", designation: "Prises", quantite: 10, prix: 120, cout: 70 },
    ]);
    await developpement.from("devis").update({ statut: "Envoyé" }).in("id", [v1, v2]);
    expect((await developpement.from("devis").update({ statut: "Accepté" }).eq("id", v2)).error).toBeNull();

    const { data: l } = await developpement.from("leads_renovation").select("etape, probabilite").eq("id", lead.id).single();
    expect(l).toEqual({ etape: "Signé", probabilite: 100 });
    const { data: autre } = await developpement.from("devis").select("statut").eq("id", v1).single();
    expect(autre?.statut).toBe("Refusé");

    const { data: ch } = await direction.from("chantiers").select("id, budget, devis_ht, adresse, lots(nom, budget, ordre)").eq("lead_id", lead.id).single();
    expect(ch).toMatchObject({ budget: 6700, devis_ht: 9200, adresse: "3 rue du Test" });
    expect(ch!.lots.sort((a, b) => a.ordre - b.ordre).map((x) => [x.nom, x.budget])).toEqual([
      ["Cuisine", 6000],
      ["Électricité", 700],
    ]);

    // Un avenant accepté s'ajoute au budget et au devis du chantier.
    const av = await devisAvecLignes(direction, { chantier_id: ch!.id, type: "Avenant" }, [{ lot: "Cuisine", designation: "Crédence", quantite: 1, prix: 1500, cout: 900 }]);
    await direction.from("devis").update({ statut: "Envoyé" }).eq("id", av);
    await direction.from("devis").update({ statut: "Accepté" }).eq("id", av);
    const { data: apres } = await direction.from("chantiers").select("budget, devis_ht").eq("id", ch!.id).single();
    expect(apres).toEqual({ budget: 7600, devis_ht: 10700 });
  });
});

describe("Visite technique", () => {
  it("reçoit les 23 points ; conclue, elle lance le compte à rebours du devis", async () => {
    const lead = await leadDeTest({ etape: "Visite planifiée" });
    const { data: v, error } = await developpement.from("visites_techniques").insert({ lead_id: lead.id, date_visite: new Date().toISOString() }).select("id").single();
    expect(error).toBeNull();
    const { data: points } = await developpement.from("lignes_visite").select("rubrique, point").eq("visite_id", v!.id).order("ordre");
    expect(points).toHaveLength(23);
    expect(points![0]!.rubrique).toBe("Client");

    await developpement.from("visites_techniques").update({ conclusion: "Devis" }).eq("id", v!.id);
    const { data: l } = await developpement.from("leads_vue").select("etape, devis_attendu_avant").eq("id", lead.id).single();
    expect(l?.etape).toBe("Visite faite");
    expect(l?.devis_attendu_avant).toBeTruthy();

    // Photo d'un point de visite : rangée dans le dossier de la visite.
    const { data: p } = await developpement.from("lignes_visite").select("id").eq("visite_id", v!.id).eq("ordre", 8).single();
    const chemin = `visites/${v!.id}/point-${Date.now()}.jpg`;
    expect((await developpement.storage.from("photos").upload(chemin, JPEG, { contentType: "image/jpeg" })).error).toBeNull();
    fichiers.push(chemin);
    expect((await execution.storage.from("photos").upload(`visites/${v!.id}/x-${Date.now()}.jpg`, JPEG)).error).not.toBeNull();
    const { data: m, error: em } = await developpement.from("medias").insert({ bucket_path: chemin, objet_type: "point_visite", objet_id: p!.id }).select("id").single();
    expect(em).toBeNull();
    medias.push(m!.id);
  });
});

describe("Dépenses", () => {
  it("2 000 € HT proposés par l'exécution attendent la direction, qui seule valide", async () => {
    const { data: d, error } = await execution
      .from("depenses")
      .insert({ chantier_id: ID.ch1, libelle: "Test carrelage", montant_ht: 2000, tva: 400, proposee_par: ID.execution })
      .select("id, validation_statut")
      .single();
    expect(error).toBeNull();
    depenses.push(d!.id);
    expect(d!.validation_statut).toBe("En attente");

    expect((await execution.from("depenses").update({ validation_statut: "Validée" }).eq("id", d!.id)).error?.message).toContain("Seule la direction");
    const { data: vue } = await direction.from("depenses").select("validation_statut").eq("id", d!.id).single();
    expect(vue?.validation_statut).toBe("En attente");
    const { data: ok } = await direction.from("depenses").update({ validation_statut: "Validée" }).eq("id", d!.id).select("validation_statut, validee_par").single();
    expect(ok?.validation_statut).toBe("Validée");
    expect(ok?.validee_par).toBeTruthy();
  });

  it("le ticket photographié devient le justificatif ; le sous-traitant ne propose rien", async () => {
    const { data: d } = await execution
      .from("depenses")
      .insert({ chantier_id: ID.ch1, libelle: "Test vis", montant_ht: 40, tva: 8, proposee_par: ID.execution })
      .select("id, validation_statut")
      .single();
    depenses.push(d!.id);
    expect(d!.validation_statut).toBe("Non requise");
    const chemin = `chantiers/${ID.ch1}/ticket-${Date.now()}.jpg`;
    await execution.storage.from("photos").upload(chemin, JPEG, { contentType: "image/jpeg" });
    fichiers.push(chemin);
    const { data: m, error } = await execution.from("medias").insert({ bucket_path: chemin, objet_type: "depense", objet_id: d!.id }).select("id").single();
    expect(error).toBeNull();
    medias.push(m!.id);
    const { data: lu } = await execution.from("depenses").select("justificatif_media_id").eq("id", d!.id).single();
    expect(lu?.justificatif_media_id).toBe(m!.id);

    const st = await soustraitant.from("depenses").insert({ chantier_id: ID.ch1, libelle: "x", montant_ht: 10, tva: 2 }).select("id");
    expect(st.error).not.toBeNull();
  });
});

describe("Factures et encaissements", () => {
  it("les encaissements tiennent le statut ; on n'encaisse pas plus que la facture", async () => {
    const { data: f, error } = await direction
      .from("factures")
      .insert({ chantier_id: ID.ch1, type: "Situation", montant_ht: 1000, montant_ttc: 1100, emise_le: "2026-12-01", statut: "Émise" })
      .select("id, client_id")
      .single();
    expect(error).toBeNull();
    factures.push(f!.id);

    await direction.from("encaissements").insert({ facture_id: f!.id, date_encaissement: "2026-12-05", montant: 500, moyen: "Virement" });
    expect((await direction.from("factures").select("statut").eq("id", f!.id).single()).data?.statut).toBe("Partiellement payée");
    const trop = await direction.from("encaissements").insert({ facture_id: f!.id, date_encaissement: "2026-12-06", montant: 700, moyen: "Chèque" });
    expect(trop.error?.message).toContain("dépasse");
    await direction.from("encaissements").insert({ facture_id: f!.id, date_encaissement: "2026-12-06", montant: 600, moyen: "Chèque" });
    expect((await direction.from("factures").select("statut").eq("id", f!.id).single()).data?.statut).toBe("Payée");

    // Ni l'exécution ni le développement ne voient les factures (prix de vente).
    expect((await execution.from("factures").select("id")).data).toEqual([]);
    expect((await developpement.from("factures").select("id")).data).toEqual([]);
  });
});

describe("Réserves sur plan", () => {
  it("un repère est complet ou absent", async () => {
    const { data: plan } = await direction.from("medias").select("id").eq("chantier_id", ID.ch1).limit(1).single();
    const incomplet = await direction.from("problemes").insert({ chantier_id: ID.ch1, titre: "Test réserve", est_reserve: true, plan_media_id: plan!.id, plan_x: 0.5 });
    expect(incomplet.error).not.toBeNull();
    const { data, error } = await direction
      .from("problemes")
      .insert({ chantier_id: ID.ch1, titre: "Test réserve", est_reserve: true, plan_media_id: plan!.id, plan_x: 0.5, plan_y: 0.25 })
      .select("id")
      .single();
    expect(error).toBeNull();
    await admin().from("problemes").delete().eq("id", data!.id);
  });
});
