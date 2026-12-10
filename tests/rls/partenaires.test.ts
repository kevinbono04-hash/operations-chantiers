import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, type Client, connecte } from "./aide";

// Phase 7c : les engagements des investisseurs se lisent et s'écrivent par la direction
// et le développement ; la conformité des sous-traitants se modifie par la direction.

let direction: Client;
let developpement: Client;
let execution: Client;
const nettoyage: (() => PromiseLike<unknown>)[] = [];
const debut = new Date().toISOString();
const IM_001 = "0b000000-0000-4000-8000-000000000001";
const RAVEL = "c0000000-0000-4000-8000-0000000000a1";
const ST_001 = "5a000000-0000-4000-8000-000000000001";

beforeAll(async () => {
  [direction, developpement, execution] = await Promise.all([connecte("direction"), connecte("developpement"), connecte("execution")]);
});

afterAll(async () => {
  for (const f of nettoyage.reverse()) await f();
  await admin().from("journal_activite").delete().gte("created_at", debut);
});

const compter = async (client: Client) =>
  (await client.from("engagements_investisseurs").select("*", { count: "exact", head: true })).count;

describe("engagements des investisseurs", () => {
  it("direction et développement les voient, pas l'exécution", async () => {
    expect(await compter(direction)).toBe(6);
    expect(await compter(developpement)).toBe(6);
    expect(await compter(execution)).toBe(0);
  });

  it("le développement en ajoute un ; la société suit l'opération", async () => {
    const { data, error } = await developpement
      .from("engagements_investisseurs")
      .insert({ contact_id: RAVEL, operation_id: IM_001, montant: 50_000, niveau: "Intention" })
      .select("id, societe_id")
      .single();
    expect(error).toBeNull();
    nettoyage.push(() => admin().from("engagements_investisseurs").delete().eq("id", data!.id));
    const { data: op } = await admin().from("operations").select("societe_id").eq("id", IM_001).single();
    expect(data?.societe_id).toBe(op?.societe_id);
    const maj = await developpement.from("engagements_investisseurs").update({ niveau: "Accord verbal" }, { count: "exact" }).eq("id", data!.id);
    expect(maj.count).toBe(1);
  });

  it("l'exécution ne peut pas en ajouter", async () => {
    const { error } = await execution.from("engagements_investisseurs").insert({ contact_id: RAVEL, montant: 10_000 });
    expect(error).not.toBeNull();
  });

  it("un niveau inconnu est refusé par la base", async () => {
    const { error } = await direction.from("engagements_investisseurs").insert({ contact_id: RAVEL, montant: 10_000, niveau: "Peut-être" });
    expect(error).not.toBeNull();
  });

  it("« investisseur » est un type de contact", async () => {
    const { data, error } = await developpement.from("contacts").insert({ type: "investisseur", nom: "Investisseur de test" }).select("id").single();
    expect(error).toBeNull();
    nettoyage.push(() => admin().from("contacts").delete().eq("id", data!.id));
  });
});

describe("conformité des sous-traitants", () => {
  it("seule la direction modifie les dates des documents", async () => {
    const refus = await developpement.from("sous_traitants").update({ kbis_expire_le: "2020-01-01" }, { count: "exact" }).eq("id", ST_001);
    expect(refus.count ?? 0).toBe(0);
    const { data: avant } = await admin().from("sous_traitants").select("kbis_expire_le").eq("id", ST_001).single();
    nettoyage.push(() => admin().from("sous_traitants").update({ kbis_expire_le: avant!.kbis_expire_le }).eq("id", ST_001));
    const ok = await direction.from("sous_traitants").update({ kbis_expire_le: "2020-01-01" }, { count: "exact" }).eq("id", ST_001);
    expect(ok.count).toBe(1);
  });

  it("un Kbis expiré déclenche une alerte", async () => {
    const { data } = await direction.from("alertes").select("cle, gravite, titre").eq("cle", "conformite-kbis-ST-001");
    expect(data).toHaveLength(1);
    expect(data?.[0]).toMatchObject({ gravite: "haute", titre: "Roux Plomberie : Kbis expiré" });
  });
});
