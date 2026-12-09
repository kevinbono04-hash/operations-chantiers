import { MapPin } from "lucide-react";
import { Pastille, TON_STATUT_TACHE } from "@/components/commun/pastille";
import { EtatVide } from "@/components/commun/etat-vide";
import { BoutonPhotoGeant } from "@/components/tableaux/bouton-photo";
import { date } from "@/lib/format";
import type { Profil } from "@/lib/session";
import type { createClient } from "@/lib/supabase/server";
import { Bloc, Bonjour, Ligne } from "./commun";
import { lienItineraire } from "./execution";

type Client = Awaited<ReturnType<typeof createClient>>;

export async function TableauSousTraitant({ supabase, profil }: { supabase: Client; profil: Profil }) {
  const { data: taches } = await supabase
    .from("taches")
    .select("id, titre, zone, statut, debut, fin, avancement, chantiers_vue(ref, nom, adresse, ville, latitude, longitude)")
    .is("archived_at", null)
    .order("debut");
  const aFaire = (taches ?? []).filter((t) => t.statut !== "Terminée");
  return (
    <>
      <Bonjour nom={profil.nom} phrase={`${aFaire.length} tâche(s) en cours ou à venir.`} />
      <BoutonPhotoGeant />
      <div className="mt-4">
        <Bloc titre="Mes tâches" compteur={aFaire.length} lien={{ href: "/taches", libelle: "Toutes" }}>
          {aFaire.length === 0 ? (
            <EtatVide titre="Aucune tâche en cours" description="Les tâches qui vous sont confiées apparaîtront ici." />
          ) : (
            aFaire.map((t) => (
              <Ligne key={t.id}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{t.titre}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {t.chantiers_vue?.ref} · {t.zone} · du {date(t.debut)} au {date(t.fin)}
                  </span>
                  {t.chantiers_vue && (
                    <a
                      href={lienItineraire(t.chantiers_vue.adresse, t.chantiers_vue.ville, t.chantiers_vue.latitude, t.chantiers_vue.longitude)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 flex min-h-8 items-center gap-1 text-xs text-primary"
                    >
                      <MapPin className="size-3.5" aria-hidden="true" />
                      {[t.chantiers_vue.adresse, t.chantiers_vue.ville].filter(Boolean).join(", ")}
                    </a>
                  )}
                </span>
                <Pastille ton={TON_STATUT_TACHE[t.statut]}>{t.statut}</Pastille>
              </Ligne>
            ))
          )}
        </Bloc>
      </div>
    </>
  );
}
