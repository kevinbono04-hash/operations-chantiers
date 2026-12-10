import "server-only";
import type { ObjectifAffiche } from "@/components/pilotage/objectifs";
import { aujourdhuiParis, date } from "@/lib/format";
import { rythmeAttenduPct } from "@/lib/pilotage";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

/** Objectifs en cours (ou de la période donnée) avec leur réalisé calculé par la base. */
export async function lireObjectifs(supabase: Client, { profilId, jour = aujourdhuiParis() }: { profilId?: string | null; jour?: string } = {}): Promise<ObjectifAffiche[]> {
  let requete = supabase
    .from("objectifs_vue")
    .select("id, indicateur, cible, realise, profil_id, profil_nom, date_debut, date_fin")
    .is("archived_at", null)
    .lte("date_debut", jour)
    .gte("date_fin", jour)
    .order("date_fin")
    .order("indicateur");
  if (profilId) requete = requete.or(`profil_id.eq.${profilId},profil_id.is.null`);
  const { data } = await requete;
  return (data ?? []).flatMap((o) =>
    o.id && o.indicateur && o.date_debut && o.date_fin
      ? [
          {
            id: o.id,
            indicateur: o.indicateur,
            cible: Number(o.cible ?? 0),
            realise: Number(o.realise ?? 0),
            qui: o.profil_nom ?? "Équipe",
            periode: o.date_debut === o.date_fin ? date(o.date_debut) : `${date(o.date_debut)} → ${date(o.date_fin)}`,
            rythme: o.date_debut === o.date_fin ? null : rythmeAttenduPct(o.date_debut, o.date_fin, jour),
          },
        ]
      : [],
  );
}
