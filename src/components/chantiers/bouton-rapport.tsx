"use client";

import { FileDown } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { donneesRapportChantier } from "@/app/actions/rapports";
import { Button } from "@/components/ui/button";

/** Rapport hebdomadaire du chantier : un clic, le PDF se télécharge (fabriqué dans le navigateur). */
export function BoutonRapport({ chantierRef }: { chantierRef: string }) {
  const [enCours, demarrer] = useTransition();
  return (
    <Button
      variant="outline"
      className="h-10 gap-2"
      disabled={enCours}
      onClick={() =>
        demarrer(async () => {
          const r = await donneesRapportChantier(chantierRef);
          if (!r.ok || !r.donnees) {
            toast.error(r.message);
            return;
          }
          try {
            const { blobRapportChantier } = await import("@/lib/pdf/rapport-chantier");
            const blob = await blobRapportChantier(r.donnees);
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `Rapport ${chantierRef} ${r.donnees.fin}.pdf`;
            document.body.append(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 60_000);
            toast.success("Rapport téléchargé.");
          } catch {
            toast.error("Le PDF n'a pas pu être généré. Réessayez.");
          }
        })
      }
    >
      <FileDown className="size-4" aria-hidden="true" />
      {enCours ? "Préparation…" : "Rapport de la semaine"}
    </Button>
  );
}
