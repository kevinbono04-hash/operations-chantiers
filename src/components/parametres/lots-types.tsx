"use client";

import { X } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { ajouterLotType, retirerLotType } from "@/app/actions/parametres";
import { useActionFormulaire } from "@/components/commun/use-action-formulaire";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LotsTypes({ lots }: { lots: { id: string; nom: string }[] }) {
  const [etat, envoyer, enCours] = useActionFormulaire(ajouterLotType, { viderSiOk: true });
  const [retrait, demarrer] = useTransition();
  return (
    <div className="space-y-4">
      <ul className="flex flex-wrap gap-2" aria-label="Lots types">
        {lots.map((l) => (
          <li key={l.id} className="flex items-center gap-1 rounded-full border bg-card py-1 pr-1 pl-3 text-sm">
            {l.nom}
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-full"
              aria-label={`Retirer ${l.nom}`}
              disabled={retrait}
              onClick={() =>
                demarrer(async () => {
                  const r = await retirerLotType(l.id);
                  if (r.ok) toast.success(r.message);
                  else toast.error(r.message);
                })
              }
            >
              <X className="size-3.5" aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      <form onSubmit={envoyer} className="flex items-end gap-2">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="lot-type-nom">Nouveau lot type</Label>
          <Input id="lot-type-nom" name="nom" required maxLength={80} className="h-11 lg:h-10" placeholder="Isolation, Toiture…" />
        </div>
        <Button type="submit" className="h-11 lg:h-10" disabled={enCours}>
          Ajouter
        </Button>
      </form>
      {etat && (
        <p role="status" className={`text-sm ${etat.ok ? "text-success" : "text-destructive"}`}>
          {etat.message}
        </p>
      )}
    </div>
  );
}
