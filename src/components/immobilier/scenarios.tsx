"use client";

import { ArrowDownToLine, Calculator, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { appliquerScenario, creerScenarios, modifierScenario } from "@/app/actions/operations";
import { ChampNombre } from "@/components/commun/champs";
import { EtatVide } from "@/components/commun/etat-vide";
import { Pastille } from "@/components/commun/pastille";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { evaluerRegles, type SeuilsOperation } from "@/lib/calculs/regles";
import { calculerScenario, type ValeursScenario } from "@/lib/calculs/scenarios";
import { euros, pourcent } from "@/lib/format";
import { cn } from "@/lib/utils";

export type Scenario = {
  id: string;
  nom: string;
  prix_achat: number | null;
  frais_notaire: number | null;
  travaux: number | null;
  financement: number | null;
  portage: number | null;
  revente_fai: number | null;
  frais_vente: number | null;
  duree_mois: number | null;
};

type Champ = Exclude<keyof Scenario, "id" | "nom">;
const CHAMPS: { cle: Champ; libelle: string; unite: string }[] = [
  { cle: "prix_achat", libelle: "Prix d'achat", unite: "€" },
  { cle: "frais_notaire", libelle: "Frais de notaire", unite: "€" },
  { cle: "travaux", libelle: "Travaux (TTC)", unite: "€" },
  { cle: "financement", libelle: "Financement", unite: "€" },
  { cle: "portage", libelle: "Portage", unite: "€" },
  { cle: "revente_fai", libelle: "Revente FAI", unite: "€" },
  { cle: "frais_vente", libelle: "Frais de vente", unite: "€" },
  { cle: "duree_mois", libelle: "Durée", unite: "mois" },
];

const TON_SCENARIO: Record<string, "alerte" | "info" | "bon"> = { Prudent: "alerte", Cible: "info", Optimiste: "bon" };

function versValeurs(s: Scenario): ValeursScenario {
  return {
    prixAchat: s.prix_achat,
    fraisNotaire: s.frais_notaire,
    travaux: s.travaux,
    financement: s.financement,
    portage: s.portage,
    reventeFai: s.revente_fai,
    fraisVente: s.frais_vente,
    dureeMois: s.duree_mois,
  };
}

function CarteScenario({
  scenario,
  contexte,
  tvaTauxPct,
  seuils,
  modifiable,
  onReporter,
}: {
  scenario: Scenario;
  contexte: { regimeTva: "marge" | "prix_total"; apport: number | null; montantEmprunte: number | null };
  tvaTauxPct: number | null;
  seuils: SeuilsOperation;
  modifiable: boolean;
  onReporter: () => void;
}) {
  const router = useRouter();
  const [s, setS] = useState(scenario);
  const [, demarrer] = useTransition();
  const r = calculerScenario(versValeurs(s), contexte, tvaTauxPct);
  const regles = evaluerRegles(r, s.duree_mois, seuils);
  const ton = (m: number | null) => (m === null || seuils.margeMinPct === null ? "discret" : m < seuils.margeMinPct ? "danger" : "bon");

  const enregistrer = (cle: Champ) => {
    if (s[cle] === scenario[cle]) return;
    demarrer(async () => {
      const res = await modifierScenario(s.id, { [cle]: s[cle] });
      if (!res.ok) toast.error(res.message);
      router.refresh();
    });
  };

  return (
    <Card className="w-[85%] shrink-0 snap-center gap-3 p-4 md:w-auto" aria-labelledby={`scenario-${s.id}`}>
      <div className="flex items-center justify-between">
        <h3 id={`scenario-${s.id}`} className="font-semibold">
          {s.nom}
        </h3>
        <Pastille ton={TON_SCENARIO[s.nom] ?? "neutre"}>{s.nom === "Cible" ? "Hypothèse centrale" : s.nom === "Prudent" ? "Si tout dérape" : "Si tout va bien"}</Pastille>
      </div>
      <dl className="chiffres grid grid-cols-2 gap-x-3 gap-y-1 rounded-lg bg-muted/50 p-3 text-sm">
        <dt className="text-muted-foreground">Coût total</dt>
        <dd className="text-right">{euros(r.coutTotal)}</dd>
        <dt className="text-muted-foreground">Bénéfice</dt>
        <dd className="text-right font-semibold">{euros(r.benefice)}</dd>
        <dt className="text-muted-foreground">Marge</dt>
        <dd className="text-right">
          <Pastille ton={ton(r.margePct)}>{pourcent(r.margePct)}</Pastille>
        </dd>
        <dt className="text-muted-foreground">Avec TVA</dt>
        <dd className="text-right">
          {euros(r.beneficeAvecTva)} · {pourcent(r.margeAvecTvaPct)}
        </dd>
      </dl>
      <div className="flex flex-wrap gap-1">
        {regles.map((g) => (
          <Pastille key={g.cle} ton={g.etat === "ok" ? "bon" : g.etat === "alerte" ? "danger" : "discret"}>
            {g.libelle} {g.etat === "ok" ? "✓" : g.etat === "alerte" ? "✗" : "?"}
          </Pastille>
        ))}
      </div>
      <fieldset disabled={!modifiable} className="grid gap-3">
        {CHAMPS.map((c) => (
          <ChampNombre
            key={c.cle}
            libelle={c.libelle}
            unite={c.unite}
            valeur={s[c.cle]}
            onValeur={(x) => setS((p) => ({ ...p, [c.cle]: x }))}
            onBlur={() => enregistrer(c.cle)}
          />
        ))}
      </fieldset>
      {modifiable && (
        <Button variant="outline" className="h-10 gap-2" onClick={onReporter}>
          <ArrowDownToLine className="size-4" aria-hidden="true" />
          Reporter sur l&apos;opération
        </Button>
      )}
    </Card>
  );
}

/** Scénarios Prudent / Cible / Optimiste côte à côte, chacun avec ses pastilles. */
export function Scenarios({
  operationId,
  scenarios,
  contexte,
  tvaTauxPct,
  seuils,
  modifiable,
  ecarts,
}: {
  operationId: string;
  scenarios: Scenario[];
  contexte: { regimeTva: "marge" | "prix_total"; apport: number | null; montantEmprunte: number | null };
  tvaTauxPct: number | null;
  seuils: SeuilsOperation;
  modifiable: boolean;
  ecarts: string;
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [aReporter, setAReporter] = useState<Scenario | null>(null);
  const [recalcul, setRecalcul] = useState(false);

  const calculer = () =>
    demarrer(async () => {
      const r = await creerScenarios(operationId);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
      setRecalcul(false);
      router.refresh();
    });

  if (scenarios.length === 0)
    return (
      <EtatVide
        Icone={Calculator}
        titre="Pas encore de scénarios"
        description={`Trois hypothèses calculées à partir de l'opération : ${ecarts}. Vous pourrez ensuite modifier chaque chiffre.`}
        action={
          modifiable && (
            <Button onClick={calculer} disabled={enCours} className="h-11 gap-2">
              <Calculator className="size-4" aria-hidden="true" />
              Calculer les 3 scénarios
            </Button>
          )
        }
      />
    );

  const ordre = ["Prudent", "Cible", "Optimiste"];
  const tries = [...scenarios].sort((a, b) => ordre.indexOf(a.nom) - ordre.indexOf(b.nom));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Écarts par défaut (Paramètres) : {ecarts}.</p>
        {modifiable && (
          <Button variant="ghost" className="h-10 gap-2" onClick={() => setRecalcul(true)}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Recalculer depuis l&apos;opération
          </Button>
        )}
      </div>
      <div className={cn("relative -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0")}>
        {tries.map((s) => (
          <CarteScenario
            key={`${s.id}-${s.revente_fai}-${s.travaux}-${s.duree_mois}`}
            scenario={s}
            contexte={contexte}
            tvaTauxPct={tvaTauxPct}
            seuils={seuils}
            modifiable={modifiable}
            onReporter={() => setAReporter(s)}
          />
        ))}
      </div>

      <Dialog open={aReporter !== null} onOpenChange={(o) => !o && setAReporter(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reporter le scénario « {aReporter?.nom} » ?</DialogTitle>
            <DialogDescription>
              L&apos;offre, les frais, les travaux, le portage, la durée et la revente de l&apos;opération prennent les valeurs de ce scénario.
              L&apos;historique garde la trace du changement.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAReporter(null)}>
              Annuler
            </Button>
            <Button
              onClick={() => {
                const s = aReporter;
                setAReporter(null);
                if (!s) return;
                demarrer(async () => {
                  const r = await appliquerScenario(s.id);
                  if (r.ok) toast.success(r.message);
                  else toast.error(r.message);
                  router.refresh();
                });
              }}
            >
              Reporter
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={recalcul} onOpenChange={setRecalcul}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Recalculer les trois scénarios ?</DialogTitle>
            <DialogDescription>Les chiffres modifiés à la main dans les scénarios seront remplacés par un nouveau calcul à partir de l&apos;opération.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRecalcul(false)}>
              Annuler
            </Button>
            <Button onClick={calculer} disabled={enCours}>
              Recalculer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
