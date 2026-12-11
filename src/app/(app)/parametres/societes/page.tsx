import { Building2, HardHat, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { Pastille } from "@/components/commun/pastille";
import { type FicheSociete, FormulaireSociete } from "@/components/parametres/societes";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { exigerAcces } from "@/lib/session";
import { classesCouleur, REGIMES_TVA_SOCIETE } from "@/lib/societes";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Sociétés" };

const STATUTS_CLOS = ["Vendu", "Abandonné"];

export default async function PageSocietes() {
  const { supabase } = await exigerAcces("/parametres/societes");
  const [societes, operations, chantiers] = await Promise.all([
    supabase
      .from("societes")
      .select(
        "id, nom, nom_court, activite, couleur, statut, forme_juridique, associes, siret, rcs, capital_social, tva_intracom, adresse, regime_tva, assurance_decennale, conditions_paiement, notes",
      )
      .is("archived_at", null)
      .order("ordre")
      .order("nom"),
    supabase.from("operations").select("societe_id, statut").is("archived_at", null),
    supabase.from("chantiers").select("societe_id, statut").is("archived_at", null),
  ]);
  const compter = <T extends { societe_id: string | null }>(lignes: T[] | null, id: string, garder: (l: T) => boolean) =>
    (lignes ?? []).filter((l) => l.societe_id === id && garder(l)).length;

  return (
    <>
      <EnTetePage
        titre="Sociétés du groupe"
        description="Chaque opération, chantier, dépense et facture appartient à une société. Le sélecteur en haut de l'écran filtre toute l'application."
      />
      <div className="grid gap-4">
        {(societes.data ?? []).map((s: FicheSociete) => {
          const couleur = classesCouleur(s.couleur);
          const nbOperations = compter(operations.data, s.id, (o) => !STATUTS_CLOS.includes(o.statut ?? ""));
          const nbChantiers = compter(chantiers.data, s.id, (c) => c.statut !== "Terminé");
          return (
            <Card key={s.id} className="overflow-hidden" data-testid="fiche-societe">
              <div aria-hidden="true" className={cn("h-1.5", couleur.point)} />
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                    <span aria-hidden="true" className={cn("size-3 rounded-full", couleur.point)} />
                    {s.nom}
                    <Pastille ton={s.statut === "À créer" ? "alerte" : "bon"}>{s.statut}</Pastille>
                  </CardTitle>
                  <CardDescription>
                    {[s.activite, s.forme_juridique, s.regime_tva ? REGIMES_TVA_SOCIETE[s.regime_tva as keyof typeof REGIMES_TVA_SOCIETE] : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2 text-sm">
                  <Link href="/immobilier" className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 hover:bg-muted">
                    <Building2 className="size-4 text-muted-foreground" aria-hidden="true" />
                    <span className="chiffres font-medium">{nbOperations}</span> opération{nbOperations > 1 ? "s" : ""} en cours
                  </Link>
                  <Link href="/chantiers" className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 hover:bg-muted">
                    <HardHat className="size-4 text-muted-foreground" aria-hidden="true" />
                    <span className="chiffres font-medium">{nbChantiers}</span> chantier{nbChantiers > 1 ? "s" : ""} actif{nbChantiers > 1 ? "s" : ""}
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                <FormulaireSociete societe={s} />
              </CardContent>
            </Card>
          );
        })}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Plus className="size-4" aria-hidden="true" />
              Ajouter une société
            </CardTitle>
            <CardDescription>Une SPV par opération, une holding, une nouvelle activité…</CardDescription>
          </CardHeader>
          <CardContent>
            <FormulaireSociete />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
