"use client";

import { Check, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deciderDepense } from "@/app/actions/finances";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

/** Valider ou refuser une dépense en attente (direction, une seule validation). */
export function DecisionDepense({ id, libelle }: { id: string; libelle: string }) {
  const [enCours, demarrer] = useTransition();
  const [refus, setRefus] = useState(false);
  const [motif, setMotif] = useState("");

  function decider(decision: "Validée" | "Refusée") {
    demarrer(async () => {
      const r = await deciderDepense(id, decision, decision === "Refusée" ? motif : null);
      if (r.ok) toast.success(`${r.message} (${libelle})`);
      else toast.error(r.message);
      setRefus(false);
    });
  }

  return (
    <div className="flex shrink-0 gap-1.5">
      <Button size="sm" className="h-10 gap-1.5 lg:h-9" disabled={enCours} onClick={() => decider("Validée")} aria-label={`Valider : ${libelle}`}>
        <Check className="size-4" aria-hidden="true" /> Valider
      </Button>
      <Button size="sm" variant="outline" className="h-10 gap-1.5 lg:h-9" disabled={enCours} onClick={() => setRefus(true)} aria-label={`Refuser : ${libelle}`}>
        <X className="size-4" aria-hidden="true" /> Refuser
      </Button>
      <Dialog open={refus} onOpenChange={setRefus}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Refuser la dépense</DialogTitle>
            <DialogDescription>{libelle}. Le motif est montré à la personne qui l&apos;a proposée.</DialogDescription>
          </DialogHeader>
          <label className="grid gap-1.5 text-sm font-medium">
            Motif (facultatif)
            <Textarea value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={300} rows={3} className="text-base lg:text-sm" />
          </label>
          <DialogFooter>
            <Button variant="destructive" className="h-11 lg:h-10" disabled={enCours} onClick={() => decider("Refusée")}>
              Refuser la dépense
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
