"use client";

import { Camera } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { majTache } from "@/app/actions/chantiers";
import { usePhotos } from "@/components/photos/fournisseur-photos";
import { Button } from "@/components/ui/button";
import { STATUTS_TACHE } from "@/lib/chantiers";
import { cn } from "@/lib/utils";

/** Sur « Mes tâches » : changer le statut d'un geste, et photographier la tâche. */
export function ActionsMaTache({ id, statut }: { id: string; statut: string }) {
  const [enCours, demarrer] = useTransition();
  const { cibles, prendrePhoto } = usePhotos();
  // Le sous-traitant rattache sa photo à la tâche ; les autres, au chantier.
  const cible = cibles.find((c) => c.objetId === id);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Statut de la tâche">
        {STATUTS_TACHE.map((s) => (
          <button
            key={s}
            type="button"
            disabled={enCours || s === statut}
            aria-pressed={s === statut}
            onClick={() =>
              demarrer(async () => {
                const r = await majTache(id, { statut: s });
                if (r.ok) toast.success(r.message);
                else toast.error(r.message);
              })
            }
            className={cn(
              "min-h-11 rounded-lg border px-2.5 text-xs font-medium lg:min-h-9",
              s === statut ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
            )}
          >
            {s}
          </button>
        ))}
      </div>
      {cible && (
        <Button variant="outline" size="icon" className="ml-auto size-11 lg:size-9" aria-label="Photo de la tâche" onClick={() => prendrePhoto(cible)}>
          <Camera className="size-4" aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
