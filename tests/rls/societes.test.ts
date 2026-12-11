import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, anonyme, type Client, connecte, ID } from "./aide";

// Phase 7a (D-070) : les sociétés du groupe et leur rattachement automatique.

let direction: Client;
let developpement: Client;
let execution: Client;
const nettoyage: (() => PromiseLike<unknown>)[] = [];
const debut = new Date().toISOString();

beforeAll(async () => {
  [direction, developpement, execution] = await Promise.all([connecte("direction"), connecte("developpement"), connecte("execution")]);
});

afterAll(async () => {
  for (const f of nettoyage.reverse()) await f();
  await admin().from("journal_activite").delete().gte("created_at", debut);
});

async function societe(nom: string) {
  const { data } = await admin().from("societes").select("id, activite").eq("nom", nom).single();
  return data!;
}

describe("sociétés du groupe", () => {
  it("les 4 sociétés sont lisibles par l'équipe, pas par un visiteur", async () => {
    const { data } = await direction.from("societes").select("nom").order("ordre");
    expect(data?.map((s) => s.nom)).toEqual(["AM INVEST", "Cargnoni Immobilier", "Société de rénovation", "Club des marchands de biens"]);
    const { count } = await execution.from("societes").select("*", { count: "exact", head: true });
    expect(count).toBe(4);
    const visiteur = await anonyme().from("societes").select("id");
    expect(visiteur.error !== null || (visiteur.data ?? []).length === 0).toBe(true);
  });

  it("seule la direction crée ou modifie une société", async () => {
    const { error: refus } = await developpement.from("societes").insert({ nom: "Test refus", activite: "Autre" });
    expect(refus).not.toBeNull();

    const am = await societe("AM INVEST");
    const { count } = await developpement.from("societes").update({ notes: "piratage" }, { count: "exact" }).eq("id", am.id);
    expect(count).toBe(0);

    const { data, error } = await direction.from("societes").insert({ nom: `SPV test ${Date.now()}`, activite: "Holding" }).select("id").single();
    expect(error).toBeNull();
    nettoyage.push(() => admin().from("societes").delete().eq("id", data!.id));
  });

  it("une opération créée sans société va à la première société de marchand de biens", async () => {
    const am = await societe("AM INVEST");
    const { data, error } = await developpement
      .from("operations")
      .insert({ titre: "Test société par défaut", ville: "Antibes", type: "Appartement" })
      .select("id, societe_id")
      .single();
    expect(error).toBeNull();
    nettoyage.push(() => admin().from("operations").delete().eq("id", data!.id));
    expect(data?.societe_id).toBe(am.id);
  });

  it("une dépense de chantier prend la société du chantier", async () => {
    const { data: chantier } = await admin().from("chantiers").select("societe_id").eq("id", ID.ch1).single();
    expect(chantier?.societe_id).not.toBeNull();
    const { data, error } = await direction
      .from("depenses")
      .insert({ chantier_id: ID.ch1, libelle: "Test RLS : société", montant_ht: 50, proposee_par: "11111111-1111-4111-8111-111111111111" })
      .select("id, societe_id")
      .single();
    expect(error).toBeNull();
    nettoyage.push(() => admin().from("depenses").delete().eq("id", data!.id));
    expect(data?.societe_id).toBe(chantier?.societe_id);
  });

  it("les données de démo sont réparties entre les deux sociétés de marchand de biens", async () => {
    const cargnoni = await societe("Cargnoni Immobilier");
    const { count } = await direction.from("operations").select("*", { count: "exact", head: true }).eq("societe_id", cargnoni.id);
    expect(count).toBe(5);
  });

  it("le développement peut ajouter une ville (ville libre, D-071)", async () => {
    const { data, error } = await developpement.from("villes").insert({ nom: `Ville test ${Date.now()}`, secteur: "Autre", ordre: 999 }).select("id").single();
    expect(error).toBeNull();
    nettoyage.push(() => admin().from("villes").delete().eq("id", data!.id));
    const { error: refus } = await execution.from("villes").insert({ nom: "Refus", secteur: "Autre", ordre: 999 });
    expect(refus).not.toBeNull();
  });
});
