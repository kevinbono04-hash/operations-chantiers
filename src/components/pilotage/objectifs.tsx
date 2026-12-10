"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { archiverObjectif, creerObjectif } from "@/app/actions/pilotage";
import { Champ, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { euros, nombre } from "@/lib/format";
import { INDICATEURS_OBJECTIF, LIBELLES_INDICATEURS, libelleIndicateur, progressionPct } from "@/lib/pilotage";
import { cn } from "@/lib/utils";

export type ObjectifAffiche = {
  id: string;
  indicateur: string;
  cible: number;
  realise: number;
  qui: string;
  periode: string;
  /** Part de la période écoulée (%), pour situer le réalisé par rapport au rythme attendu. */
  rythme: number | null;
};

function valeur(indicateur: string, n: number) {
  return indicateur === "chiffre_affaires_ht" ? euros(n) : nombre(n);
}

/** Barre de progression d'un objectif face au réalisé (calculé à partir des données). */
export function BarreObjectif({ o, supprimer }: { o: ObjectifAffiche; supprimer?: boolean }) {
  const pct = progressionPct(o.realise, o.cible) ?? 0;
  const enRetard = o.rythme !== null && pct + 10 < o.rythme;
  const [enCours, demarrer] = useTransition();
  return (
    <div className="space-y-1.5" data-testid="objectif">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="min-w-0 truncate">
          <span className="font-medium">{libelleIndicateur(o.indicateur)}</span> <span className="text-xs text-muted-foreground">{o.qui} · {o.periode}</span>
        </span>
        <span className="chiffres shrink-0 text-muted-foreground">
          {valeur(o.indicateur, o.realise)} / {valeur(o.indicateur, o.cible)}
        </span>
        {supprimer && (
          <Button
            variant="ghost"
            size="icon"
            className="size-8 shrink-0"
            aria-label={`Retirer l'objectif ${libelleIndicateur(o.indicateur)}`}
            disabled={enCours}
            onClick={() =>
              demarrer(async () => {
                const r = await archiverObjectif(o.id);
                if (r.ok) toast.success(r.message);
                else toast.error(r.message);
              })
            }
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>
      <Progress value={pct} className={cn(enRetard && "[&_[data-slot=progress-indicator]]:bg-warning")} aria-label={`${libelleIndicateur(o.indicateur)} : ${Math.round(pct)} %`} />
      {o.rythme !== null && (
        <p className="text-[11px] text-muted-foreground">
          {Math.round(pct)} % réalisé · {Math.round(o.rythme)} % de la période écoulée{enRetard ? " · en retard sur le rythme" : ""}
        </p>
      )}
    </div>
  );
}

export function NouvelObjectif({ personnes, debut, fin }: { personnes: { id: string; nom: string }[]; debut: string; fin: string }) {
  const [enCours, demarrer] = useTransition();
  const [ouvert, setOuvert] = useState(false);
  if (!ouvert) {
    return (
      <Button variant="outline" className="h-11 gap-2" onClick={() => setOuvert(true)}>
        <Plus className="size-4" aria-hidden="true" /> Nouvel objectif
      </Button>
    );
  }
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        demarrer(async () => {
          const r = await creerObjectif({
            profilId: (f.get("profil") as string) || null,
            indicateur: f.get("indicateur") as (typeof INDICATEURS_OBJECTIF)[number],
            dateDebut: f.get("debut") as string,
            dateFin: f.get("fin") as string,
            cible: Number(String(f.get("cible")).replace(/\s/g, "").replace(",", ".")),
          });
          if (r.ok) {
            toast.success(r.message);
            setOuvert(false);
          } else toast.error(r.message);
        });
      }}
    >
      <Champ libelle="Pour" htmlFor="obj-profil">
        <SelectNatif id="obj-profil" name="profil" defaultValue="">
          <option value="">Toute l&apos;équipe</option>
          {personnes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nom}
            </option>
          ))}
        </SelectNatif>
      </Champ>
      <Champ libelle="Indicateur" htmlFor="obj-indicateur">
        <SelectNatif id="obj-indicateur" name="indicateur" defaultValue="appels">
          {INDICATEURS_OBJECTIF.map((i) => (
            <option key={i} value={i}>
              {LIBELLES_INDICATEURS[i]}
            </option>
          ))}
        </SelectNatif>
      </Champ>
      <Champ libelle="Du" htmlFor="obj-debut">
        <Input id="obj-debut" name="debut" type="date" required defaultValue={debut} className={CLASSE_CHAMP} />
      </Champ>
      <Champ libelle="Au" htmlFor="obj-fin">
        <Input id="obj-fin" name="fin" type="date" required defaultValue={fin} className={CLASSE_CHAMP} />
      </Champ>
      <Champ libelle="Cible" htmlFor="obj-cible">
        <Input id="obj-cible" name="cible" inputMode="decimal" required className={CLASSE_CHAMP} />
      </Champ>
      <div className="flex items-end gap-2">
        <Button type="submit" className="h-11" disabled={enCours}>
          Ajouter
        </Button>
        <Button type="button" variant="ghost" className="h-11" onClick={() => setOuvert(false)}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
