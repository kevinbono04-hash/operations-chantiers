import { Goal } from "lucide-react";
import type { Metadata } from "next";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { BarreObjectif, NouvelObjectif } from "@/components/pilotage/objectifs";
import { Bloc } from "@/components/tableaux/commun";
import { aujourdhuiParis } from "@/lib/format";
import { lireObjectifs } from "@/lib/objectifs-serveur";
import { bornesMois } from "@/lib/pilotage";
import { exigerAcces } from "@/lib/session";

export const metadata: Metadata = { title: "Objectifs" };

export default async function PageObjectifs() {
  const { supabase, profil } = await exigerAcces("/objectifs");
  const direction = profil.role === "direction";
  const jour = aujourdhuiParis();
  const [objectifs, personnes] = await Promise.all([
    lireObjectifs(supabase, { profilId: direction ? null : profil.id, jour }),
    direction
      ? supabase.from("profiles").select("id, nom").eq("actif", true).in("role", ["direction", "developpement", "execution"]).order("nom")
      : Promise.resolve({ data: [] }),
  ]);
  const mois = bornesMois(jour);
  return (
    <>
      <EnTetePage
        titre="Objectifs"
        description="Le réalisé est calculé automatiquement à partir des données : appels et échanges saisis, visites, devis envoyés, signatures, achats."
      />
      <Bloc titre="Objectifs en cours" compteur={objectifs.length}>
        {objectifs.length === 0 ? (
          <EtatVide Icone={Goal} titre="Aucun objectif en cours" description={direction ? "Fixez un premier objectif pour l'équipe." : "La direction n'a pas encore fixé d'objectif."} />
        ) : (
          <div className="space-y-4 py-1">
            {objectifs.map((o) => (
              <BarreObjectif key={o.id} o={o} supprimer={direction} />
            ))}
          </div>
        )}
        {direction && (
          <div className="mt-5 border-t pt-4">
            <NouvelObjectif personnes={personnes.data ?? []} debut={mois.debut} fin={mois.fin} />
          </div>
        )}
      </Bloc>
    </>
  );
}
