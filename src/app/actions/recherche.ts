"use server";

import { lireSession } from "@/lib/session";

export type Resultat = {
  type: "Opération" | "Lead" | "Chantier" | "Contact";
  titre: string;
  detail: string;
  href: string;
};

/** Échappe les caractères spéciaux des filtres PostgREST et de LIKE. */
function nettoyer(texte: string): string {
  return texte.replace(/[%_,.()*\\:"']/g, " ").trim().slice(0, 60);
}

/**
 * Recherche globale (Ctrl+K) sur les références, adresses et contacts.
 * Chaque requête passe par la RLS : on ne trouve que ce qu'on a le droit de voir.
 */
export async function rechercher(texteBrut: string): Promise<Resultat[]> {
  const session = await lireSession();
  if (!session?.profil) return [];
  const texte = nettoyer(texteBrut);
  if (texte.length < 2) return [];
  const motif = `%${texte}%`;
  const { supabase } = session;

  const [ops, leads, chantiers, contacts] = await Promise.all([
    supabase
      .from("operations")
      .select("ref, titre, adresse, ville, statut")
      .or(`ref.ilike.${motif},titre.ilike.${motif},adresse.ilike.${motif},ville.ilike.${motif}`)
      .is("archived_at", null)
      .limit(6),
    supabase
      .from("leads_renovation")
      .select("ref, besoin, adresse, ville, etape")
      .or(`ref.ilike.${motif},besoin.ilike.${motif},adresse.ilike.${motif},ville.ilike.${motif}`)
      .is("archived_at", null)
      .limit(6),
    supabase
      .from("chantiers_vue")
      .select("ref, nom, adresse, ville, statut")
      .or(`ref.ilike.${motif},nom.ilike.${motif},adresse.ilike.${motif},ville.ilike.${motif}`)
      .is("archived_at", null)
      .limit(6),
    supabase
      .from("contacts")
      .select("id, nom, prenom, societe, ville, type")
      .or(`nom.ilike.${motif},prenom.ilike.${motif},societe.ilike.${motif},telephone.ilike.${motif}`)
      .is("archived_at", null)
      .limit(6),
  ]);

  const resultats: Resultat[] = [];
  for (const o of ops.data ?? []) {
    resultats.push({
      type: "Opération",
      titre: `${o.ref} · ${o.titre ?? o.adresse ?? ""}`,
      detail: [o.ville, o.statut].filter(Boolean).join(" · "),
      href: `/immobilier?q=${encodeURIComponent(o.ref ?? "")}`,
    });
  }
  for (const l of leads.data ?? []) {
    resultats.push({
      type: "Lead",
      titre: `${l.ref} · ${l.besoin ?? ""}`,
      detail: [l.ville, l.etape].filter(Boolean).join(" · "),
      href: `/renovation?q=${encodeURIComponent(l.ref ?? "")}`,
    });
  }
  for (const c of chantiers.data ?? []) {
    resultats.push({
      type: "Chantier",
      titre: `${c.ref} · ${c.nom ?? ""}`,
      detail: [c.adresse, c.ville, c.statut].filter(Boolean).join(" · "),
      href: `/chantiers?q=${encodeURIComponent(c.ref ?? "")}`,
    });
  }
  for (const c of contacts.data ?? []) {
    const nom = [c.prenom, c.nom].filter(Boolean).join(" ");
    resultats.push({
      type: "Contact",
      titre: c.societe ? `${c.societe} · ${nom}` : nom,
      detail: [c.type, c.ville].filter(Boolean).join(" · "),
      href: `/contacts?q=${encodeURIComponent(c.nom)}`,
    });
  }
  return resultats;
}
