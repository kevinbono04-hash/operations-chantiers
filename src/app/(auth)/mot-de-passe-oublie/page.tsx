import type { Metadata } from "next";
import Link from "next/link";
import { FormulaireOubli } from "@/components/formulaire-mot-de-passe";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function PageMotDePasseOublie() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">
          <h1>Mot de passe oublié</h1>
        </CardTitle>
        <CardDescription>Recevez par email un lien pour en choisir un nouveau.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <FormulaireOubli />
        <Link href="/connexion" className="block text-center text-sm text-muted-foreground underline-offset-4 hover:underline">
          Retour à la connexion
        </Link>
      </CardContent>
    </Card>
  );
}
