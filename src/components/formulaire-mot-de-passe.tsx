"use client";

import { useActionState } from "react";
import { definirMotDePasse, demanderNouveauMotDePasse } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function Retour({ erreur, message }: { erreur?: string; message?: string }) {
  if (erreur)
    return (
      <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
        {erreur}
      </p>
    );
  if (message)
    return (
      <p role="status" className="rounded-md bg-success/10 px-3 py-2 text-sm text-success">
        {message}
      </p>
    );
  return null;
}

export function FormulaireOubli() {
  const [etat, action, enCours] = useActionState(demanderNouveauMotDePasse, undefined);
  return (
    <form action={action} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required className="h-11" />
      </div>
      <Retour {...etat} />
      <Button type="submit" className="h-11 w-full" disabled={enCours}>
        {enCours ? "Envoi…" : "Recevoir un lien"}
      </Button>
    </form>
  );
}

export function FormulaireNouveauMotDePasse() {
  const [etat, action, enCours] = useActionState(definirMotDePasse, undefined);
  return (
    <form action={action} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="motDePasse">Nouveau mot de passe</Label>
        <Input id="motDePasse" name="motDePasse" type="password" autoComplete="new-password" required minLength={8} className="h-11" />
        <p className="text-xs text-muted-foreground">8 caractères minimum.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirmation">Confirmation</Label>
        <Input id="confirmation" name="confirmation" type="password" autoComplete="new-password" required className="h-11" />
      </div>
      <Retour {...etat} />
      <Button type="submit" className="h-11 w-full" disabled={enCours}>
        {enCours ? "Enregistrement…" : "Enregistrer et entrer"}
      </Button>
    </form>
  );
}
