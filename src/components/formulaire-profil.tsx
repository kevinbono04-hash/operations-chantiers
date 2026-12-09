"use client";

import { useActionState } from "react";
import { modifierMonProfil } from "@/app/actions/profil";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function FormulaireProfil({ nom, telephone }: { nom: string; telephone: string | null }) {
  const [etat, action, enCours] = useActionState(modifierMonProfil, undefined);
  return (
    <form action={action} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="profil-nom">Nom</Label>
        <Input id="profil-nom" name="nom" defaultValue={nom} required className="h-11" autoComplete="name" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="profil-tel">Téléphone</Label>
        <Input id="profil-tel" name="telephone" defaultValue={telephone ?? ""} className="h-11" inputMode="tel" autoComplete="tel" />
      </div>
      {etat && (
        <p role="status" className={`text-sm ${etat.ok ? "text-success" : "text-destructive"}`}>
          {etat.message}
        </p>
      )}
      <Button type="submit" variant="secondary" className="h-11 w-full" disabled={enCours}>
        Enregistrer
      </Button>
    </form>
  );
}
