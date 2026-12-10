import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, type Client, connecte } from "./aide";

// Phase 7d : décisions (direction et développement), priorités et revue (la direction
// écrit, le développement lit), qui fait quoi (toute l'équipe lit, la direction écrit).

let direction: Client;
let developpement: Client;
let execution: Client;
const nettoyage: (() => PromiseLike<unknown>)[] = [];
const debut = new Date().toISOString();
let chantier002: string;

beforeAll(async () => {
  [direction, developpement, execution] = await Promise.all([connecte("direction"), connecte("developpement"), connecte("execution")]);
  chantier002 = (await admin().from("chantiers").select("id").eq("ref", "CH-002").single()).data!.id;
});

afterAll(async () => {
  for (const f of nettoyage.reverse()) await f();
  await admin().from("journal_activite").delete().gte("created_at", debut);
});

type Table = "decisions" | "priorites_semaine" | "revue_points" | "revue_coches" | "activites_equipe" | "qui_fait_quoi";
const compter = async (client: Client, table: Table) => (await client.from(table).select("*", { count: "exact", head: true })).count;

describe("lecture selon le rôle", () => {
  it("direction : tout", async () => {
    expect(await compter(direction, "decisions")).toBe(6);
    expect(await compter(direction, "priorites_semaine")).toBe(3);
    expect(await compter(direction, "revue_points")).toBe(7);
    expect(await compter(direction, "revue_coches")).toBe(4);
    expect(await compter(direction, "qui_fait_quoi")).toBe(17);
  });

  it("développement : tout en lecture", async () => {
    expect(await compter(developpement, "decisions")).toBe(6);
    expect(await compter(developpement, "priorites_semaine")).toBe(3);
    expect(await compter(developpement, "revue_coches")).toBe(4);
    expect(await compter(developpement, "qui_fait_quoi")).toBe(17);
  });

  it("exécution : seulement qui fait quoi", async () => {
    expect(await compter(execution, "decisions")).toBe(0);
    expect(await compter(execution, "priorites_semaine")).toBe(0);
    expect(await compter(execution, "revue_points")).toBe(0);
    expect(await compter(execution, "activites_equipe")).toBe(9);
    expect(await compter(execution, "qui_fait_quoi")).toBe(17);
  });
});

describe("écritures", () => {
  it("le développement ajoute une décision sur un chantier : référence DC et société du chantier", async () => {
    const { data, error } = await developpement
      .from("decisions")
      .insert({ titre: "Décision de test", chantier_id: chantier002 })
      .select("id, ref, societe_id, statut")
      .single();
    expect(error).toBeNull();
    nettoyage.push(() => admin().from("decisions").delete().eq("id", data!.id));
    expect(data?.ref).toMatch(/^DC-\d{3}$/);
    expect(data?.statut).toBe("Ouverte");
    const { data: ch } = await admin().from("chantiers").select("societe_id").eq("id", chantier002).single();
    expect(data?.societe_id).toBe(ch?.societe_id);
    // Décidée sans dire ce qui a été décidé : refusé par la base.
    const sans = await developpement.from("decisions").update({ statut: "Décidée", decidee_le: "2026-12-10" }).eq("id", data!.id);
    expect(sans.error).not.toBeNull();
    const avec = await developpement
      .from("decisions")
      .update({ statut: "Décidée", decidee_le: "2026-12-10", decision_prise: "Oui" }, { count: "exact" })
      .eq("id", data!.id);
    expect(avec.count).toBe(1);
  });

  it("l'exécution ne peut pas ajouter de décision", async () => {
    const { error } = await execution.from("decisions").insert({ titre: "Interdit" });
    expect(error).not.toBeNull();
  });

  it("seule la direction modifie les priorités, la revue et qui fait quoi", async () => {
    const { data: prio } = await admin().from("priorites_semaine").select("id, faite").eq("rang", 1).single();
    const refus = await developpement.from("priorites_semaine").update({ faite: true }, { count: "exact" }).eq("id", prio!.id);
    expect(refus.count ?? 0).toBe(0);
    const { data: point } = await admin().from("revue_points").select("id").order("ordre").limit(1).single();
    expect((await developpement.from("revue_coches").insert({ semaine: "2026-12-07", point_id: point!.id })).error).not.toBeNull();
    const { data: cellule } = await admin().from("qui_fait_quoi").select("id, lettre").limit(1).single();
    const raci = await execution.from("qui_fait_quoi").update({ lettre: "C" }, { count: "exact" }).eq("id", cellule!.id);
    expect(raci.count ?? 0).toBe(0);
    nettoyage.push(() => admin().from("priorites_semaine").update({ faite: prio!.faite }).eq("id", prio!.id));
    const ok = await direction.from("priorites_semaine").update({ faite: true }, { count: "exact" }).eq("id", prio!.id);
    expect(ok.count).toBe(1);
  });

  it("une semaine commence un lundi", async () => {
    const { error } = await direction.from("priorites_semaine").insert({ semaine: "2026-12-10", rang: 1, texte: "Un jeudi" });
    expect(error).not.toBeNull();
  });
});
