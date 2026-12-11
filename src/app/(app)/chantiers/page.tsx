import { HardHat, MapPin, Plus } from "lucide-react";
import type { Metadata } from "next";
import { BoutonExport } from "@/components/commun/bouton-export";
import Link from "next/link";
import { BarreAvancement } from "@/components/commun/barre-avancement";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Filtre, texteParam } from "@/components/commun/filtre";
import { Pastille, TON_STATUT_CHANTIER } from "@/components/commun/pastille";
import { lienItineraire } from "@/components/tableaux/execution";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { avertissementSimultanes } from "@/lib/chantiers";
import { lireParametres } from "@/lib/parametres";
import { date, euros, pourcent } from "@/lib/format";
import { exigerAcces } from "@/lib/session";
import type { Societe } from "@/lib/societes";
import { conditionChantiersSociete, lireSocieteActive, societesParId } from "@/lib/societes-serveur";
import { PastilleSociete } from "@/components/coque/selecteur-societe";

export const metadata: Metadata = { title: "Chantiers" };

export default async function PageChantiers({ searchParams }: PageProps<"/chantiers">) {
  const { supabase, profil } = await exigerAcces("/chantiers");
  const q = texteParam((await searchParams).q);
  const avecSocietes = profil.role === "direction" || profil.role === "developpement";
  const [societeActive, societes] = avecSocietes ? await Promise.all([lireSocieteActive(), societesParId()]) : [null, new Map<string, Societe>()];
  let requete = supabase
    .from("chantiers_vue")
    .select(
      "id, ref, nom, adresse, ville, latitude, longitude, statut, date_debut, date_fin_prevue, budget, depense_ht, engage_ht, reste_budget, devis_ht, reste_a_encaisser, avancement_reel, avancement_prevu, jours_retard, nb_problemes_ouverts, operation_id, societe_id",
    )
    .is("archived_at", null)
    .order("ref");
  if (societeActive) requete = requete.or(await conditionChantiersSociete(supabase, societeActive.id));
  const { data } = await requete;
  const r = q.toLowerCase();
  const chantiers = (data ?? []).filter((c) => !r || [c.ref, c.nom, c.adresse, c.ville].some((v) => v?.toLowerCase().includes(r)));
  const lectureSeule = profil.role === "developpement";
  const direction = profil.role === "direction";
  const enCours = (data ?? []).filter((c) => c.statut === "En cours").length;
  const avertissement = direction ? avertissementSimultanes(enCours, (await lireParametres()).valeur("chantiers_simultanes_max")) : null;

  return (
    <>
      <EnTetePage
        titre="Chantiers"
        description={
          lectureSeule
            ? "Lecture seule : avancement et planning, sans les montants."
            : profil.role === "execution"
              ? "Vos chantiers (responsable ou membre de l'équipe)."
              : `${chantiers.length} chantier(s)${societeActive ? ` · ${societeActive.nom}` : ""}`
        }
        actions={
          <>
            <Filtre q={q} placeholder="Réf., nom, adresse…" action="/chantiers" />
            <BoutonExport href="/exports/chantiers" />
            {direction && (
              <Button asChild className="h-11 gap-1.5 lg:h-9">
                <Link href="/chantiers/nouveau">
                  <Plus className="size-4" aria-hidden="true" /> Nouveau chantier
                </Link>
              </Button>
            )}
          </>
        }
      />
      {avertissement && (
        <p role="status" className="mb-4 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
          {avertissement} Règle modifiable dans Paramètres.
        </p>
      )}
      {chantiers.length === 0 ? (
        <EtatVide Icone={HardHat} titre="Aucun chantier" description="Aucun chantier ne correspond à cette recherche." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {chantiers.map((c) => (
            <Card key={c.id} className="relative gap-3 px-4 py-4 transition-colors hover:border-primary/40">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    {c.ref} · {c.operation_id ? "Opération interne" : "Client"}
                    {c.societe_id && societes.get(c.societe_id) && <PastilleSociete societe={societes.get(c.societe_id)} />}
                  </p>
                  <h2 className="truncate font-semibold">
                    <Link href={`/chantiers/${c.ref}`} className="after:absolute after:inset-0 hover:underline">
                      {c.nom}
                    </Link>
                  </h2>
                  <a
                    href={lienItineraire(c.adresse, c.ville, c.latitude, c.longitude)}
                    target="_blank"
                    rel="noreferrer"
                    className="relative z-10 flex min-h-8 items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
                  >
                    <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{[c.adresse, c.ville].filter(Boolean).join(", ")}</span>
                  </a>
                </div>
                <Pastille ton={TON_STATUT_CHANTIER[c.statut]}>{c.statut}</Pastille>
              </div>
              <div className="space-y-1.5">
                <BarreAvancement reel={c.avancement_reel} prevu={c.avancement_prevu} libelle={`Avancement ${c.ref}`} />
                <p className="chiffres flex justify-between text-xs text-muted-foreground">
                  <span>
                    {pourcent(c.avancement_reel, 0)} réalisé · {pourcent(c.avancement_prevu, 0)} prévu
                  </span>
                  <span>
                    {date(c.date_debut)} → {date(c.date_fin_prevue)}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(c.jours_retard ?? 0) > 0 ? (
                  <Pastille ton="alerte">{c.jours_retard} j de retard estimés</Pastille>
                ) : (
                  <Pastille ton="bon">Dans les temps</Pastille>
                )}
                {(c.nb_problemes_ouverts ?? 0) > 0 && <Pastille ton="danger">{c.nb_problemes_ouverts} problème(s)</Pastille>}
                {c.reste_budget !== null && c.reste_budget < 0 && <Pastille ton="danger">Budget dépassé</Pastille>}
              </div>
              {c.budget !== null && (
                <dl className="chiffres grid grid-cols-3 gap-2 border-t pt-3 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Budget</dt>
                    <dd className="font-medium">{euros(c.budget)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Dépensé + engagé</dt>
                    <dd className="font-medium">{euros((c.depense_ht ?? 0) + (c.engage_ht ?? 0))}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Reste</dt>
                    <dd className={c.reste_budget !== null && c.reste_budget < 0 ? "font-semibold text-destructive" : "font-medium"}>
                      {euros(c.reste_budget)}
                    </dd>
                  </div>
                  {c.devis_ht !== null && (
                    <>
                      <div>
                        <dt className="text-muted-foreground">Devis HT</dt>
                        <dd className="font-medium">{euros(c.devis_ht)}</dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-muted-foreground">Reste à encaisser</dt>
                        <dd className="font-medium">{euros(c.reste_a_encaisser)}</dd>
                      </div>
                    </>
                  )}
                </dl>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
