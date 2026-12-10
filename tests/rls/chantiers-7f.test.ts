import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, type Client, connecte } from "./aide";

// Phase 7f : rendez-vous de l'agenda (l'exécution ne voit que les siens) et échéancier
// de facturation type (direction seule).

const EXECUTION = "33333333-3333-4333-8333-333333333333";
let direction: Client;
let developpement: Client;
let execution: Client;
let sousTraitant: Client;
const debut = new Date().toISOString();
const titres: string[] = [];

beforeAll(async () => {
  [direction, developpement, execution, sousTraitant] = await Promise.all([
    connecte("direction"),
    connecte("developpement"),
    connecte("execution"),
    connecte("sous_traitant"),
  ]);
});

afterAll(async () => {
  if (titres.length) await admin().from("rendez_vous").delete().in("titre", titres);
  await admin().from("journal_activite").delete().gte("created_at", debut);
});

const compter = async (client: Client) => (await client.from("rendez_vous").select("*", { count: "exact", head: true }).is("archived_at", null)).count;

describe("rendez-vous", () => {
  it("lecture : tout pour direction et développement, ses rendez-vous pour l'exécution, rien pour un sous-traitant", async () => {
    expect(await compter(direction)).toBe(5);
    expect(await compter(developpement)).toBe(5);
    expect(await compter(execution)).toBe(1);
    expect(await compter(sousTraitant)).toBe(0);
  });

  it("l'exécution crée et retire ses propres rendez-vous, pas ceux des autres", async () => {
    const titre = `RLS rdv ${Date.now()}`;
    titres.push(titre);
    const { data, error } = await execution.from("rendez_vous").insert({ titre, debut: new Date().toISOString() }).select("id, created_by").single();
    expect(error).toBeNull();
    expect(data!.created_by).toBe(EXECUTION);
    const retrait = await execution.from("rendez_vous").update({ archived_at: new Date().toISOString() }, { count: "exact" }).eq("id", data!.id);
    expect(retrait.count).toBe(1);
    const autre = await execution.from("rendez_vous").update({ lieu: "x" }, { count: "exact" }).eq("titre", "Réunion de chantier hebdomadaire");
    expect(autre.count).toBe(0);
  });

  it("un sous-traitant ne crée pas de rendez-vous", async () => {
    const { error } = await sousTraitant.from("rendez_vous").insert({ titre: "Non", debut: new Date().toISOString() });
    expect(error).not.toBeNull();
  });
});

describe("échéancier type", () => {
  it("lu et modifié par la direction seule", async () => {
    expect((await direction.from("echeancier_type").select("pct")).data?.reduce((s, t) => s + Number(t.pct), 0)).toBe(100);
    expect((await developpement.from("echeancier_type").select("id")).data).toEqual([]);
    const essai = await developpement.from("echeancier_type").update({ pct: 50 }, { count: "exact" }).eq("ordre", 10);
    expect(essai.count).toBe(0);
  });
});
