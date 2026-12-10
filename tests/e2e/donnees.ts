import type { TestInfo } from "@playwright/test";
import { admin } from "../rls/aide";
import type { Database } from "@/lib/supabase/database.types";

// Données propres à un test : créées avec la clé secrète locale, supprimées ensuite
// (avec leurs entrées du journal), pour que les essais n'abîment pas la démonstration.

type NouvelleOperation = Database["public"]["Tables"]["operations"]["Insert"];

export function titreUnique(info: TestInfo, prefixe = "E2E"): string {
  return `${prefixe} ${info.project.name} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

export async function operationDeTest(titre: string, champs: Partial<NouvelleOperation> = {}) {
  const { data, error } = await admin()
    .from("operations")
    .insert({ titre, ville: "Nice", type: "Appartement", prix_demande: 200_000, surface_m2: 50, travaux: 30_000, revente_fai: 320_000, statut: "Analysé", ...champs })
    .select("id, ref")
    .single();
  if (error || !data?.ref) throw new Error(`Opération de test impossible : ${error?.message}`);
  return { id: data.id, ref: data.ref, titre };
}

export async function lireOperation(titre: string) {
  const { data } = await admin().from("operations").select("*").eq("titre", titre).maybeSingle();
  return data;
}

/** Supprime les opérations portant ce titre, leurs lots, scénarios, vérifications et journal. */
export async function supprimerOperations(titre: string) {
  const base = admin();
  const { data: ops } = await base.from("operations").select("id").eq("titre", titre);
  for (const { id } of ops ?? []) {
    const [{ data: lots }, { data: scenarios }, { data: apports }, { data: etapes }, { data: club }] = await Promise.all([
      base.from("lots_revente").select("id").eq("operation_id", id),
      base.from("scenarios").select("id").eq("operation_id", id),
      base.from("spv_apports").select("id").eq("operation_id", id),
      base.from("etapes_club").select("id").eq("operation_id", id),
      base.from("accompagnements_club").select("id").eq("operation_id", id),
    ]);
    const { data: medias } = await base.from("medias").select("id, bucket_path, miniature_path").eq("objet_type", "operation").eq("objet_id", id);
    const fichiers = (medias ?? []).flatMap((m) => [m.bucket_path, m.miniature_path]).filter((f): f is string => !!f);
    if (fichiers.length) await base.storage.from("photos").remove(fichiers);
    if (medias?.length) await base.from("medias").delete().in("id", medias.map((m) => m.id));
    const ids = [id, ...[lots, scenarios, apports, etapes, club, medias].flatMap((liste) => (liste ?? []).map((x) => x.id))];
    await base.from("journal_activite").delete().in("record_id", ids);
    await base.from("operations").delete().eq("id", id);
  }
}

type NouveauContact = Database["public"]["Tables"]["contacts"]["Insert"];

export async function contactDeTest(champs: NouveauContact, agence = false) {
  const base = admin();
  const { data, error } = await base.from("contacts").insert(champs).select("id").single();
  if (error || !data) throw new Error(`Contact de test impossible : ${error?.message}`);
  if (agence) await base.from("agences").insert({ contact_id: data.id, ville: champs.ville ?? null, statut: "À contacter" });
  return data.id;
}

/** Supprime les contacts portant ce nom, avec leurs agences, échanges, relances et journal. */
export async function supprimerContacts(nom: string) {
  const base = admin();
  const { data: contacts } = await base.from("contacts").select("id").or(`nom.eq.${nom},societe.eq.${nom}`);
  for (const { id } of contacts ?? []) {
    const [{ data: agences }, { data: echanges }] = await Promise.all([
      base.from("agences").select("id").eq("contact_id", id),
      base.from("interactions").select("id").eq("contact_id", id),
    ]);
    const idsAgences = (agences ?? []).map((a) => a.id);
    const ids = [id, ...idsAgences, ...(echanges ?? []).map((e) => e.id)];
    if (idsAgences.length) {
      const { data: relances } = await base.from("relances").select("id").in("objet_id", idsAgences);
      ids.push(...(relances ?? []).map((r) => r.id));
      await base.from("relances").delete().in("objet_id", idsAgences);
    }
    await base.from("interactions").delete().eq("contact_id", id);
    await base.from("agences").delete().eq("contact_id", id);
    await base.from("journal_activite").delete().in("record_id", ids);
    await base.from("contacts").delete().eq("id", id);
  }
}

// -----------------------------------------------------------------------------
// Chantiers (phase 3)
// -----------------------------------------------------------------------------

type NouveauChantier = Database["public"]["Tables"]["chantiers"]["Insert"];
type NouvelleTache = Omit<Database["public"]["Tables"]["taches"]["Insert"], "chantier_id">;

export const ID_EXECUTION = "33333333-3333-4333-8333-333333333333";

/** Un chantier de test (et ses tâches), supprimé ensuite par supprimerChantiers. */
export async function chantierDeTest(nom: string, champs: Partial<NouveauChantier> = {}, taches: NouvelleTache[] = []) {
  const base = admin();
  const { data, error } = await base
    .from("chantiers")
    .insert({ nom, ville: "Antibes", statut: "En cours", responsable_id: ID_EXECUTION, ...champs })
    .select("id, ref")
    .single();
  if (error || !data?.ref) throw new Error(`Chantier de test impossible : ${error?.message}`);
  const ids: string[] = [];
  for (const t of taches) {
    const { data: tache, error: e } = await base.from("taches").insert({ ...t, chantier_id: data.id }).select("id").single();
    if (e || !tache) throw new Error(`Tâche de test impossible : ${e?.message}`);
    ids.push(tache.id);
  }
  return { id: data.id, ref: data.ref, taches: ids };
}

export async function supprimerChantiers(nom: string) {
  const base = admin();
  const { data } = await base.from("chantiers").select("id").eq("nom", nom);
  for (const { id } of data ?? []) {
    const { data: medias } = await base.from("medias").select("bucket_path, miniature_path, annotation_path").eq("chantier_id", id);
    const fichiers = (medias ?? []).flatMap((m) => [m.bucket_path, m.miniature_path, m.annotation_path]).filter((f): f is string => !!f);
    if (fichiers.length) await base.storage.from("photos").remove(fichiers);
    await base.from("journal_activite").delete().eq("record_id", id);
    await base.from("chantiers").delete().eq("id", id);
  }
}

/** Retire les photos envoyées par un test sur un chantier de la démonstration. */
export async function supprimerPhotosDepuis(chantierId: string, depuis: string) {
  const base = admin();
  const { data } = await base.from("medias").select("id, bucket_path, miniature_path").eq("chantier_id", chantierId).gte("created_at", depuis);
  const fichiers = (data ?? []).flatMap((m) => [m.bucket_path, m.miniature_path]).filter((f): f is string => !!f);
  if (fichiers.length) await base.storage.from("photos").remove(fichiers);
  if (data?.length) {
    await base.from("journal_activite").delete().in("record_id", data.map((m) => m.id));
    await base.from("medias").delete().in("id", data.map((m) => m.id));
  }
}
