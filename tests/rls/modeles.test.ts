import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, type Client, connecte } from "./aide";

// Phase 7e : SPV et Club se lisent et s'écrivent par la direction et le développement ;
// le modèle prépare l'opération (règles SPV par défaut, 7 étapes du Club).

let direction: Client;
let developpement: Client;
let execution: Client;
const debut = new Date().toISOString();
const titres: string[] = [];

beforeAll(async () => {
  [direction, developpement, execution] = await Promise.all([connecte("direction"), connecte("developpement"), connecte("execution")]);
});

afterAll(async () => {
  if (titres.length) await admin().from("operations").delete().in("titre", titres);
  await admin().from("journal_activite").delete().gte("created_at", debut);
});

const compter = async (client: Client, table: "spv_apports" | "accompagnements_club" | "etapes_club") =>
  (await client.from(table).select("*", { count: "exact", head: true })).count;

async function creer(client: Client, modele: string) {
  const titre = `RLS modèle ${modele} ${Date.now()}`;
  titres.push(titre);
  const { data, error } = await client
    .from("operations")
    .insert({ titre, ville: "Cannes", type: "Appartement", prix_demande: 200_000, surface_m2: 50, modele })
    .select("id, spv_rendement_prioritaire_pct, spv_part_surplus_investisseurs_pct")
    .single();
  expect(error).toBeNull();
  return data!;
}

describe("modèles d'opération", () => {
  it("lecture : direction et développement, pas l'exécution", async () => {
    expect(await compter(direction, "spv_apports")).toBe(4);
    expect(await compter(developpement, "spv_apports")).toBe(4);
    expect(await compter(developpement, "etapes_club")).toBe(7);
    expect(await compter(execution, "spv_apports")).toBe(0);
    expect(await compter(execution, "accompagnements_club")).toBe(0);
  });

  it("un SPV reçoit les règles de partage par défaut ; le développement y ajoute un apport", async () => {
    const op = await creer(developpement, "SPV investisseurs");
    expect(op.spv_rendement_prioritaire_pct).toBe(8);
    expect(op.spv_part_surplus_investisseurs_pct).toBe(50);
    const { error } = await developpement.from("spv_apports").insert({ operation_id: op.id, montant: 25_000 });
    expect(error).toBeNull();
    expect((await execution.from("spv_apports").insert({ operation_id: op.id, montant: 1 })).error).not.toBeNull();
  });

  it("un accompagnement Club reçoit sa fiche et ses 7 étapes", async () => {
    const op = await creer(direction, "Accompagnement Club");
    const { count } = await direction.from("etapes_club").select("*", { count: "exact", head: true }).eq("operation_id", op.id);
    expect(count).toBe(7);
    const { data } = await direction.from("accompagnements_club").select("formule").eq("operation_id", op.id).single();
    expect(data?.formule).toBe("Honoraires fixes");
  });

  it("un modèle inconnu est refusé", async () => {
    const { error } = await direction.from("operations").insert({ titre: "x", ville: "Cannes", type: "Appartement", prix_demande: 1, surface_m2: 1, modele: "Autre" });
    expect(error).not.toBeNull();
  });
});
