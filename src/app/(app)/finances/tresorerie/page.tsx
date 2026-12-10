import { ArrowDownLeft, ArrowUpRight, Landmark } from "lucide-react";
import type { Metadata } from "next";
import { Point } from "@/components/commun/point";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Pastille } from "@/components/commun/pastille";
import { PastilleSociete, PointSociete } from "@/components/coque/selecteur-societe";
import { ActionsMouvement, FormulaireCompte, FormulaireMouvement, FormulaireSolde } from "@/components/finances/argent";
import { CourbeTresorerie } from "@/components/finances/courbe-tresorerie";
import { Bloc } from "@/components/tableaux/commun";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { date, euros, plusJours } from "@/lib/format";
import { exigerAcces } from "@/lib/session";
import { lireSocieteActive, listerSocietes } from "@/lib/societes-serveur";
import { lireTresorerie } from "@/lib/tresorerie-serveur";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Trésorerie" };

const SIGNE = (m: number) => (m > 0 ? `+${euros(m)}` : `−${euros(-m)}`);

export default async function PageTresorerie() {
  const { supabase } = await exigerAcces("/finances/tresorerie");
  const [toutes, active] = await Promise.all([listerSocietes(), lireSocieteActive()]);
  const { societes, aujourdhui, horizon, seuil, actualiser } = await lireTresorerie(supabase, active ? [active] : toutes);
  const fin = plusJours(aujourdhui, horizon);
  const options = toutes.map((s) => ({ id: s.id, nom: s.nom }));
  const prochains = societes
    .flatMap((t) => t.mouvements.map((m) => ({ ...m, societe: t.societe })))
    .filter((m) => m.date <= fin)
    .sort((a, b) => a.date.localeCompare(b.date) || a.montant - b.montant);

  return (
    <>
      <EnTetePage
        titre={active ? `Trésorerie · ${active.nom}` : "Trésorerie"}
        description={`Solde de chaque compte et ce qui entre et sort dans les ${horizon} prochains jours. Les sociétés ne se compensent jamais : chacune a son solde et sa courbe.`}
      />

      {societes.length === 0 ? (
        <EtatVide
          Icone={Landmark}
          titre="Aucun compte bancaire"
          description="Ajoutez le compte courant de chaque société puis saisissez son solde : la projection se calcule toute seule."
        />
      ) : (
        <>
          <ul className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4" aria-label="Solde par société">
            {societes.map((t) => {
              const bas = t.projection.plusBas;
              const tonBas = bas.solde < 0 ? "danger" : seuil !== null && bas.solde < seuil ? "alerte" : "bon";
              return (
                <li key={t.societe.id}>
                  <Card className="h-full gap-2 px-4 py-4" data-testid="carte-tresorerie">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                        <PointSociete couleur={t.societe.couleur} />
                        <span className="truncate">{t.societe.nom}</span>
                      </h2>
                      {t.aActualiser && (
                        <Pastille ton="alerte" className="shrink-0">
                          À actualiser
                        </Pastille>
                      )}
                    </div>
                    <p className="chiffres text-2xl font-semibold tracking-tight">{euros(t.solde)}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.comptes.length === 0
                        ? "Aucun compte : seulement les mouvements prévus"
                        : `${t.comptes.length} compte${t.comptes.length > 1 ? "s" : ""} · solde le plus ancien : ${t.plusAncien ? date(t.plusAncien) : "jamais saisi"}`}
                    </p>
                    <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t pt-2 text-xs">
                      <dt className="text-muted-foreground">Dans {horizon} jours</dt>
                      <dd className="chiffres text-right font-medium">{euros(t.projection.soldeFinal)}</dd>
                      <dt className="text-muted-foreground">Point le plus bas</dt>
                      <dd
                        className={cn(
                          "chiffres text-right font-medium",
                          tonBas === "danger" && "text-destructive",
                          tonBas === "alerte" && "text-warning-foreground dark:text-warning",
                        )}
                      >
                        {tonBas !== "bon" && (
                          <>
                            <Point className="mr-1 size-3.5 align-[-2px]" />
                            <span className="sr-only">Sous le seuil : </span>
                          </>
                        )}
                        {euros(bas.solde)} · {date(bas.date).slice(0, 5)}
                      </dd>
                      <dt className="flex items-center gap-1 text-muted-foreground">
                        <ArrowDownLeft className="size-3.5" aria-hidden="true" /> Entrées
                      </dt>
                      <dd className="chiffres text-right">{euros(t.projection.entrees)}</dd>
                      <dt className="flex items-center gap-1 text-muted-foreground">
                        <ArrowUpRight className="size-3.5" aria-hidden="true" /> Sorties
                      </dt>
                      <dd className="chiffres text-right">{euros(t.projection.sorties)}</dd>
                    </dl>
                  </Card>
                </li>
              );
            })}
          </ul>

          <Bloc titre={`Solde prévu sur ${horizon} jours`} className="mb-4">
            <div className="px-4">
              <CourbeTresorerie
                seuil={seuil}
                series={societes.map((t) => ({ id: t.societe.id, nom: t.societe.nom, couleur: t.societe.couleur, points: t.projection.points }))}
              />
            </div>
          </Bloc>

          <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
            <Bloc titre="Entrées et sorties prévues" compteur={prochains.length}>
              {prochains.length === 0 ? (
                <p className="px-4 text-sm text-muted-foreground">Rien de prévu d&apos;ici le {date(fin)}.</p>
              ) : (
                <div className="px-2 sm:px-4">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Mouvement</TableHead>
                        <TableHead className="text-right">Montant</TableHead>
                        <TableHead className="w-20">
                          <span className="sr-only">Actions</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {prochains.map((m, i) => (
                        <TableRow key={m.id ?? `${m.source}-${m.date}-${i}`}>
                          <TableCell className="chiffres align-top whitespace-nowrap">
                            {m.date < aujourdhui ? (
                              <Pastille ton="danger">En retard</Pastille>
                            ) : (
                              date(m.date).slice(0, 5)
                            )}
                          </TableCell>
                          <TableCell className="min-w-0 align-top whitespace-normal">
                            <span className="block">{m.libelle}</span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                              {!active && <PastilleSociete societe={m.societe} />}
                              {m.source === "Saisi" ? "Saisi à la main" : `Calculé : ${m.source.toLowerCase()}`}
                            </span>
                          </TableCell>
                          <TableCell className={cn("chiffres text-right align-top font-medium whitespace-nowrap", m.montant > 0 && "text-success")}>
                            {SIGNE(m.montant)}
                          </TableCell>
                          <TableCell className="align-top">{m.id && <ActionsMouvement id={m.id} libelle={m.libelle} />}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </Bloc>

            <div className="grid content-start gap-4">
              <Bloc titre="Comptes bancaires">
                <ul className="grid gap-4 px-4">
                  {societes.flatMap((t) =>
                    t.comptes.map((c) => {
                      const ancien = !c.date_solde || c.date_solde < plusJours(aujourdhui, -actualiser);
                      return (
                        <li key={c.id} className="grid gap-2 border-b pb-4 last:border-b-0 last:pb-0" data-testid="compte-bancaire">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="min-w-0 text-sm">
                              <span className="font-medium">{c.nom}</span>
                              <span className="text-muted-foreground">
                                {" "}
                                · {t.societe.nom_court ?? t.societe.nom}
                                {c.banque ? ` · ${c.banque}` : ""}
                                {c.fin_iban ? ` · ••${c.fin_iban}` : ""}
                              </span>
                            </p>
                            <p className="chiffres text-sm font-semibold">
                              {euros(c.solde)}
                              <span className={cn("ml-1.5 text-xs font-normal", ancien ? "text-warning-foreground dark:text-warning" : "text-muted-foreground")}>
                                {c.date_solde ? `au ${date(c.date_solde)}` : "jamais saisi"}
                              </span>
                            </p>
                          </div>
                          <FormulaireSolde compteId={c.id} nomCompte={`${c.nom} (${t.societe.nom})`} aujourdhui={aujourdhui} />
                        </li>
                      );
                    }),
                  )}
                </ul>
              </Bloc>
              <Bloc titre="Ajouter une entrée ou une sortie prévue">
                <div className="px-4">
                  <FormulaireMouvement societes={options} societeParDefaut={active?.id ?? null} aujourdhui={aujourdhui} />
                </div>
              </Bloc>
            </div>
          </div>
        </>
      )}

      <Bloc titre="Ajouter un compte bancaire" className="mt-4">
        <div className="px-4">
          <FormulaireCompte societes={options} societeParDefaut={active?.id ?? null} />
        </div>
      </Bloc>
    </>
  );
}
