import { MessageSquareReply } from "lucide-react";
import type { Metadata } from "next";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { ListeRelances } from "@/components/pilotage/liste-relances";
import { Bloc } from "@/components/tableaux/commun";
import { aujourdhuiParis } from "@/lib/format";
import { lireRelances } from "@/lib/relances-serveur";
import { exigerAcces } from "@/lib/session";

export const metadata: Metadata = { title: "Relances" };

export default async function PageRelances() {
  const { supabase } = await exigerAcces("/relances");
  const jour = aujourdhuiParis();
  const relances = await lireRelances(supabase);
  const dues = relances.filter((r) => r.datePrevue <= jour);
  const aVenir = relances.filter((r) => r.datePrevue > jour);
  return (
    <>
      <EnTetePage
        titre="Relances"
        description="Créées automatiquement : J+1, J+4 et J+10 après l'envoi d'un devis, J+3 après un échange avec une agence. Le message est prêt à copier."
      />
      {relances.length === 0 ? (
        <EtatVide Icone={MessageSquareReply} titre="Aucune relance à faire" description="Elles apparaissent ici dès qu'un devis est envoyé." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          <Bloc titre="À faire aujourd'hui" compteur={dues.length}>
            {dues.length === 0 ? <p className="py-3 text-sm text-muted-foreground">Rien pour aujourd&apos;hui.</p> : <ListeRelances relances={dues} />}
          </Bloc>
          <Bloc titre="À venir" compteur={aVenir.length}>
            {aVenir.length === 0 ? <p className="py-3 text-sm text-muted-foreground">Aucune relance programmée.</p> : <ListeRelances relances={aVenir} />}
          </Bloc>
        </div>
      )}
    </>
  );
}
