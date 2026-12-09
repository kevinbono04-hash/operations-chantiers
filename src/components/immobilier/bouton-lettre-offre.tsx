"use client";

import { FileText } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { DonneesLettre } from "@/lib/lettre-offre";

/**
 * Télécharge la lettre d'offre en PDF : le serveur fournit les données (droits vérifiés),
 * le navigateur met en page le PDF (D-044). Le moteur PDF n'est chargé qu'au premier clic.
 */
export function BoutonLettreOffre({ reference }: { reference: string }) {
  const [enCours, setEnCours] = useState(false);

  async function telecharger() {
    setEnCours(true);
    try {
      const reponse = await fetch(`/immobilier/${encodeURIComponent(reference)}/offre`, { cache: "no-store" });
      if (!reponse.ok) {
        toast.error((await reponse.text()) || "La lettre n'a pas pu être préparée.");
        return;
      }
      const donnees = (await reponse.json()) as DonneesLettre;
      const { blobLettreOffre } = await import("@/lib/pdf/lettre-offre");
      const url = URL.createObjectURL(await blobLettreOffre(donnees));
      const lien = document.createElement("a");
      lien.href = url;
      lien.download = `Offre ${reference}.pdf`;
      document.body.append(lien);
      lien.click();
      lien.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      toast.error("La lettre n'a pas pu être générée. Réessayez.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Button variant="outline" className="h-11 gap-2 lg:h-10" onClick={telecharger} disabled={enCours} aria-busy={enCours}>
      <FileText className="size-4" aria-hidden="true" />
      {enCours ? "Préparation de la lettre…" : "Lettre d'offre (PDF)"}
    </Button>
  );
}
