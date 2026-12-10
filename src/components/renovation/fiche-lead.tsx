"use client";

import { ClipboardList, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { changerEtapeLead, demarrerVisite, modifierEstimation } from "@/app/actions/renovation";
import { ChampNombre, SelectNatif } from "@/components/commun/champs";
import { Button } from "@/components/ui/button";
import { ETAPES_LEAD } from "@/lib/renovation";
import { DialoguePerte } from "./dialogue-perte";

/** Étape du lead depuis sa fiche ; « Perdu » demande un motif, « Signé » crée le chantier. */
export function ChangerEtapeLead({ id, etape }: { id: string; etape: string }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [perte, setPerte] = useState(false);

  const appliquer = (nouvelle: string, motif?: string) =>
    demarrer(async () => {
      const r = await changerEtapeLead(id, nouvelle, motif);
      if (!r.ok) toast.error(r.message);
      else if (r.ref)
        toast.success(r.message, {
          action: {
            label: "Ouvrir",
            onClick: () => router.push(`/chantiers/${r.ref}`),
          },
        });
      else toast.success(r.message);
      router.refresh();
    });

  return (
    <>
      <SelectNatif
        aria-label="Étape du lead"
        value={etape}
        disabled={enCours}
        className="w-48"
        onChange={(e) => (e.target.value === "Perdu" ? setPerte(true) : appliquer(e.target.value))}
      >
        {ETAPES_LEAD.map((e) => (
          <option key={e}>{e}</option>
        ))}
      </SelectNatif>
      <DialoguePerte
        ouvert={perte}
        onFermer={() => setPerte(false)}
        onConfirmer={(motif) => {
          setPerte(false);
          appliquer("Perdu", motif);
        }}
      />
    </>
  );
}

export type Estimation = {
  materiaux: number | null;
  mainOeuvre: number | null;
  sousTraitance: number | null;
  autresCouts: number | null;
  devisHt: number | null;
  probabilite: number | null;
};

/** Chiffrage rapide avant le devis détaillé (les chiffres du devis le remplacent ensuite). */
export function FormulaireEstimation({ id, initial, avecDevis }: { id: string; initial: Estimation; avecDevis: boolean }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [e, setE] = useState(initial);
  const maj = (cle: keyof Estimation) => (v: number | null) => setE((x) => ({ ...x, [cle]: v }));

  return (
    <form
      className="grid grid-cols-2 gap-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        demarrer(async () => {
          const r = await modifierEstimation(id, {
            ...e,
            probabilite: e.probabilite === null ? null : Math.round(e.probabilite),
          });
          if (r.ok) toast.success(r.message);
          else toast.error(r.message);
          router.refresh();
        });
      }}
    >
      {!avecDevis && (
        <>
          <ChampNombre libelle="Matériaux" valeur={e.materiaux} onValeur={maj("materiaux")} unite="€" />
          <ChampNombre libelle="Main-d'œuvre" valeur={e.mainOeuvre} onValeur={maj("mainOeuvre")} unite="€" />
          <ChampNombre libelle="Sous-traitance" valeur={e.sousTraitance} onValeur={maj("sousTraitance")} unite="€" />
          <ChampNombre libelle="Autres coûts" valeur={e.autresCouts} onValeur={maj("autresCouts")} unite="€" />
          <ChampNombre libelle="Prix envisagé HT" valeur={e.devisHt} onValeur={maj("devisHt")} unite="€" />
        </>
      )}
      <ChampNombre libelle="Probabilité de signature" valeur={e.probabilite} onValeur={maj("probabilite")} unite="%" />
      <div className="col-span-2">
        <Button type="submit" variant="outline" disabled={enCours} className="h-11 gap-2 lg:h-9">
          {enCours && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          Enregistrer l&apos;estimation
        </Button>
      </div>
    </form>
  );
}

/** Ouvre la visite technique (la crée au premier passage, avec ses 23 points). */
export function OuvrirVisite({ leadId, leadRef, libelle }: { leadId: string; leadRef: string; libelle: string }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  return (
    <Button
      className="h-11 gap-2 lg:h-9"
      disabled={enCours}
      onClick={() =>
        demarrer(async () => {
          const r = await demarrerVisite(leadId);
          if (!r.ok) {
            toast.error(r.message);
            return;
          }
          router.push(`/renovation/${leadRef}/visite`);
        })
      }
    >
      {enCours ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ClipboardList className="size-4" aria-hidden="true" />}
      {libelle}
    </Button>
  );
}
