import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, type Client, connecte, ID } from "./aide";

// Phase 7b : la trésorerie est réservée à la direction ; le développement voit et
// prépare le financement des opérations ; l'exécution ne voit rien de l'argent.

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

type Table = "comptes_bancaires" | "soldes_bancaires" | "mouvements_prevus" | "financements";
const compter = async (client: Client, table: Table) => (await client.from(table).select("*", { count: "exact", head: true })).count;

describe("lecture de l'argent selon le rôle", () => {
  it("direction : tout", async () => {
    expect(await compter(direction, "comptes_bancaires")).toBe(4);
    expect(await compter(direction, "soldes_bancaires")).toBe(6);
    expect(await compter(direction, "mouvements_prevus")).toBe(7);
    expect(await compter(direction, "financements")).toBe(8);
    const { data } = await direction.from("comptes_vue").select("nom, solde").eq("id", "cb000000-0000-4000-8000-000000000001").single();
    expect(data?.solde).toBe(118_300);
  });

  it("développement : les financements des opérations, pas la trésorerie", async () => {
    expect(await compter(developpement, "comptes_bancaires")).toBe(0);
    expect(await compter(developpement, "soldes_bancaires")).toBe(0);
    expect(await compter(developpement, "mouvements_prevus")).toBe(0);
    expect(await compter(developpement, "financements")).toBe(8);
    const vue = await developpement.from("comptes_vue").select("id");
    expect(vue.data ?? []).toHaveLength(0);
  });

  it("exécution : rien", async () => {
    for (const t of ["comptes_bancaires", "soldes_bancaires", "mouvements_prevus", "financements"] as const) {
      expect(await compter(execution, t), t).toBe(0);
    }
  });
});

describe("écriture", () => {
  it("le développement ajoute un financement à une opération, qui prend sa société", async () => {
    const { data: op } = await admin().from("operations").select("societe_id").eq("id", ID.im1).single();
    const { data, error } = await developpement
      .from("financements")
      .insert({ operation_id: ID.im1, type: "Prêt bancaire", libelle: "Test RLS : prêt", montant: 100_000 })
      .select("id, societe_id")
      .single();
    expect(error).toBeNull();
    nettoyage.push(() => admin().from("financements").delete().eq("id", data!.id));
    expect(data?.societe_id).toBe(op?.societe_id);
  });

  it("le développement ne crée ni financement hors opération, ni solde, ni compte", async () => {
    const { data: societe } = await admin().from("societes").select("id").eq("nom", "AM INVEST").single();
    const refus = await developpement.from("financements").insert({ societe_id: societe!.id, type: "Apport", libelle: "Test refus", montant: 1 });
    expect(refus.error).not.toBeNull();
    const solde = await developpement.from("soldes_bancaires").insert({ compte_id: "cb000000-0000-4000-8000-000000000001", montant: 1 });
    expect(solde.error).not.toBeNull();
    const { count } = await developpement.from("comptes_bancaires").update({ nom: "piratage" }, { count: "exact" }).eq("id", "cb000000-0000-4000-8000-000000000001");
    expect(count ?? 0).toBe(0);
  });

  it("la direction saisit un solde : il devient le solde du compte", async () => {
    const { data, error } = await direction
      .from("soldes_bancaires")
      .insert({ compte_id: "cb000000-0000-4000-8000-000000000004", montant: 42_000, date_solde: new Date().toISOString().slice(0, 10) })
      .select("id")
      .single();
    expect(error).toBeNull();
    nettoyage.push(() => admin().from("soldes_bancaires").delete().eq("id", data!.id));
    const { data: compte } = await direction.from("comptes_vue").select("solde").eq("id", "cb000000-0000-4000-8000-000000000004").single();
    expect(compte?.solde).toBe(42_000);
  });

  it("un mouvement lié à un chantier prend la société du chantier", async () => {
    const { data: chantier } = await admin().from("chantiers").select("societe_id").eq("id", ID.ch1).single();
    const { data, error } = await direction
      .from("mouvements_prevus")
      .insert({ chantier_id: ID.ch1, sens: "Sortie", libelle: "Test RLS : location benne", montant: 600, date_prevue: "2027-01-15" } as never)
      .select("id, societe_id")
      .single();
    expect(error).toBeNull();
    nettoyage.push(() => admin().from("mouvements_prevus").delete().eq("id", data!.id));
    expect(data?.societe_id).toBe(chantier?.societe_id);
  });
});
