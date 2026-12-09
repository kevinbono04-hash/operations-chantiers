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
    const [{ data: lots }, { data: scenarios }] = await Promise.all([
      base.from("lots_revente").select("id").eq("operation_id", id),
      base.from("scenarios").select("id").eq("operation_id", id),
    ]);
    const ids = [id, ...(lots ?? []).map((l) => l.id), ...(scenarios ?? []).map((s) => s.id)];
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
