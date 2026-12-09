import { ListChecks } from "lucide-react";
import type { Metadata } from "next";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { FiltresStatut, texteParam } from "@/components/commun/filtre";
import { Pastille, TON_STATUT_TACHE } from "@/components/commun/pastille";
import { Progress } from "@/components/ui/progress";
import { date } from "@/lib/format";
import { exigerAcces } from "@/lib/session";

export const metadata: Metadata = { title: "Tâches" };

const STATUTS = ["À faire", "En cours", "Bloquée", "Terminée"];

export default async function PageTaches({ searchParams }: PageProps<"/taches">) {
  const { supabase, profil } = await exigerAcces("/taches");
  const statut = texteParam((await searchParams).statut);
  const { data } = await supabase
    .from("taches")
    .select("id, titre, zone, statut, avancement, debut, fin, priorite, chantiers_vue(ref, nom), lots(nom), sous_traitants(contacts(societe))")
    .is("archived_at", null)
    .order("fin");
  const toutes = data ?? [];
  const taches = toutes.filter((t) => (statut ? t.statut === statut : t.statut !== "Terminée"));

  return (
    <>
      <EnTetePage
        titre={profil.role === "sous_traitant" ? "Mes tâches" : "Tâches"}
        description="Le changement de statut depuis le terrain arrive en phase 3."
      />
      <div className="mb-4">
        <FiltresStatut
          base="/taches"
          actif={statut}
          options={[
            { valeur: "", libelle: "À traiter", nombre: toutes.filter((t) => t.statut !== "Terminée").length },
            ...STATUTS.map((s) => ({ valeur: s, libelle: s, nombre: toutes.filter((t) => t.statut === s).length })),
          ]}
        />
      </div>
      {taches.length === 0 ? (
        <EtatVide Icone={ListChecks} titre="Aucune tâche" description="Rien à traiter pour ce filtre." />
      ) : (
        <ul className="grid gap-2 lg:grid-cols-2">
          {taches.map((t) => (
            <li key={t.id} className="rounded-xl border bg-card p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{t.titre}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[t.chantiers_vue?.ref, t.lots?.nom, t.zone].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <Pastille ton={TON_STATUT_TACHE[t.statut]}>{t.statut}</Pastille>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <Progress value={t.avancement} className="flex-1" aria-label={`Avancement : ${t.avancement} %`} />
                <span className="chiffres w-10 text-right text-xs text-muted-foreground">{t.avancement} %</span>
              </div>
              <p className="chiffres mt-2 flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
                <span>
                  {date(t.debut)} → {date(t.fin)}
                </span>
                <span>{t.sous_traitants?.contacts?.societe ?? "Équipe interne"}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
