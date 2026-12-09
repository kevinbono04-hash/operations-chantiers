import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, type Client, connecte, ID } from "./aide";

// Photos des opérations immobilières (annonce, visite) : envoi réservé à
// l'équipe immobilier, rangement verrouillé, photo de couverture unique.

let direction: Client;
let developpement: Client;
let execution: Client;
const fichiers: string[] = [];
const medias: string[] = [];
const JPEG = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });
const IM2 = "0b000000-0000-4000-8000-000000000002";

beforeAll(async () => {
  [direction, developpement, execution] = await Promise.all([connecte("direction"), connecte("developpement"), connecte("execution")]);
});

afterAll(async () => {
  const base = admin();
  if (medias.length) await base.from("medias").delete().in("id", medias);
  if (fichiers.length) await base.storage.from("photos").remove(fichiers);
});

async function envoyer(client: Client, chemin: string) {
  const { error } = await client.storage.from("photos").upload(chemin, JPEG, { contentType: "image/jpeg" });
  if (!error) fichiers.push(chemin);
  return error;
}

async function rattacher(client: Client, operation: string, chemin: string) {
  const { data, error } = await client
    .from("medias")
    .insert({ bucket_path: chemin, objet_type: "operation", objet_id: operation })
    .select("id")
    .single();
  if (data) medias.push(data.id);
  return { id: data?.id, error };
}

const chemin = (op: string, nom: string) => `operations/${op}/${nom}-${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;

describe("Photos des opérations", () => {
  it("l'équipe immobilier envoie dans le dossier de l'opération, pas le terrain", async () => {
    expect(await envoyer(developpement, chemin(ID.im1, "dev"))).toBeNull();
    expect(await envoyer(direction, chemin(ID.im1, "dir"))).toBeNull();
    expect(await envoyer(execution, chemin(ID.im1, "exe"))).not.toBeNull();
    // Opération inexistante ou dossier de chantier : refusé.
    expect(await envoyer(developpement, chemin("0b000000-0000-4000-8000-0000000000ff", "x"))).not.toBeNull();
    expect(await envoyer(developpement, `chantiers/${ID.ch1}/dev-${Date.now()}.jpg`)).not.toBeNull();
  });

  it("la photo rattachée devient lisible par l'équipe, jamais par le terrain", async () => {
    const c = chemin(ID.im1, "lisible");
    expect(await envoyer(developpement, c)).toBeNull();
    const { error } = await rattacher(developpement, ID.im1, c);
    expect(error).toBeNull();
    for (const client of [developpement, direction]) {
      const { data } = await client.storage.from("photos").createSignedUrl(c, 60);
      expect(data?.signedUrl).toBeTruthy();
    }
    const { data } = await execution.storage.from("photos").createSignedUrl(c, 60);
    expect(data).toBeNull();
  });

  it("on ne range pas la photo d'une opération dans le dossier d'une autre", async () => {
    const c = chemin(ID.im1, "ailleurs");
    expect(await envoyer(developpement, c)).toBeNull();
    const { error } = await rattacher(developpement, IM2, c);
    expect(error?.message).toContain("hors du dossier");
  });

  it("une seule photo de couverture par opération", async () => {
    const a = chemin(IM2, "a");
    const b = chemin(IM2, "b");
    await envoyer(developpement, a);
    await envoyer(developpement, b);
    const pa = await rattacher(developpement, IM2, a);
    const pb = await rattacher(direction, IM2, b);

    expect((await developpement.rpc("choisir_couverture", { p_media: pa.id! })).error).toBeNull();
    expect((await developpement.rpc("choisir_couverture", { p_media: pb.id! })).error).toBeNull();
    const { data } = await developpement.from("medias").select("id, tags").in("id", [pa.id!, pb.id!]);
    const tags = Object.fromEntries((data ?? []).map((m) => [m.id, m.tags]));
    expect(tags[pa.id!]).not.toContain("couverture");
    expect(tags[pb.id!]).toContain("couverture");
    const { data: vue } = await developpement.from("couvertures_operations").select("media_id").eq("operation_id", IM2).single();
    expect(vue?.media_id).toBe(pb.id);
    const { data: terrain } = await execution.from("couvertures_operations").select("media_id");
    expect(terrain).toEqual([]);

    // Le terrain ne touche pas aux photos de l'immobilier.
    expect((await execution.rpc("choisir_couverture", { p_media: pa.id! })).error).not.toBeNull();
  });

  it("l'équipe retire une photo (archivage) sans pouvoir la déplacer", async () => {
    const c = chemin(IM2, "retiree");
    await envoyer(direction, c);
    const { id } = await rattacher(direction, IM2, c);
    // Photo d'un autre auteur : le développement peut l'archiver…
    const archive = await developpement.from("medias").update({ archived_at: new Date().toISOString() }, { count: "exact" }).eq("id", id!);
    expect(archive.error).toBeNull();
    expect(archive.count).toBe(1);
    // …mais pas la rattacher à une autre opération.
    const deplace = await developpement.from("medias").update({ objet_id: ID.im1 }).eq("id", id!);
    expect(deplace.error).not.toBeNull();
  });
});
