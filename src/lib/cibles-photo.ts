import type { SupabaseClient } from "@supabase/supabase-js";
import { dossierChantier } from "@/lib/photos";
import type { CiblePhoto } from "@/lib/photos-navigateur";
import type { Profil } from "@/lib/session";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Où une photo peut partir : les chantiers en activité sur lesquels on travaille
 * (direction, exécution), ou les tâches confiées (sous-traitant). La base
 * revérifie à l'envoi (RLS du stockage et de medias).
 */
export async function ciblesPhoto(supabase: SupabaseClient<Database>, profil: Profil): Promise<CiblePhoto[]> {
  if (profil.role === "sous_traitant") {
    const { data } = await supabase
      .from("taches")
      .select("id, titre, chantier_id, chantiers_vue(ref)")
      .is("archived_at", null)
      .neq("statut", "Terminée")
      .order("debut");
    return (data ?? []).map((t) => ({
      dossier: dossierChantier(t.chantier_id),
      chantierRef: t.chantiers_vue?.ref ?? "",
      objetType: "tache" as const,
      objetId: t.id,
      libelle: `${t.chantiers_vue?.ref ?? ""} · ${t.titre}`,
    }));
  }
  if (profil.role !== "direction" && profil.role !== "execution") return [];
  let requete = supabase
    .from("chantiers_vue")
    .select("id, ref, nom, statut, responsable_id")
    .is("archived_at", null)
    .neq("statut", "Terminé");
  if (profil.role === "execution") requete = requete.or(`responsable_id.eq.${profil.id},equipe.cs.{${profil.id}}`);
  const { data } = await requete.order("statut").order("ref");
  const ordre = ["En cours", "Réception", "Réserves", "Planifié", "À préparer", "En pause"];
  return (data ?? [])
    .filter((c): c is typeof c & { id: string; ref: string } => !!c.id && !!c.ref)
    .sort((a, b) => ordre.indexOf(a.statut ?? "") - ordre.indexOf(b.statut ?? "") || a.ref.localeCompare(b.ref))
    .map((c) => ({ dossier: dossierChantier(c.id), chantierRef: c.ref, objetType: "chantier" as const, objetId: c.id, libelle: `${c.ref} · ${c.nom ?? ""}` }));
}
