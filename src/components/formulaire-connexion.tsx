"use client";

import Link from "next/link";
import { useActionState } from "react";
import { seConnecter } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function FormulaireConnexion({ suite, alerte }: { suite?: string; alerte?: string }) {
  const [etat, action, enCours] = useActionState(seConnecter, undefined);
  const erreur = etat?.erreur ?? alerte;
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="suite" value={suite ?? "/"} />
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required className="h-11" />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="motDePasse">Mot de passe</Label>
          <Link href="/mot-de-passe-oublie" className="text-xs text-muted-foreground underline-offset-4 hover:underline">
            Mot de passe oublié ?
          </Link>
        </div>
        <Input
          id="motDePasse"
          name="motDePasse"
          type="password"
          autoComplete="current-password"
          required
          className="h-11"
        />
      </div>
      {erreur && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {erreur}
        </p>
      )}
      <Button type="submit" className="h-11 w-full" disabled={enCours}>
        {enCours ? "Connexion…" : "Se connecter"}
      </Button>
    </form>
  );
}
