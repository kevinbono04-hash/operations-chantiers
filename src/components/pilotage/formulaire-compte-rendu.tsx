"use client";

import { Minus, Plus, Send } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { type ChampsCompteRendu, enregistrerCompteRendu } from "@/app/actions/pilotage";
import { Champ, CLASSE_CHAMP } from "@/components/commun/champs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { COMPTEURS_CR, type CompteurCR, libelleIndicateur } from "@/lib/pilotage";

export type ValeursCompteRendu = Record<CompteurCR, number> & {
  meilleure_opportunite: string;
  blocages: string;
  priorites: string[];
  texte: string;
};

/**
 * Compte rendu du soir (CLAUDE.md §7.6) : les compteurs sont préremplis avec
 * l'activité enregistrée dans l'application ; on corrige, on complète, on envoie.
 */
export function FormulaireCompteRendu({
  date,
  initial,
  detecte,
  envoye,
}: {
  date: string;
  initial: ValeursCompteRendu;
  detecte: Partial<Record<CompteurCR, number>>;
  envoye: boolean;
}) {
  const [v, setV] = useState(initial);
  const [enCours, demarrer] = useTransition();
  const priorites = [0, 1, 2].map((i) => v.priorites[i] ?? "");

  function changerCompteur(cle: CompteurCR, valeur: number) {
    setV((x) => ({ ...x, [cle]: Math.max(0, Math.min(10_000, Math.round(valeur) || 0)) }));
  }

  function enregistrer(envoyer: boolean) {
    const champs: ChampsCompteRendu = { ...v, date, envoyer, priorites: priorites.map((p) => p.trim()).filter(Boolean) };
    demarrer(async () => {
      const r = await enregistrerCompteRendu(champs);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        enregistrer(true);
      }}
    >
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Activité du jour</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {COMPTEURS_CR.map((cle) => (
            <div key={cle} className="rounded-lg border p-2.5">
              <label htmlFor={`cr-${cle}`} className="block truncate text-xs text-muted-foreground">
                {libelleIndicateur(cle)}
              </label>
              <div className="mt-1 flex items-center gap-1">
                <Button type="button" size="icon" variant="ghost" className="size-9 shrink-0" aria-label={`${libelleIndicateur(cle)} : moins un`} onClick={() => changerCompteur(cle, v[cle] - 1)}>
                  <Minus className="size-4" aria-hidden="true" />
                </Button>
                <Input
                  id={`cr-${cle}`}
                  inputMode="numeric"
                  value={String(v[cle])}
                  onChange={(e) => changerCompteur(cle, Number(e.target.value.replace(/\D/g, "")))}
                  className="chiffres h-9 min-w-0 px-1 text-center text-base font-semibold"
                />
                <Button type="button" size="icon" variant="ghost" className="size-9 shrink-0" aria-label={`${libelleIndicateur(cle)} : plus un`} onClick={() => changerCompteur(cle, v[cle] + 1)}>
                  <Plus className="size-4" aria-hidden="true" />
                </Button>
              </div>
              {detecte[cle] !== undefined && (
                <p className="mt-1 text-[11px] text-muted-foreground">Dans l&apos;application : {detecte[cle]}</p>
              )}
            </div>
          ))}
        </div>
      </fieldset>

      <Champ libelle="Meilleure opportunité du jour" htmlFor="cr-opportunite">
        <Input id="cr-opportunite" className={CLASSE_CHAMP} maxLength={300} value={v.meilleure_opportunite} onChange={(e) => setV((x) => ({ ...x, meilleure_opportunite: e.target.value }))} />
      </Champ>
      <Champ libelle="Blocages" htmlFor="cr-blocages">
        <Textarea id="cr-blocages" rows={2} maxLength={1000} value={v.blocages} onChange={(e) => setV((x) => ({ ...x, blocages: e.target.value }))} />
      </Champ>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Priorités de demain (3 au maximum)</legend>
        {priorites.map((p, i) => (
          <Input
            key={i}
            aria-label={`Priorité ${i + 1}`}
            placeholder={`${i + 1}.`}
            className={CLASSE_CHAMP}
            maxLength={200}
            value={p}
            onChange={(e) => setV((x) => ({ ...x, priorites: priorites.map((q, j) => (j === i ? e.target.value : q)) }))}
          />
        ))}
      </fieldset>
      <Champ libelle="Commentaire libre" htmlFor="cr-texte">
        <Textarea id="cr-texte" rows={3} maxLength={4000} value={v.texte} onChange={(e) => setV((x) => ({ ...x, texte: e.target.value }))} />
      </Champ>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-11 gap-2" disabled={enCours}>
          <Send className="size-4" aria-hidden="true" />
          {envoye ? "Renvoyer le compte rendu" : "Envoyer le compte rendu"}
        </Button>
        <Button type="button" variant="outline" className="h-11" disabled={enCours} onClick={() => enregistrer(false)}>
          Enregistrer le brouillon
        </Button>
      </div>
    </form>
  );
}
