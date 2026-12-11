import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import { Point } from "@/components/commun/point";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { FiltresStatut, texteParam } from "@/components/commun/filtre";
import { Bloc, Ligne } from "@/components/tableaux/commun";
import { PastilleSociete } from "@/components/coque/selecteur-societe";
import { lireAlertes } from "@/lib/alertes";
import { societeDeRef } from "@/lib/perimetre";
import { lireCartographie } from "@/lib/perimetre-serveur";
import { exigerAcces } from "@/lib/session";
import { listerSocietes, lireSocieteActive } from "@/lib/societes-serveur";

export const metadata: Metadata = { title: "Alertes" };

const CATEGORIES = ["Immobilier", "Rénovation", "Chantiers", "Finances", "Sous-traitants", "Système"];

export default async function PageAlertes({ searchParams }: PageProps<"/alertes">) {
  const { supabase } = await exigerAcces("/alertes");
  const statut = texteParam((await searchParams).statut);
  const [toutes, active, carto, societes] = await Promise.all([lireAlertes(supabase), lireSocieteActive(), lireCartographie(), listerSocietes()]);
  const alertes = statut ? toutes.filter((a) => a.categorie === statut || a.gravite === statut) : toutes;
  const options = [
    { valeur: "", libelle: "Toutes", nombre: toutes.length },
    { valeur: "haute", libelle: "Urgentes", nombre: toutes.filter((a) => a.gravite === "haute").length },
    ...CATEGORIES.map((c) => ({ valeur: c, libelle: c, nombre: toutes.filter((a) => a.categorie === c).length })).filter((o) => o.nombre > 0),
  ];
  return (
    <>
      <EnTetePage titre={active ? `Alertes · ${active.nom}` : "Alertes"} description="Règles non respectées, échéances, blocages : recalculées en continu à partir des données et des règles des Paramètres." />
      <div className="mb-4">
        <FiltresStatut base="/alertes" options={options} actif={statut} />
      </div>
      {alertes.length === 0 ? (
        <EtatVide Icone={CircleCheck} titre="Aucune alerte" description="Toutes les règles sont respectées." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          {CATEGORIES.map((categorie) => {
            const liste = alertes.filter((a) => a.categorie === categorie);
            if (liste.length === 0) return null;
            return (
              <Bloc key={categorie} titre={categorie} compteur={liste.length}>
                <ul data-testid={`alertes-${categorie}`}>
                  {liste.map((a) => (
                    <li key={a.cle} data-regle={a.regle}>
                      <Ligne href={a.href}>
                        <Point className={a.gravite === "haute" ? "text-destructive" : "text-warning"} />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{a.titre}</span>
                          <span className="block text-xs text-muted-foreground">{a.detail}</span>
                        </span>
                        {!active && societeDeRef(carto, societes, a.objetRef) && <PastilleSociete societe={societeDeRef(carto, societes, a.objetRef)} className="shrink-0" />}
                      </Ligne>
                    </li>
                  ))}
                </ul>
              </Bloc>
            );
          })}
        </div>
      )}
    </>
  );
}
