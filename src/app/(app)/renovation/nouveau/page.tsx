import type { Metadata } from "next";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { FormulaireLead } from "@/components/renovation/formulaire-lead";
import { Card } from "@/components/ui/card";
import { optionsLead } from "@/lib/renovation-serveur";
import { exigerAcces } from "@/lib/session";

export const metadata: Metadata = { title: "Nouveau lead" };

export default async function PageNouveauLead() {
  const { supabase, profil } = await exigerAcces("/renovation");
  const { clients, responsables } = await optionsLead(supabase);
  return (
    <>
      <EnTetePage titre="Nouveau lead" description="Une demande de travaux. Le budget se saisit en fourchette : ce que le client imagine dépenser." />
      <Card className="max-w-3xl p-4 lg:p-6">
        <FormulaireLead clients={clients} responsables={responsables} responsableParDefaut={profil.id} />
      </Card>
    </>
  );
}
