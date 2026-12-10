import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { lireSession } from "@/lib/session";
import { COOKIE_SOCIETE, estUuid, type Societe } from "@/lib/societes";

/** Les sociétés du groupe, dans l'ordre d'affichage (une seule lecture par requête). */
export const listerSocietes = cache(async (): Promise<Societe[]> => {
  const session = await lireSession();
  if (!session) return [];
  const { data } = await session.supabase
    .from("societes")
    .select("id, nom, nom_court, activite, couleur, statut")
    .is("archived_at", null)
    .order("ordre")
    .order("nom");
  return data ?? [];
});

/** La société choisie dans le sélecteur du haut de l'écran, ou null pour « toutes ». */
export const lireSocieteActive = cache(async (): Promise<Societe | null> => {
  const valeur = (await cookies()).get(COOKIE_SOCIETE)?.value;
  if (!estUuid(valeur)) return null;
  return (await listerSocietes()).find((s) => s.id === valeur) ?? null;
});

/** Recherche rapide par identifiant (pastilles des listes). */
export async function societesParId(): Promise<Map<string, Societe>> {
  return new Map((await listerSocietes()).map((s) => [s.id, s]));
}

type Client = Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>;

/**
 * Filtre PostgREST (`.or(...)`) des chantiers d'une société : ceux qu'elle porte et ceux
 * de ses propres opérations (le chantier interne d'une opération d'AM INVEST, par exemple).
 */
export async function conditionChantiersSociete(supabase: Client, societeId: string): Promise<string> {
  const { data } = await supabase.from("operations").select("id").eq("societe_id", societeId).is("archived_at", null);
  const ids = (data ?? []).map((o) => o.id);
  return ids.length ? `societe_id.eq.${societeId},operation_id.in.(${ids.join(",")})` : `societe_id.eq.${societeId}`;
}

/** La rénovation (leads, devis) n'a de sens que pour toutes les sociétés ou une société de rénovation. */
export function montreRenovation(societe: Societe | null): boolean {
  return !societe || societe.activite === "Rénovation";
}
