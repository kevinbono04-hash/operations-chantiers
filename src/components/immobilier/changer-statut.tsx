"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { changerStatut } from "@/app/actions/operations";
import { SelectNatif } from "@/components/commun/champs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ETAPES_OPERATION, JALONS_STATUT, NOMS_ETAPES, STATUTS_DIRECTION } from "@/lib/operations";

/** Demande le motif d'abandon avant de classer l'opération (champ « motif »). */
export function DialogueAbandon({
  ouvert,
  onFermer,
  onConfirmer,
}: {
  ouvert: boolean;
  onFermer: () => void;
  onConfirmer: (motif: string) => void;
}) {
  const [motif, setMotif] = useState("");
  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Abandonner l&apos;opération</DialogTitle>
          <DialogDescription>Le motif aide à comprendre plus tard pourquoi le dossier n&apos;a pas abouti.</DialogDescription>
        </DialogHeader>
        <Textarea value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Ex. : marge insuffisante après chiffrage" aria-label="Motif d'abandon" />
        <DialogFooter>
          <Button variant="ghost" onClick={onFermer}>
            Annuler
          </Button>
          <Button variant="destructive" onClick={() => onConfirmer(motif)}>
            Abandonner
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Choix du statut depuis la fiche. Les statuts d'achat sont réservés à la direction (D-017). */
export function ChangerStatut({ id, statut, estDirection }: { id: string; statut: string; estDirection: boolean }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [abandon, setAbandon] = useState(false);

  const appliquer = (nouveau: string, motif?: string) =>
    demarrer(async () => {
      const r = await changerStatut(id, nouveau, motif);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
      router.refresh();
    });

  return (
    <>
      <SelectNatif
        aria-label="Étape de l'opération"
        value={statut}
        disabled={enCours}
        onChange={(e) => (e.target.value === "Abandonné" ? setAbandon(true) : appliquer(e.target.value))}
        className="w-60"
      >
        {NOMS_ETAPES.map((etape) => {
          const statuts = etape === "Abandonnée" ? (["Abandonné"] as const) : ETAPES_OPERATION.find((e) => e.nom === etape)!.statuts;
          return (
            <optgroup key={etape} label={etape}>
              {statuts.map((s) => {
                const reserve = !estDirection && STATUTS_DIRECTION.includes(s) && s !== statut;
                return (
                  <option key={s} value={s} disabled={reserve}>
                    {etape} · {JALONS_STATUT[s]}
                    {reserve ? " (direction)" : ""}
                  </option>
                );
              })}
            </optgroup>
          );
        })}
      </SelectNatif>
      <DialogueAbandon
        ouvert={abandon}
        onFermer={() => setAbandon(false)}
        onConfirmer={(motif) => {
          setAbandon(false);
          appliquer("Abandonné", motif);
        }}
      />
    </>
  );
}
