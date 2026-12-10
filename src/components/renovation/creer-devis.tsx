"use client";

import { FilePlus2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { creerAvenant, creerDevis } from "@/app/actions/renovation";
import { Button } from "@/components/ui/button";

/** Crée un devis (depuis un lead) ou un avenant (depuis un chantier), puis ouvre l'éditeur. */
export function CreerDevis({ leadId, chantierId, libelle }: { leadId?: string; chantierId?: string; libelle: string }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  return (
    <Button
      variant="outline"
      className="h-11 gap-2 lg:h-9"
      disabled={enCours}
      onClick={() =>
        demarrer(async () => {
          const r = leadId ? await creerDevis(leadId) : chantierId ? await creerAvenant(chantierId) : null;
          if (!r) return;
          if (!r.ok || !r.ref) {
            toast.error(r.message);
            return;
          }
          toast.success(r.message);
          router.push(`/renovation/devis/${r.ref}`);
        })
      }
    >
      {enCours ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <FilePlus2 className="size-4" aria-hidden="true" />}
      {libelle}
    </Button>
  );
}
