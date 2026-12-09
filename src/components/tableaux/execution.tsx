import { MapPin, TriangleAlert } from "lucide-react";
import { BarreAvancement } from "@/components/commun/barre-avancement";
import { BoutonPhotoGeant } from "@/components/tableaux/bouton-photo";
import { Pastille, TON_STATUT_TACHE } from "@/components/commun/pastille";
import { date, pourcent } from "@/lib/format";
import type { Profil } from "@/lib/session";
import type { createClient } from "@/lib/supabase/server";
import { Bloc, Bonjour, Ligne } from "./commun";

type Client = Awaited<ReturnType<typeof createClient>>;

export function lienItineraire(adresse: string | null, ville: string | null, lat: number | null, lng: number | null) {
  const destination = lat !== null && lng !== null ? `${lat},${lng}` : [adresse, ville].filter(Boolean).join(", ");
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

export async function TableauExecution({ supabase, profil }: { supabase: Client; profil: Profil }) {
  const [chantiers, taches, problemes] = await Promise.all([
    supabase
      .from("chantiers_vue")
      .select("id, ref, nom, adresse, ville, latitude, longitude, statut, avancement_reel, avancement_prevu, jours_retard")
      .in("statut", ["Planifié", "En cours", "Réception", "Réserves"])
      .is("archived_at", null)
      .order("ref"),
    supabase
      .from("taches")
      .select("id, titre, zone, statut, fin, chantiers_vue(ref)")
      .neq("statut", "Terminée")
      .is("archived_at", null)
      .order("fin")
      .limit(8),
    supabase
      .from("problemes")
      .select("id, titre, gravite, statut, chantiers_vue(ref)")
      .neq("statut", "Résolu")
      .is("archived_at", null)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <>
      <Bonjour nom={profil.nom} phrase={`${chantiers.data?.length ?? 0} chantier(s) en cours, ${taches.data?.length ?? 0} tâche(s) à suivre.`} />
      <BoutonPhotoGeant />

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Bloc titre="Mes chantiers du jour" compteur={chantiers.data?.length ?? 0} lien={{ href: "/chantiers", libelle: "Chantiers" }} className="lg:col-span-2">
          <div className="grid gap-3 py-1 sm:grid-cols-2">
            {(chantiers.data ?? []).map((c) => (
              <div key={c.id} className="min-w-0 space-y-2.5 rounded-lg border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {c.ref} · {c.nom}
                    </p>
                    <a
                      href={lienItineraire(c.adresse, c.ville, c.latitude, c.longitude)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-0.5 flex min-h-8 items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
                    >
                      <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{[c.adresse, c.ville].filter(Boolean).join(", ")}</span>
                    </a>
                  </div>
                  {(c.jours_retard ?? 0) > 0 && <Pastille ton="alerte">{c.jours_retard} j de retard</Pastille>}
                </div>
                <BarreAvancement reel={c.avancement_reel} prevu={c.avancement_prevu} libelle={`Avancement ${c.ref}`} />
                <p className="chiffres text-xs text-muted-foreground">
                  {pourcent(c.avancement_reel, 0)} réalisé · {pourcent(c.avancement_prevu, 0)} prévu
                </p>
              </div>
            ))}
          </div>
        </Bloc>

        <Bloc titre="Mes tâches" compteur={taches.data?.length ?? 0} lien={{ href: "/taches", libelle: "Toutes" }}>
          {(taches.data ?? []).map((t) => (
            <Ligne key={t.id} href="/taches">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{t.titre}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {t.chantiers_vue?.ref} · {t.zone} · fin {date(t.fin)}
                </span>
              </span>
              <Pastille ton={TON_STATUT_TACHE[t.statut]}>{t.statut}</Pastille>
            </Ligne>
          ))}
        </Bloc>

        <Bloc titre="Problèmes ouverts" compteur={problemes.data?.length ?? 0}>
          {(problemes.data ?? []).length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">Aucun problème ouvert.</p>
          ) : (
            (problemes.data ?? []).map((p) => (
              <Ligne key={p.id}>
                <TriangleAlert
                  className={p.gravite === "Bloquante" || p.gravite === "Haute" ? "size-4 shrink-0 text-destructive" : "size-4 shrink-0 text-warning"}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.titre}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {p.chantiers_vue?.ref} · {p.gravite} · {p.statut}
                  </span>
                </span>
              </Ligne>
            ))
          )}
        </Bloc>
      </div>
    </>
  );
}
