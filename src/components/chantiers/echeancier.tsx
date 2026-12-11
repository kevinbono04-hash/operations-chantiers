"use client";

import { CalendarClock, Loader2, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { emettreFacture, enregistrerEcheancierType, preparerFacturesChantier } from "@/app/actions/echeancier";
import { CLASSE_CHAMP } from "@/components/commun/champs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { FacturePreparee } from "@/lib/calculs/echeancier";
import { date, euros, pourcent } from "@/lib/format";

type Retour = { ok: boolean; message: string };

function useAction() {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const lancer = (action: () => Promise<Retour>, apres?: () => void) =>
    demarrer(async () => {
      const r = await action();
      if (r.ok) {
        toast.success(r.message);
        apres?.();
        router.refresh();
      } else toast.error(r.message);
    });
  return [enCours, lancer] as const;
}

/** Aperçu de l'échéancier type appliqué au devis du chantier, puis création des factures en brouillon. */
export function PreparerEcheancier({ chantierId, apercu }: { chantierId: string; apercu: FacturePreparee[] }) {
  const [ouvert, setOuvert] = useState(false);
  const [enCours, lancer] = useAction();
  const totalTtc = apercu.reduce((s, f) => s + f.montantTtc, 0);
  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-11 gap-1.5 lg:h-9">
          <CalendarClock className="size-4" aria-hidden="true" /> Préparer l&apos;échéancier
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Échéancier de facturation</DialogTitle>
          <DialogDescription>Les factures sont préparées en brouillon : vous les émettez une à une, au bon moment du chantier.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y text-sm" data-testid="apercu-echeancier">
          {apercu.map((f) => (
            <li key={f.libelle} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block font-medium">{f.libelle}</span>
                <span className="block text-xs text-muted-foreground">
                  {pourcent(f.pct, 0)} · {f.type} · prévue le {date(f.date)}
                </span>
              </span>
              <span className="chiffres text-right">
                <span className="block font-semibold">{euros(f.montantTtc, true)} TTC</span>
                <span className="block text-xs text-muted-foreground">{euros(f.montantHt, true)} HT</span>
              </span>
            </li>
          ))}
          <li className="flex justify-between py-2 font-semibold">
            <span>Total</span>
            <span className="chiffres">{euros(totalTtc, true)} TTC</span>
          </li>
        </ul>
        <DialogFooter>
          <Button disabled={enCours} className="h-11 lg:h-9" onClick={() => lancer(() => preparerFacturesChantier(chantierId), () => setOuvert(false))}>
            {enCours && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            Préparer les {apercu.length} factures
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EmettreFacture({ id, reference }: { id: string; reference: string }) {
  const [enCours, lancer] = useAction();
  return (
    <Button size="sm" className="h-11 gap-1.5 lg:h-8" disabled={enCours} aria-label={`Émettre la facture ${reference}`} onClick={() => lancer(() => emettreFacture(id))}>
      {enCours ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
      Émettre
    </Button>
  );
}

export type TrancheModifiable = { id: string; libelle: string; moment: string; type_facture: string; pct: number };

/** Paramètres : les tranches de l'échéancier type (leur total doit faire 100 %). */
export function EditeurEcheancierType({ tranches }: { tranches: TrancheModifiable[] }) {
  const [lignes, setLignes] = useState(tranches);
  const [enCours, lancer] = useAction();
  const total = Math.round(lignes.reduce((s, t) => s + (Number.isFinite(t.pct) ? t.pct : 0), 0) * 100) / 100;
  const maj = (id: string, champs: Partial<TrancheModifiable>) => setLignes((ls) => ls.map((l) => (l.id === id ? { ...l, ...champs } : l)));
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        lancer(() => enregistrerEcheancierType(lignes.map((l) => ({ id: l.id, libelle: l.libelle, pct: l.pct }))));
      }}
    >
      <ul className="space-y-2">
        {lignes.map((t) => (
          <li key={t.id} className="grid grid-cols-[1fr_6rem] items-center gap-2 sm:grid-cols-[1fr_9rem_6rem]">
            <Input aria-label={`Nom de la tranche « ${t.moment} »`} value={t.libelle} maxLength={80} onChange={(e) => maj(t.id, { libelle: e.target.value })} className={CLASSE_CHAMP} />
            <span className="hidden text-xs text-muted-foreground sm:block">
              {t.moment} · {t.type_facture}
            </span>
            <span className="flex items-center gap-1">
              <Input
                aria-label={`Part de la tranche « ${t.moment} » (%)`}
                type="number"
                inputMode="decimal"
                min={0}
                max={100}
                step="0.5"
                value={Number.isFinite(t.pct) ? t.pct : ""}
                onChange={(e) => maj(t.id, { pct: e.target.valueAsNumber })}
                className={`${CLASSE_CHAMP} text-right`}
              />
              <span className="text-sm text-muted-foreground">%</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={total === 100 ? "text-sm text-muted-foreground" : "text-sm font-medium text-destructive"} data-testid="total-echeancier">
          Total : {pourcent(total, 0)}
        </p>
        <Button type="submit" disabled={enCours || total !== 100} className="h-11 lg:h-9">
          Enregistrer l&apos;échéancier
        </Button>
      </div>
    </form>
  );
}
