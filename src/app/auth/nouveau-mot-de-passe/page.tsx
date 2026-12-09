import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormulaireNouveauMotDePasse } from "@/components/formulaire-mot-de-passe";
import { Logo } from "@/components/logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { lireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Choisir un mot de passe" };

export default async function PageNouveauMotDePasse() {
  const session = await lireSession();
  if (!session) redirect("/connexion?erreur=lien");
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <Logo className="mb-8 justify-center" />
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">
              <h1>{session.profil ? `Bonjour ${session.profil.nom.split(" ")[0]}` : "Bienvenue"}</h1>
            </CardTitle>
            <CardDescription>Choisissez votre mot de passe pour entrer dans l&apos;application.</CardDescription>
          </CardHeader>
          <CardContent>
            <FormulaireNouveauMotDePasse />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
