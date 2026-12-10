import type { Metadata } from "next";
import Link from "next/link";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { FormulaireNouvelleOperation } from "@/components/immobilier/formulaire-nouvelle-operation";
import { Card } from "@/components/ui/card";
import { exigerRole } from "@/lib/session";
import { lireSocieteActive, listerSocietes } from "@/lib/societes-serveur";

export const metadata: Metadata = { title: "Nouvelle opération" };

export default async function PageNouvelleOperation() {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const [{ data: villes }, societes, active] = await Promise.all([
    supabase.from("villes").select("nom, secteur").is("archived_at", null).order("nom"),
    listerSocietes(),
    lireSocieteActive(),
  ]);
  // Par défaut : la société choisie en haut de l'écran, sinon la première société de marchand de biens.
  const marchands = societes.filter((s) => s.activite === "Marchand de biens");
  const parDefaut = (active?.activite === "Marchand de biens" ? active.id : null) ?? marchands[0]?.id ?? null;
  return (
    <div className="mx-auto max-w-2xl">
      <p className="mb-2 text-sm">
        <Link href="/immobilier" className="text-muted-foreground hover:text-foreground">
          ← Opérations
        </Link>
      </p>
      <EnTetePage
        titre="Nouvelle opération"
        description="Quelques informations suffisent. Les frais de notaire et de vente sont préremplis avec les hypothèses de Paramètres ; vous compléterez le reste sur la fiche."
      />
      <Card className="p-4 sm:p-6">
        <FormulaireNouvelleOperation villes={villes ?? []} societes={marchands.length ? [...marchands, ...societes.filter((s) => s.activite === "Club")] : societes} societeParDefaut={parDefaut} />
      </Card>
    </div>
  );
}
