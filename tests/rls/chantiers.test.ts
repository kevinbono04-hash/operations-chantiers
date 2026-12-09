import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, type Client, connecte, ID } from "./aide";

// Phase 3 : photos privées par chantier, chemins verrouillés, checklist,
// replanification, règle d'acompte et chantier créé à l'achat.

let direction: Client;
let developpement: Client;
let execution: Client;
let soustraitant: Client;
const fichiers: string[] = [];
const medias: string[] = [];
const chantiers: string[] = [];
const operations: string[] = [];
const lotsTypes: string[] = [];

const PHOTO_CH1 = `chantiers/${ID.ch1}/demo-sejour-avant.jpg`;
const PHOTO_CH3 = `chantiers/${ID.ch3}/demo-chambre-avant.jpg`;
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
  if (chantiers.length) await base.from("chantiers").delete().in("id", chantiers);
  if (operations.length) await base.from("operations").delete().in("id", operations);
  if (lotsTypes.length) await base.from("lots_types").delete().in("id", lotsTypes);
});

async function envoyer(client: Client, chemin: string) {
  const { error } = await client.storage.from("photos").upload(chemin, JPEG, { contentType: "image/jpeg" });
  if (!error) fichiers.push(chemin);
  return error;
}

async function lire(client: Client, chemin: string) {
  const { data, error } = await client.storage.from("photos").createSignedUrl(chemin, 60);
  return error ? null : data.signedUrl;
}

describe("Photos : stockage privé", () => {
  it("chacun ne lit que les photos des chantiers qu'il voit", async () => {
    expect(await lire(direction, PHOTO_CH3)).toBeTruthy();
    expect(await lire(developpement, PHOTO_CH3)).toBeTruthy();
    expect(await lire(execution, PHOTO_CH1)).toBeTruthy();
    expect(await lire(execution, PHOTO_CH3)).toBeNull();
    // Le sous-traitant ne voit que ses propres photos et celles de ses tâches.
    expect(await lire(soustraitant, PHOTO_CH1)).toBeNull();
  });

  it("l'envoi n'est possible que dans le dossier de ses chantiers", async () => {
    expect(await envoyer(execution, `chantiers/${ID.ch1}/test-${Date.now()}.jpg`)).toBeNull();
    expect(await envoyer(execution, `chantiers/${ID.ch3}/test-${Date.now()}.jpg`)).not.toBeNull();
    expect(await envoyer(execution, `ailleurs/test-${Date.now()}.jpg`)).not.toBeNull();
    expect(await envoyer(developpement, `chantiers/${ID.ch1}/test-${Date.now()}.jpg`)).not.toBeNull();
    expect(await envoyer(direction, `chantiers/${ID.ch3}/test-${Date.now()}.jpg`)).toBeNull();
  });

  it("une photo envoyée devient lisible une fois rattachée à son chantier", async () => {
    const chemin = `chantiers/${ID.ch1}/rattachee-${Date.now()}.jpg`;
    expect(await envoyer(execution, chemin)).toBeNull();
    expect(await lire(execution, chemin)).toBeNull(); // pas encore de média

    const { data, error } = await execution
      .from("medias")
      .insert({ bucket_path: chemin, objet_type: "chantier", objet_id: ID.ch1, etiquette: "Pendant" })
      .select("id, chantier_id")
      .single();
    expect(error).toBeNull();
    medias.push(data!.id);
    expect(data!.chantier_id).toBe(ID.ch1); // déduit de l'objet
    expect(await lire(execution, chemin)).toBeTruthy();
  });

  it("on ne peut pas citer la photo d'un autre chantier pour l'ouvrir", async () => {
    const { error } = await execution
      .from("medias")
      .insert({ bucket_path: PHOTO_CH3, objet_type: "chantier", objet_id: ID.ch1 })
      .select("id")
      .single();
    expect(error?.message).toContain("hors du dossier");
    expect(await lire(execution, PHOTO_CH3)).toBeNull();
  });

  it("l'auteur change la légende, pas le fichier", async () => {
    const id = medias[0]!;
    const { error: e1 } = await execution.from("medias").update({ legende: "Cloison posée", zone: "Séjour" }).eq("id", id);
    expect(e1).toBeNull();
    const { error: e2 } = await execution.from("medias").update({ bucket_path: PHOTO_CH1 }).eq("id", id);
    expect(e2?.message).toContain("Seuls la légende");
  });
});

describe("Tâches : checklist et replanification", () => {
  let tache: { id: string; debut: string | null; fin: string | null };

  beforeAll(async () => {
    const { data } = await direction
      .from("taches")
      .select("id, debut, fin")
      .eq("chantier_id", ID.ch1)
      .not("debut", "is", null)
      .order("ordre")
      .limit(1)
      .single();
    tache = data!;
    await direction
      .from("taches")
      .update({ checklist: [{ texte: "Protéger les sols", fait: false }, { texte: "Évacuer les gravats", fait: false }] })
      .eq("id", tache.id);
  });

  afterAll(async () => {
    await admin().from("taches").update({ checklist: [], debut: tache.debut, fin: tache.fin }).eq("id", tache.id);
  });

  it("le terrain coche la checklist mais ne la réécrit pas", async () => {
    const coche = [{ texte: "Protéger les sols", fait: true }, { texte: "Évacuer les gravats", fait: false }];
    const { error: e1 } = await execution.from("taches").update({ checklist: coche }).eq("id", tache.id);
    expect(e1).toBeNull();

    const renomme = [{ texte: "Autre chose", fait: true }, { texte: "Évacuer les gravats", fait: false }];
    const { error: e2 } = await execution.from("taches").update({ checklist: renomme }).eq("id", tache.id);
    expect(e2?.message).toContain("Seule la direction");
  });

  it("seule la direction replanifie, et tout ou rien", async () => {
    const changement = [{ id: tache.id, debut: "2027-01-04", fin: "2027-01-08" }];
    const { error: e1 } = await execution.rpc("replanifier_taches", { p_changements: changement });
    expect(e1).not.toBeNull();

    const { data, error } = await direction.rpc("replanifier_taches", { p_changements: changement });
    expect(error).toBeNull();
    expect(data).toBe(1);

    const inconnue = [...changement, { id: "00000000-0000-4000-8000-000000000000", debut: "2027-01-04", fin: "2027-01-05" }];
    const { error: e3 } = await direction.rpc("replanifier_taches", { p_changements: inconnue });
    expect(e3).not.toBeNull();
  });
});

describe("Chantiers : création, lots types, acompte", () => {
  it("un chantier créé à la main reçoit les lots types", async () => {
    const { error: refus } = await execution.rpc("creer_chantier", { p_nom: "Test refus" });
    expect(refus).not.toBeNull();

    const { data: id, error } = await direction.rpc("creer_chantier", { p_nom: "Test lots types", p_ville: "Cannes" });
    expect(error).toBeNull();
    chantiers.push(id!);
    const { count: nbTypes } = await direction.from("lots_types").select("*", { count: "exact", head: true }).is("archived_at", null);
    const { count: nbLots } = await direction.from("lots").select("*", { count: "exact", head: true }).eq("chantier_id", id!);
    expect(nbLots).toBe(nbTypes);
  });

  it("les lots types sont lus par l'exécution et modifiés par la direction seule", async () => {
    const { data: lus } = await execution.from("lots_types").select("nom");
    expect(lus!.length).toBeGreaterThan(0);
    const { error: refus } = await execution.from("lots_types").insert({ nom: "Test refus", ordre: 999 });
    expect(refus).not.toBeNull();
    const { data, error } = await direction.from("lots_types").insert({ nom: `Test ${Date.now()}`, ordre: 999 }).select("id").single();
    expect(error).toBeNull();
    lotsTypes.push(data!.id);
  });

  it("le démarrage attend l'acompte, sauf démarrage forcé", async () => {
    const { data: id } = await direction.rpc("creer_chantier", { p_nom: "Test acompte", p_lots_types: false });
    chantiers.push(id!);
    await direction.from("chantiers").update({ devis_ht: 40000, statut: "Planifié" }).eq("id", id!);

    const { error } = await direction.from("chantiers").update({ statut: "En cours" }).eq("id", id!);
    expect(error?.message).toContain("Acompte insuffisant");

    const { error: force } = await direction
      .from("chantiers")
      .update({ statut: "En cours", demarrage_force: true })
      .eq("id", id!);
    expect(force).toBeNull();
  });

  it("une opération achetée crée son chantier, une seule fois", async () => {
    const { data: op } = await direction
      .from("operations")
      .insert({ titre: "Test achat → chantier", ville: "Antibes", adresse: "1 rue du Test", travaux: 60000, statut: "Compromis" })
      .select("id")
      .single();
    operations.push(op!.id);

    await direction.from("operations").update({ statut: "Acheté" }).eq("id", op!.id);
    await direction.from("operations").update({ statut: "En travaux" }).eq("id", op!.id);
    await direction.from("operations").update({ statut: "Acheté" }).eq("id", op!.id);

    const { data: crees } = await direction
      .from("chantiers")
      .select("id, ref, nom, ville, budget, statut")
      .eq("operation_id", op!.id);
    expect(crees).toHaveLength(1);
    const ch = crees![0]!;
    chantiers.push(ch.id);
    expect(ch.ref).toMatch(/^CH-\d{3}$/);
    expect(ch).toMatchObject({ nom: "Test achat → chantier", ville: "Antibes", budget: 50000, statut: "À préparer" });
  });
});
