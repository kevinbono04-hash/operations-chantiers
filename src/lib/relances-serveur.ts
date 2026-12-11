import "server-only";
import { objetDansPerimetre } from "@/lib/perimetre";
import { lirePerimetre } from "@/lib/perimetre-serveur";
import type { RelanceAffichee } from "@/components/pilotage/liste-relances";
import { aujourdhuiParis } from "@/lib/format";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * Relances à faire (jusqu'à `jusquau` inclus), avec le libellé de l'objet relancé
 * (devis ou agence) et le téléphone du contact pour appeler ou écrire sur WhatsApp.
 */
export async function lireRelances(supabase: Client, { jusquau, responsableId }: { jusquau?: string; responsableId?: string } = {}): Promise<RelanceAffichee[]> {
  const jour = aujourdhuiParis();
  let requete = supabase
    .from("relances")
    .select("id, objet_type, objet_id, date_prevue, modele, texte")
    .eq("statut", "À faire")
    .is("archived_at", null)
    .order("date_prevue");
  if (jusquau) requete = requete.lte("date_prevue", jusquau);
  if (responsableId) requete = requete.eq("responsable_id", responsableId);
  const [{ data }, perimetre] = await Promise.all([requete, lirePerimetre()]);
  // Avec une société choisie, seules les relances de son périmètre (D-096).
  const relances = (data ?? []).filter((r) => objetDansPerimetre(perimetre, r.objet_type, r.objet_id));
  const idsDevis = relances.filter((r) => r.objet_type === "devis").map((r) => r.objet_id);
  const idsAgences = relances.filter((r) => r.objet_type === "agence").map((r) => r.objet_id);
  const [devis, agences] = await Promise.all([
    idsDevis.length
      ? supabase.from("devis").select("id, ref, objet, leads_renovation(ville, contacts(telephone))").in("id", idsDevis)
      : Promise.resolve({ data: [] as never[] }),
    idsAgences.length
      ? supabase.from("agences").select("id, ref, contact_id, contacts(societe, telephone)").in("id", idsAgences)
      : Promise.resolve({ data: [] as never[] }),
  ]);
  const objets = new Map<string, { libelle: string; href: string | null; telephone: string | null }>();
  for (const d of devis.data ?? []) {
    objets.set(d.id, {
      libelle: [d.ref, d.objet, d.leads_renovation?.ville].filter(Boolean).join(" · "),
      href: `/renovation/devis/${d.ref}`,
      telephone: d.leads_renovation?.contacts?.telephone ?? null,
    });
  }
  for (const a of agences.data ?? []) {
    objets.set(a.id, { libelle: `${a.ref} · ${a.contacts?.societe ?? "Agence"}`, href: `/contacts/${a.contact_id}`, telephone: a.contacts?.telephone ?? null });
  }
  return relances.map((r) => {
    const o = objets.get(r.objet_id);
    return {
      id: r.id,
      libelle: o?.libelle ?? r.objet_type,
      href: o?.href ?? null,
      modele: r.modele,
      datePrevue: r.date_prevue,
      texte: r.texte,
      telephone: o?.telephone ?? null,
      enRetard: r.date_prevue < jour,
      aujourdhui: r.date_prevue === jour,
    };
  });
}
