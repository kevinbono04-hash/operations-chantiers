"use client";

import { Check, CircleHelp, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { type ChampsOperation, modifierOperation } from "@/app/actions/operations";
import { Point } from "@/components/commun/point";
import { ChampNombre, Curseur, SelectNatif } from "@/components/commun/champs";
import { Pastille } from "@/components/commun/pastille";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { calculerHypotheses, coutFinancement } from "@/lib/calculs/operation";
import { evaluerRegles, type Regle, type SeuilsOperation } from "@/lib/calculs/regles";
import { euros, nombre, pourcent } from "@/lib/format";
import { cn } from "@/lib/utils";

export type ValeursCalcul = {
  prix_demande: number | null;
  offre_cible: number | null;
  surface_m2: number | null;
  frais_notaire: number | null;
  frais_notaire_pct: number | null;
  travaux: number | null;
  financement: number | null;
  financement_calcule: boolean;
  montant_emprunte: number | null;
  taux_credit_annuel: number | null;
  frais_financement: number | null;
  portage: number | null;
  revente_fai: number | null;
  frais_vente: number | null;
  frais_vente_pct: number | null;
  duree_mois: number | null;
  apport: number | null;
  mode_revente: "global" | "lots";
  regime_tva: "marge" | "prix_total";
};

type Lot = { prix_vente_fai: number | null; frais_vente: number | null };

function Bloc({ titre, children, className }: { titre: string; children: React.ReactNode; className?: string }) {
  return (
    <Card className={cn("gap-4 p-4 sm:p-5", className)}>
      <h2 className="text-sm font-semibold">{titre}</h2>
      {children}
    </Card>
  );
}

function Ligne({ libelle, valeur, fort, discret }: { libelle: string; valeur: React.ReactNode; fort?: boolean; discret?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3 py-1 text-sm", discret && "text-muted-foreground")}>
      <dt>{libelle}</dt>
      <dd className={cn("chiffres text-right", fort && "text-base font-semibold")}>{valeur}</dd>
    </div>
  );
}

function PastilleRegle({ regle }: { regle: Regle }) {
  const valeur = regle.cle === "immo_marge_min" ? pourcent(regle.seuil, 0) : regle.cle === "immo_duree_max_mois" ? `${nombre(regle.seuil)} mois` : euros(regle.seuil);
  const texte = `${regle.libelle} ${regle.sens === "min" ? "≥" : "≤"} ${valeur}`;
  if (regle.etat === "inconnu")
    return (
      <Pastille ton="discret">
        <CircleHelp className="size-3" aria-hidden="true" /> {texte}
      </Pastille>
    );
  return (
    <Pastille ton={regle.etat === "ok" ? "bon" : "danger"}>
      {regle.etat === "ok" ? <Check className="size-3" aria-hidden="true" /> : <Point className="size-3" />}
      {texte}
      <span className="sr-only">{regle.etat === "ok" ? " : respecté" : " : non respecté"}</span>
    </Pastille>
  );
}

/** Bornes d'un curseur autour d'une valeur de référence, arrondies au millier. */
function bornes(reference: number, basPct: number, hautPct: number) {
  const arrondi = (v: number) => Math.round(v / 1000) * 1000;
  return { min: arrondi(reference * basPct), max: Math.max(arrondi(reference * hautPct), arrondi(reference * basPct) + 1000) };
}

export function Calculateur({
  operationId,
  initial,
  lots,
  tvaTauxPct,
  seuils,
  modifiable,
  nouvelle,
  editeurLots,
}: {
  operationId: string;
  initial: ValeursCalcul;
  lots: Lot[];
  tvaTauxPct: number | null;
  seuils: SeuilsOperation;
  modifiable: boolean;
  nouvelle?: boolean;
  editeurLots?: React.ReactNode;
}) {
  const router = useRouter();
  const [v, setV] = useState<ValeursCalcul>(initial);
  const [base, setBase] = useState<ValeursCalcul>(initial);
  const [enCours, demarrer] = useTransition();
  const maj = <K extends keyof ValeursCalcul>(cle: K, valeur: ValeursCalcul[K]) => setV((p) => ({ ...p, [cle]: valeur }));

  const r = useMemo(
    () =>
      calculerHypotheses(
        {
          prixDemande: v.prix_demande,
          offreCible: v.offre_cible,
          surfaceM2: v.surface_m2,
          fraisNotaire: v.frais_notaire,
          fraisNotairePct: v.frais_notaire_pct,
          travaux: v.travaux,
          financement: v.financement,
          financementCalcule: v.financement_calcule,
          montantEmprunte: v.montant_emprunte,
          tauxCreditAnnuel: v.taux_credit_annuel,
          fraisFinancement: v.frais_financement,
          dureeMois: v.duree_mois,
          portage: v.portage,
          modeRevente: v.mode_revente,
          reventeFai: v.revente_fai,
          fraisVente: v.frais_vente,
          fraisVentePct: v.frais_vente_pct,
          lots: lots.map((l) => ({ prixVenteFai: l.prix_vente_fai, fraisVente: l.frais_vente })),
          apport: v.apport,
          regimeTva: v.regime_tva,
        },
        tvaTauxPct,
      ),
    [v, lots, tvaTauxPct],
  );
  const regles = evaluerRegles(r, v.duree_mois, seuils);

  const modifications = useMemo(() => {
    const champs: Record<string, unknown> = {};
    for (const cle of Object.keys(v) as (keyof ValeursCalcul)[]) if (v[cle] !== base[cle]) champs[cle] = v[cle];
    return champs as ChampsOperation;
  }, [v, base]);
  const aEnregistrer = Object.keys(modifications).length > 0;

  // Prévient avant de quitter la page avec des chiffres non enregistrés.
  useEffect(() => {
    if (!aEnregistrer) return;
    const avertir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avertir);
    return () => window.removeEventListener("beforeunload", avertir);
  }, [aEnregistrer]);

  function enregistrer() {
    demarrer(async () => {
      const res = await modifierOperation(operationId, modifications);
      if (res.ok) {
        setBase(v);
        toast.success(res.message);
        router.refresh();
      } else toast.error(res.message);
    });
  }

  const refAchat = v.prix_demande ?? v.offre_cible;
  const curseurOffre = refAchat ? bornes(refAchat, 0.6, 1.05) : null;
  const refRevente = v.revente_fai ?? (refAchat ? refAchat * 1.4 : null);
  const curseurRevente = refRevente ? bornes(refRevente, 0.7, 1.3) : null;
  const financementAuto = coutFinancement(v.montant_emprunte, v.taux_credit_annuel, v.duree_mois, v.frais_financement);
  const sansRevente = r.retenues.reventeFai === null;
  const ton = (marge: number | null) =>
    marge === null || seuils.margeMinPct === null ? "discret" : marge < seuils.margeMinPct ? "danger" : "bon";

  const resultats = (
    <>
      <dl>
        <Ligne libelle="Prix d'achat retenu" valeur={euros(r.prixAchat)} discret />
        <Ligne libelle="Coût total" valeur={euros(r.coutTotal)} />
        <Ligne libelle="Revente nette" valeur={euros(r.reventeNette)} />
        <div className="my-2 border-t" />
        <Ligne libelle="Bénéfice (sans TVA)" valeur={<span data-testid="benefice">{euros(r.benefice)}</span>} fort />
        <Ligne
          libelle="Marge"
          valeur={
            <Pastille ton={ton(r.margePct)} className="chiffres text-sm">
              <span data-testid="marge">{pourcent(r.margePct)}</span>
            </Pastille>
          }
        />
        <div className="my-2 border-t" />
        <Ligne libelle={`TVA due (${v.regime_tva === "marge" ? "sur marge" : "sur prix total"})`} valeur={euros(r.tvaDue)} discret />
        <Ligne libelle="Bénéfice avec TVA" valeur={euros(r.beneficeAvecTva)} />
        <Ligne
          libelle="Marge avec TVA"
          valeur={
            <Pastille ton="neutre" className="chiffres">
              {pourcent(r.margeAvecTvaPct)}
            </Pastille>
          }
        />
        <div className="my-2 border-t" />
        <Ligne libelle="Prix au m² (demandé)" valeur={euros(r.prixM2)} discret />
        <Ligne libelle="Capital nécessaire" valeur={euros(r.capitalNecessaire)} discret />
      </dl>
      {sansRevente && (
        <p className="rounded-lg bg-primary/8 p-3 text-sm text-primary">
          Saisissez la <a href="#calc-revente" className="font-medium underline">revente estimée</a> : la marge s&apos;affiche aussitôt.
        </p>
      )}
      {regles.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Règles de gestion (Paramètres)">
          {regles.map((g) => (
            <PastilleRegle key={g.cle} regle={g} />
          ))}
        </div>
      )}
    </>
  );

  return (
    <div className="grid gap-4 pb-24 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:pb-0">
      <div className="grid gap-4">
        {nouvelle && (
          <p role="status" className="rounded-xl border border-success/30 bg-success/8 p-3 text-sm">
            Opération créée. Étape suivante : la <strong>revente estimée</strong>, puis l&apos;offre et les travaux. Chaque chiffre
            met la marge à jour en direct.
          </p>
        )}
        <fieldset disabled={!modifiable} className="contents">
          <Bloc titre="Acquisition">
            <div className="grid gap-4 sm:grid-cols-2">
              <ChampNombre libelle="Prix demandé" unite="€" valeur={v.prix_demande} onValeur={(x) => maj("prix_demande", x)} />
              <ChampNombre libelle="Surface" unite="m²" valeur={v.surface_m2} onValeur={(x) => maj("surface_m2", x)} />
              <div className="sm:col-span-2">
                <ChampNombre
                  libelle="Offre cible"
                  unite="€"
                  valeur={v.offre_cible}
                  onValeur={(x) => maj("offre_cible", x)}
                  placeholder={v.prix_demande ? `${nombre(v.prix_demande)} (prix demandé)` : undefined}
                  aide="Vide : le calcul prend le prix demandé."
                />
                {curseurOffre && (
                  <Curseur
                    libelle="Curseur de l'offre cible"
                    valeur={v.offre_cible ?? refAchat ?? curseurOffre.min}
                    min={curseurOffre.min}
                    max={curseurOffre.max}
                    pas={1000}
                    onValeur={(x) => maj("offre_cible", x)}
                    disabled={!modifiable}
                  />
                )}
              </div>
              <ChampNombre
                libelle="Frais de notaire"
                unite="%"
                valeur={v.frais_notaire_pct}
                onValeur={(x) => maj("frais_notaire_pct", x)}
                aide={v.frais_notaire === null ? `= ${euros(r.retenues.fraisNotaire)} du prix d'achat` : "Ignoré : un montant est saisi."}
              />
              <ChampNombre
                libelle="ou montant des frais de notaire"
                unite="€"
                valeur={v.frais_notaire}
                onValeur={(x) => maj("frais_notaire", x)}
                aide="Un montant saisi remplace le %."
              />
            </div>
          </Bloc>

          <Bloc titre="Travaux et portage">
            <div className="grid gap-4 sm:grid-cols-2">
              <ChampNombre libelle="Travaux (TTC)" unite="€" valeur={v.travaux} onValeur={(x) => maj("travaux", x)} />
              <ChampNombre
                libelle="Portage et autres frais"
                unite="€"
                valeur={v.portage}
                onValeur={(x) => maj("portage", x)}
                aide="Charges, taxe foncière, assurance…"
              />
              <div className="sm:col-span-2">
                <ChampNombre libelle="Durée de portage" unite="mois" valeur={v.duree_mois} onValeur={(x) => maj("duree_mois", x)} />
                <Curseur
                  libelle="Curseur de la durée de portage"
                  valeur={v.duree_mois ?? 0}
                  min={0}
                  max={36}
                  pas={1}
                  onValeur={(x) => maj("duree_mois", x)}
                  disabled={!modifiable}
                />
              </div>
            </div>
          </Bloc>

          <Bloc titre="Financement">
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>
                <span className="font-medium">Calculer le coût du crédit</span>
                <span className="block text-xs text-muted-foreground">Montant × taux annuel × durée, plus les frais. Suit la durée de portage.</span>
              </span>
              <Switch checked={v.financement_calcule} onCheckedChange={(c) => maj("financement_calcule", c)} aria-label="Calculer le coût du crédit" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <ChampNombre
                libelle="Montant emprunté"
                unite="€"
                valeur={v.montant_emprunte}
                onValeur={(x) => maj("montant_emprunte", x)}
                aide="Sert aussi au capital nécessaire."
              />
              {v.financement_calcule ? (
                <>
                  <ChampNombre
                    libelle="Taux annuel"
                    unite="%"
                    valeur={v.taux_credit_annuel}
                    onValeur={(x) => maj("taux_credit_annuel", x)}
                    aide={v.taux_credit_annuel === null ? "À renseigner (ou dans Paramètres, par défaut)." : undefined}
                  />
                  <ChampNombre
                    libelle="Frais de dossier, garantie, courtage"
                    unite="€"
                    valeur={v.frais_financement}
                    onValeur={(x) => maj("frais_financement", x)}
                  />
                  <div className="flex flex-col justify-end text-sm">
                    <span className="text-muted-foreground">Coût du financement</span>
                    <span className="chiffres text-base font-semibold">{euros(financementAuto)}</span>
                  </div>
                </>
              ) : (
                <ChampNombre libelle="Coût du financement" unite="€" valeur={v.financement} onValeur={(x) => maj("financement", x)} />
              )}
              <ChampNombre libelle="Apport" unite="€" valeur={v.apport} onValeur={(x) => maj("apport", x)} aide="Vide : coût total − montant emprunté." />
            </div>
          </Bloc>

          <Bloc titre="Revente">
            <div role="radiogroup" aria-label="Mode de revente" className="inline-flex w-fit rounded-lg border bg-muted p-0.5">
              {(
                [
                  ["global", "Un prix global"],
                  ["lots", "Par lots (division)"],
                ] as const
              ).map(([mode, libelle]) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={v.mode_revente === mode}
                  onClick={() => maj("mode_revente", mode)}
                  className={cn(
                    "h-9 rounded-md px-3 text-sm font-medium",
                    v.mode_revente === mode ? "bg-background shadow-sm" : "text-muted-foreground",
                  )}
                >
                  {libelle}
                </button>
              ))}
            </div>
            {v.mode_revente === "global" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <ChampNombre
                    id="calc-revente"
                    libelle="Revente FAI estimée"
                    unite="€"
                    valeur={v.revente_fai}
                    onValeur={(x) => maj("revente_fai", x)}
                  />
                  {curseurRevente && (
                    <Curseur
                      libelle="Curseur de la revente"
                      valeur={v.revente_fai ?? refRevente ?? curseurRevente.min}
                      min={curseurRevente.min}
                      max={curseurRevente.max}
                      pas={1000}
                      onValeur={(x) => maj("revente_fai", x)}
                      disabled={!modifiable}
                    />
                  )}
                </div>
                <ChampNombre
                  libelle="Frais de vente"
                  unite="%"
                  valeur={v.frais_vente_pct}
                  onValeur={(x) => maj("frais_vente_pct", x)}
                  aide={v.frais_vente === null ? `= ${euros(r.retenues.fraisVente)} de la revente` : "Ignoré : un montant est saisi."}
                />
                <ChampNombre libelle="ou montant des frais de vente" unite="€" valeur={v.frais_vente} onValeur={(x) => maj("frais_vente", x)} />
              </div>
            ) : (
              <div className="grid gap-4">
                <p className="text-sm text-muted-foreground">
                  Revente = somme des lots : <strong className="chiffres text-foreground">{euros(r.retenues.reventeFai)}</strong>, frais de vente{" "}
                  <span className="chiffres">{euros(r.retenues.fraisVente)}</span>.
                </p>
                {editeurLots}
                <ChampNombre
                  className="sm:max-w-60"
                  libelle="Frais de vente des lots"
                  unite="%"
                  valeur={v.frais_vente_pct}
                  onValeur={(x) => maj("frais_vente_pct", x)}
                  aide="Pour les lots sans montant de frais."
                />
              </div>
            )}
          </Bloc>
        </fieldset>
      </div>

      <div className="lg:sticky lg:top-20">
        <Card className="gap-3 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Résultat en direct</h2>
            <SelectNatif
              aria-label="Régime de TVA pour la lecture avec TVA"
              value={v.regime_tva}
              disabled={!modifiable}
              onChange={(e) => maj("regime_tva", e.target.value === "prix_total" ? "prix_total" : "marge")}
              className="w-40 [&_select]:h-9 [&_select]:text-xs"
            >
              <option value="marge">TVA sur marge</option>
              <option value="prix_total">TVA sur prix total</option>
            </SelectNatif>
          </div>
          {resultats}
          {modifiable && (
            <Button onClick={enregistrer} disabled={!aEnregistrer || enCours} className="hidden h-10 gap-2 lg:flex">
              <Save className="size-4" aria-hidden="true" />
              {enCours ? "Enregistrement…" : aEnregistrer ? "Enregistrer" : "Enregistré"}
            </Button>
          )}
        </Card>
      </div>

      {/* Téléphone : le résultat reste visible pendant la saisie, au-dessus des onglets. */}
      <div className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 rounded-xl border bg-background/95 p-2.5 pl-4 shadow-lg backdrop-blur lg:hidden">
        <div className="chiffres min-w-0 flex-1 text-sm">
          <span className="text-muted-foreground">Bénéfice </span>
          <strong>{euros(r.benefice)}</strong>
          <Pastille ton={ton(r.margePct)} className="ml-2">
            {pourcent(r.margePct)}
          </Pastille>
        </div>
        {modifiable && (
          <Button onClick={enregistrer} disabled={!aEnregistrer || enCours} className="h-10">
            {aEnregistrer ? "Enregistrer" : "Enregistré"}
          </Button>
        )}
      </div>
    </div>
  );
}
