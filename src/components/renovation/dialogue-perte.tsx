"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

/** Motif obligatoire avant de classer un lead « Perdu ». */
export function DialoguePerte({ ouvert, onFermer, onConfirmer }: { ouvert: boolean; onFermer: () => void; onConfirmer: (motif: string) => void }) {
  const [motif, setMotif] = useState("");
  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Lead perdu</DialogTitle>
          <DialogDescription>Le motif sert à comprendre plus tard pourquoi on ne signe pas.</DialogDescription>
        </DialogHeader>
        <Textarea
          value={motif}
          onChange={(e) => setMotif(e.target.value)}
          placeholder="Ex. : prix trop élevé, concurrent moins cher"
          aria-label="Motif de perte"
        />
        <DialogFooter>
          <Button variant="ghost" onClick={onFermer}>
            Annuler
          </Button>
          <Button variant="destructive" disabled={motif.trim().length < 2} onClick={() => onConfirmer(motif.trim())}>
            Classer perdu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
