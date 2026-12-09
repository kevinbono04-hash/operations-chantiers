import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, anonyme, type Client, connecte, ID } from "./aide";

let direction: Client;
let developpement: Client;
let execution: Client;
let sousTraitant: Client;
const nettoyage: (() => PromiseLike<unknown>)[] = [];
const debut = new Date().toISOString();

beforeAll(async () => {
  [direction, developpement, execution, sousTraitant] = await Promise.all([
    connecte("direction"),
    connecte("developpement"),
    connecte("execution"),
    connecte("sous_traitant"),
  ]);
});

afterAll(async () => {
  for (const f of nettoyage.reverse()) await f();
  // Le journal d'activité ne garde pas la trace des essais.
  await admin().from("journal_activite").delete().gte("created_at", debut);
});

type Table = "operations" | "leads_renovation" | "contacts" | "agences" | "factures" | "chantiers" | "depenses" | "comptes_rendus";

async function compter(client: Client, table: Table) {
  const { count, error } = await client.from(table).select("*", { count: "exact", head: true });
  if (error) return { count: null, error };
  return { count, error: null };
}

describe("visiteur non connecté", () => {
  it("ne lit rien du tout", async () => {
    const client = anonyme();
    for (const table of ["operations", "parametres", "profiles", "depenses"] as const) {
      const { data, error } = await client.from(table).select("*").limit(1);
      expect(error !== null || (data ?? []).length === 0, `table ${table}`).toBe(true);
    }
    const vue = await client.from("chantiers_vue").select("*").limit(1);
    expect(vue.error !== null || (vue.data ?? []).length === 0).toBe(true);
  });
});

describe("lecture selon le rôle", () => {
  it("direction : tout", async () => {
    expect((await compter(direction, "operations")).count).toBe(15);
    expect((await compter(direction, "chantiers")).count).toBe(4);
    expect((await compter(direction, "factures")).count).toBe(4);
    const { data } = await direction.from("chantiers_vue").select("ref, budget, devis_ht").eq("id", ID.ch2).single();
    expect(data?.devis_ht).toBe(68_000);
    expect(data?.budget).toBe(48_000);
  });

  it("développement : opérations et leads, chantiers sans aucun montant, pas de factures", async () => {
    expect((await compter(developpement, "operations")).count).toBe(15);
    expect((await compter(developpement, "leads_renovation")).count).toBe(12);
    expect((await compter(developpement, "factures")).count).toBe(0);
    expect((await compter(developpement, "chantiers")).count).toBe(0); // table brute : réservée à la direction
    const { data } = await developpement.from("chantiers_vue").select("ref, budget, devis_ht, depense_ht, reste_a_encaisser");
    expect(data).toHaveLength(4);
    for (const c of data ?? []) {
      expect(c.budget).toBeNull();
      expect(c.devis_ht).toBeNull();
      expect(c.depense_ht).toBeNull();
      expect(c.reste_a_encaisser).toBeNull();
    }
  });

  it("exécution : seulement SES chantiers, jamais de prix de vente ni d'opération", async () => {
    expect((await compter(execution, "operations")).count).toBe(0);
    expect((await compter(execution, "leads_renovation")).count).toBe(0);
    expect((await compter(execution, "factures")).count).toBe(0);
    expect((await compter(execution, "agences")).count).toBe(0);
    const { data } = await execution.from("chantiers_vue").select("id, ref, budget, devis_ht, facture_ttc");
    expect((data ?? []).map((c) => c.ref).sort()).toEqual(["CH-001", "CH-002"]);
    for (const c of data ?? []) {
      expect(c.devis_ht).toBeNull();
      expect(c.facture_ttc).toBeNull();
      expect(c.budget).not.toBeNull(); // le budget des coûts reste visible pour piloter le chantier
    }
    const taches = await execution.from("taches").select("chantier_id");
    expect(new Set((taches.data ?? []).map((t) => t.chantier_id))).toEqual(new Set([ID.ch1, ID.ch2]));
  });

  it("sous-traitant : uniquement ses tâches, sa propre fiche contact et aucun montant", async () => {
    const { data } = await sousTraitant.from("taches").select("titre, assigne_sous_traitant_id");
    expect((data ?? []).length).toBe(2);
    expect(new Set((data ?? []).map((t) => t.assigne_sous_traitant_id))).toEqual(new Set(["5a000000-0000-4000-8000-000000000001"]));
    const contacts = await sousTraitant.from("contacts").select("societe");
    expect((contacts.data ?? []).map((c) => c.societe)).toEqual(["Roux Plomberie"]);
    expect((await compter(sousTraitant, "depenses")).count).toBe(0);
    expect((await compter(sousTraitant, "comptes_rendus")).count).toBe(0);
    const { data: chantiers } = await sousTraitant.from("chantiers_vue").select("budget, devis_ht");
    for (const c of chantiers ?? []) {
      expect(c.budget).toBeNull();
      expect(c.devis_ht).toBeNull();
    }
  });

  it("comptes rendus : chacun les siens, la direction ceux de l'équipe", async () => {
    const tous = (await compter(direction, "comptes_rendus")).count ?? 0;
    const dev = (await compter(developpement, "comptes_rendus")).count ?? 0;
    const exe = (await compter(execution, "comptes_rendus")).count ?? 0;
    expect(dev).toBeGreaterThan(0);
    expect(exe).toBeGreaterThan(0);
    expect(tous).toBe(dev + exe);
  });
});

describe("écritures protégées", () => {
  it("seule la direction modifie les paramètres", async () => {
    const refus = await developpement.from("parametres").update({ valeur: 1 }, { count: "exact" }).eq("cle", "immo_marge_min");
    expect(refus.count ?? 0).toBe(0);
    const ok = await direction.from("parametres").update({ valeur: 16 }, { count: "exact" }).eq("cle", "immo_marge_min");
    expect(ok.count).toBe(1);
    await direction.from("parametres").update({ valeur: 15 }).eq("cle", "immo_marge_min");
  });

  it("personne ne change son propre rôle, sauf la direction", async () => {
    const { error } = await execution.from("profiles").update({ role: "direction" }).eq("id", ID.execution);
    expect(error?.message).toMatch(/direction/i);
    const ok = await execution.from("profiles").update({ telephone: "06 00 00 00 00" }).eq("id", ID.execution);
    expect(ok.error).toBeNull();
    await admin().from("profiles").update({ telephone: "06 33 44 55 66" }).eq("id", ID.execution);
  });

  it("le développement ne prend pas la décision d'achat", async () => {
    const { error } = await developpement.from("operations").update({ statut: "Acheté" }).eq("id", ID.im1);
    expect(error?.message).toMatch(/direction/i);
    const ok = await developpement.from("operations").update({ statut: "Visité" }).eq("id", ID.im1);
    expect(ok.error).toBeNull();
    await admin().from("operations").update({ statut: "Nouveau" }).eq("id", ID.im1);
  });

  it("l'exécution ne modifie que le statut d'une tâche", async () => {
    const { data: tache } = await execution.from("taches").select("id, titre, statut").eq("chantier_id", ID.ch1).eq("statut", "À faire").limit(1).single();
    expect(tache).not.toBeNull();
    const titre = await execution.from("taches").update({ titre: "Autre titre" }).eq("id", tache!.id);
    expect(titre.error?.message).toMatch(/statut/i);
    const statut = await execution.from("taches").update({ statut: "En cours" }).eq("id", tache!.id);
    expect(statut.error).toBeNull();
    await admin().from("taches").update({ statut: tache!.statut }).eq("id", tache!.id);
  });

  it("le sous-traitant change le statut de SES tâches, pas celles des autres", async () => {
    const { data: siennes } = await sousTraitant.from("taches").select("id, statut").limit(1).single();
    const ok = await sousTraitant.from("taches").update({ statut: siennes!.statut }, { count: "exact" }).eq("id", siennes!.id);
    expect(ok.count).toBe(1);
    const { data: autre } = await admin().from("taches").select("id").neq("assigne_sous_traitant_id", "5a000000-0000-4000-8000-000000000001").limit(1).single();
    const refus = await sousTraitant.from("taches").update({ statut: "Terminée" }, { count: "exact" }).eq("id", autre!.id);
    expect(refus.count ?? 0).toBe(0);
  });

  it("personne ne supprime de ligne depuis l'application (suppression logique)", async () => {
    const { error } = await direction.from("operations").delete().eq("id", ID.im1);
    expect(error).not.toBeNull();
  });
});

describe("dépenses : proposition, validation unique (D-014)", () => {
  it("l'exécution propose 2 000 € HT sur son chantier : en attente de validation", async () => {
    const { data, error } = await execution
      .from("depenses")
      .insert({ chantier_id: ID.ch1, libelle: "Test RLS : carrelage", montant_ht: 2_000, tva: 400, proposee_par: ID.execution })
      .select("id, validation_requise, validation_statut, montant_ttc")
      .single();
    expect(error).toBeNull();
    nettoyage.push(() => admin().from("depenses").delete().eq("id", data!.id));
    expect(data?.validation_requise).toBe(true);
    expect(data?.validation_statut).toBe("En attente");
    expect(data?.montant_ttc).toBe(2_400);

    // Elle ne peut pas se valider elle-même…
    const auto = await execution.from("depenses").update({ validation_statut: "Validée" }).eq("id", data!.id);
    expect(auto.error?.message).toMatch(/direction/i);

    // … la direction valide, une seule fois suffit.
    const { data: validee } = await direction
      .from("depenses")
      .update({ validation_statut: "Validée" })
      .eq("id", data!.id)
      .select("validation_statut, validee_par, validee_le")
      .single();
    expect(validee?.validation_statut).toBe("Validée");
    expect(validee?.validee_par).toBe("11111111-1111-4111-8111-111111111111");
    expect(validee?.validee_le).not.toBeNull();
  });

  it("sous le seuil (1 500 € HT), pas de validation", async () => {
    const { data } = await execution
      .from("depenses")
      .insert({ chantier_id: ID.ch2, libelle: "Test RLS : vis", montant_ht: 120, tva: 24, proposee_par: ID.execution })
      .select("id, validation_statut")
      .single();
    nettoyage.push(() => admin().from("depenses").delete().eq("id", data!.id));
    expect(data?.validation_statut).toBe("Non requise");
  });

  it("l'exécution ne propose rien sur un chantier qui n'est pas le sien", async () => {
    const { error } = await execution
      .from("depenses")
      .insert({ chantier_id: ID.ch3, libelle: "Test RLS : hors périmètre", montant_ht: 100, proposee_par: ID.execution });
    expect(error).not.toBeNull();
  });

  it("le développement propose sur SES opérations, pas sur un chantier", async () => {
    const { data, error } = await developpement
      .from("depenses")
      .insert({ operation_id: ID.im1, libelle: "Test RLS : diagnostics", montant_ht: 600, proposee_par: "22222222-2222-4222-8222-222222222222" })
      .select("id")
      .single();
    expect(error).toBeNull();
    nettoyage.push(() => admin().from("depenses").delete().eq("id", data!.id));
    const refus = await developpement
      .from("depenses")
      .insert({ chantier_id: ID.ch1, libelle: "Test RLS : refus", montant_ht: 100, proposee_par: "22222222-2222-4222-8222-222222222222" });
    expect(refus.error).not.toBeNull();
  });

  it("le sous-traitant ne propose pas de dépense", async () => {
    const { error } = await sousTraitant.from("depenses").insert({ chantier_id: ID.ch1, libelle: "Test RLS", montant_ht: 10 });
    expect(error).not.toBeNull();
  });
});

describe("calculs en base = calculs TypeScript (exemple D-011)", () => {
  it("operations_vue donne 429 000 / 75 400 / 17,6 % / 9,6 %", async () => {
    const { data, error } = await direction
      .from("operations")
      .insert({
        titre: "Test RLS : exemple D-011",
        prix_demande: 320_000,
        offre_cible: 300_000,
        frais_notaire: 9_000,
        travaux: 100_000,
        financement: 15_000,
        portage: 5_000,
        revente_fai: 520_000,
        frais_vente: 15_600,
      })
      .select("id, ref")
      .single();
    expect(error).toBeNull();
    nettoyage.push(() => admin().from("operations").delete().eq("id", data!.id));
    expect(data?.ref).toMatch(/^IM-\d{3}$/);

    const { data: v } = await direction.from("operations_vue").select("*").eq("id", data!.id).single();
    expect(v?.cout_total).toBe(429_000);
    expect(v?.benefice).toBe(75_400);
    expect(v?.marge_pct).toBeCloseTo(17.58, 2);
    expect(Math.round(v?.tva_due ?? 0)).toBe(34_067);
    expect(v?.marge_avec_tva_pct).toBeCloseTo(9.63, 2);
  });

  it("revente par lots : la somme des lots remplace la revente globale", async () => {
    const { data } = await direction
      .from("operations_vue")
      .select("revente_fai_retenue, frais_vente_retenus, nb_lots")
      .eq("ref", "IM-015")
      .single();
    expect(data?.nb_lots).toBe(3);
    expect(data?.revente_fai_retenue).toBe(1_070_000);
    expect(data?.frais_vente_retenus).toBe(32_100);
  });
});
