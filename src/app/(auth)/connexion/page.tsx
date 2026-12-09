import type { Metadata } from "next";
import { FormulaireConnexion } from "@/components/formulaire-connexion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Connexion" };

const ALERTES: Record<string, string> = {
  inactif: "Ce compte est désactivé. Contactez la direction.",
  lien: "Le lien a expiré ou a déjà servi. Demandez-en un nouveau.",
};

export default async function PageConnexion({ searchParams }: PageProps<"/connexion">) {
  const { suite, erreur } = await searchParams;
  const alerte = typeof erreur === "string" ? ALERTES[erreur] : undefined;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">
          <h1>Connexion</h1>
        </CardTitle>
        <CardDescription>Accédez à votre tableau de bord.</CardDescription>
      </CardHeader>
      <CardContent>
        <FormulaireConnexion suite={typeof suite === "string" ? suite : undefined} alerte={alerte} />
      </CardContent>
    </Card>
  );
}
