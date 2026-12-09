"use client";

import { ajouterVille } from "@/app/actions/parametres";
import { useActionFormulaire } from "@/components/commun/use-action-formulaire";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function FormulaireVille() {
  const [etat, envoyer, enCours] = useActionFormulaire(ajouterVille, { viderSiOk: true });
  return (
    <form onSubmit={envoyer} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <div className="space-y-1.5">
        <Label htmlFor="ville-nom">Ville</Label>
        <Input id="ville-nom" name="nom" required className="h-10" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="ville-secteur">Secteur</Label>
        <Input id="ville-secteur" name="secteur" required className="h-10" placeholder="Riviera, Ouest cannois…" />
      </div>
      <Button type="submit" className="h-10" disabled={enCours}>
        Ajouter
      </Button>
      {etat && (
        <p role="status" className={`text-sm sm:col-span-3 ${etat.ok ? "text-success" : "text-destructive"}`}>
          {etat.message}
        </p>
      )}
    </form>
  );
}
