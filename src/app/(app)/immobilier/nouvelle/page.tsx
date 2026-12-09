import type { Metadata } from "next";
import Link from "next/link";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { FormulaireNouvelleOperation } from "@/components/immobilier/formulaire-nouvelle-operation";
import { Card } from "@/components/ui/card";
import { exigerRole } from "@/lib/session";

export const metadata: Metadata = { title: "Nouvelle opération" };

export default async function PageNouvelleOperation() {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const { data: villes } = await supabase.from("villes").select("nom, secteur").is("archived_at", null).order("nom");
  return (
    <div className="mx-auto max-w-2xl">
      <p className="mb-2 text-sm">
        <Link href="/immobilier" className="text-muted-foreground hover:text-foreground">
          ← Immobilier
        </Link>
      </p>
      <EnTetePage
        titre="Nouvelle opération"
        description="Cinq informations suffisent. Les frais de notaire et de vente sont préremplis avec les hypothèses de Paramètres ; vous compléterez le reste sur la fiche."
      />
      <Card className="p-4 sm:p-6">
        <FormulaireNouvelleOperation villes={villes ?? []} />
      </Card>
    </div>
  );
}
