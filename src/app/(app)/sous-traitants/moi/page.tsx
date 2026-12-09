import type { Metadata } from "next";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Pastille } from "@/components/commun/pastille";
import { Card } from "@/components/ui/card";
import { lireParametres } from "@/lib/parametres";
import { exigerRole } from "@/lib/session";
import { etatAssurance, Note } from "@/components/sous-traitants";

export const metadata: Metadata = { title: "Ma fiche" };

export default async function PageMaFiche() {
  const { supabase } = await exigerRole(["sous_traitant"]);
  const jours = (await lireParametres()).valeur("assurance_alerte_jours") ?? 30;
  const { data: s } = await supabase
    .from("sous_traitants")
    .select("ref, metiers, zone, assurance_decennale, assurance_expire_le, kbis_recu, qualite, reactivite, statut, contacts(societe, prenom, nom, telephone, email)")
    .maybeSingle();
  if (!s) return <EtatVide titre="Fiche introuvable" description="Votre compte n'est relié à aucune fiche sous-traitant. Contactez la direction." />;
  const assurance = etatAssurance(s.assurance_expire_le, s.assurance_decennale, jours);
  return (
    <>
      <EnTetePage titre={s.contacts?.societe ?? "Ma fiche"} description={`${s.ref} · ${s.metiers.join(", ")}`} />
      <Card className="max-w-xl gap-0 divide-y px-4 py-1">
        {[
          ["Zone d'intervention", s.zone ?? "—"],
          ["Assurance décennale", <Pastille key="a" ton={assurance.ton}>{assurance.texte}</Pastille>],
          ["Kbis", s.kbis_recu ? "Reçu" : "À fournir"],
          ["Qualité", <Note key="q" valeur={s.qualite} libelle="Qualité" />],
          ["Réactivité", <Note key="r" valeur={s.reactivite} libelle="Réactivité" />],
          ["Statut", s.statut],
        ].map(([libelle, valeur]) => (
          <div key={String(libelle)} className="flex min-h-12 items-center justify-between gap-4 py-2 text-sm">
            <span className="text-muted-foreground">{libelle}</span>
            <span className="text-right">{valeur}</span>
          </div>
        ))}
      </Card>
      <p className="mt-3 max-w-xl text-xs text-muted-foreground">
        Pour mettre à jour votre attestation d&apos;assurance, envoyez-la à la direction.
      </p>
    </>
  );
}
