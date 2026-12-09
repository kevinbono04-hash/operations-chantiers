"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { changerStatutChantier } from "@/app/actions/chantiers";
import { SelectNatif } from "@/components/commun/champs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { STATUTS_CHANTIER } from "@/lib/chantiers";

/**
 * Statut du chantier (direction). Deux règles de CLAUDE.md §5 :
 * - au-delà de `chantiers_simultanes_max`, un avertissement à confirmer ;
 * - sans l'acompte minimal encaissé, le démarrage est bloqué, sauf démarrage forcé.
 */
export function StatutChantier({ id, statut, avertissement }: { id: string; statut: string; avertissement: string | null }) {
  const [valeur, setValeur] = useState(statut);
  const [enCours, demarrer] = useTransition();
  const [confirmation, setConfirmation] = useState<{ statut: string; message: string; forcer: boolean } | null>(null);

  function appliquer(nouveau: string, forcer = false) {
    demarrer(async () => {
      const r = await changerStatutChantier(id, nouveau, forcer);
      if (r.ok) {
        setValeur(nouveau);
        toast.success(r.message);
      } else if (r.acompte) {
        setConfirmation({ statut: nouveau, message: r.message, forcer: true });
      } else toast.error(r.message);
    });
  }

  return (
    <>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
        Statut
        <SelectNatif
          aria-label="Statut du chantier"
          value={valeur}
          disabled={enCours}
          className="w-44"
          onChange={(e) => {
            const nouveau = e.target.value;
            if (nouveau === "En cours" && avertissement) setConfirmation({ statut: nouveau, message: avertissement, forcer: false });
            else appliquer(nouveau);
          }}
        >
          {STATUTS_CHANTIER.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </SelectNatif>
      </label>
      <Dialog open={!!confirmation} onOpenChange={(o) => !o && setConfirmation(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirmation?.forcer ? "Acompte non encaissé" : "Beaucoup de chantiers en cours"}</DialogTitle>
            <DialogDescription>{confirmation?.message}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="h-11 lg:h-9" onClick={() => setConfirmation(null)}>
              Annuler
            </Button>
            <Button
              className="h-11 lg:h-9"
              onClick={() => {
                const c = confirmation!;
                setConfirmation(null);
                appliquer(c.statut, c.forcer);
              }}
            >
              {confirmation?.forcer ? "Forcer le démarrage" : "Démarrer quand même"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
