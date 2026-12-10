import { NotebookPen } from "lucide-react";
import type { Metadata } from "next";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Pastille } from "@/components/commun/pastille";
import { FormulaireCompteRendu, type ValeursCompteRendu } from "@/components/pilotage/formulaire-compte-rendu";
import { Bloc } from "@/components/tableaux/commun";
import { aujourdhuiParis, date } from "@/lib/format";
import { COMPTEURS_CR, type CompteurCR } from "@/lib/pilotage";
import { exigerAcces } from "@/lib/session";

export const metadata: Metadata = { title: "Comptes rendus" };

export default async function PageComptesRendus() {
  const { supabase, profil } = await exigerAcces("/comptes-rendus");
  const jour = aujourdhuiParis();
  const [historique, duJour, activite] = await Promise.all([
    supabase
      .from("comptes_rendus")
      .select("id, profil_id, date_cr, appels, contacts_utiles, visites, devis, relances, signatures, meilleure_opportunite, blocages, priorites, texte, statut, profiles!comptes_rendus_profil_id_fkey(nom)")
      .is("archived_at", null)
      .order("date_cr", { ascending: false })
      .limit(60),
    supabase.from("comptes_rendus").select("*").eq("profil_id", profil.id).eq("date_cr", jour).maybeSingle(),
    supabase.rpc("mon_activite"),
  ]);
  const detecte = Object.fromEntries((activite.data ?? []).map((a) => [a.indicateur, Number(a.valeur)])) as Partial<Record<CompteurCR, number>>;
  const cr = duJour.data;
  const initial: ValeursCompteRendu = {
    ...(Object.fromEntries(COMPTEURS_CR.map((c) => [c, cr ? cr[c] : (detecte[c] ?? 0)])) as Record<CompteurCR, number>),
    meilleure_opportunite: cr?.meilleure_opportunite ?? "",
    blocages: cr?.blocages ?? "",
    priorites: cr?.priorites ?? [],
    texte: cr?.texte ?? "",
  };
  const equipe = profil.role === "direction";
  const liste = historique.data ?? [];
  return (
    <>
      <EnTetePage
        titre="Comptes rendus"
        description={
          equipe
            ? "Votre compte rendu du soir et ceux de toute l'équipe. Un brouillon prérempli est préparé chaque soir à 18 h."
            : "Votre compte rendu du soir et votre historique. Un brouillon prérempli est préparé chaque soir à 18 h."
        }
      />
      <div className="grid gap-4 lg:grid-cols-5 lg:items-start">
        <Bloc titre={`Mon compte rendu du ${date(jour)}`} className="lg:col-span-3">
          {cr && (
            <p className="mb-3 text-sm">
              <Pastille ton={cr.statut === "Envoyé" ? "bon" : "alerte"}>{cr.statut}</Pastille>
            </p>
          )}
          <FormulaireCompteRendu date={jour} initial={initial} detecte={detecte} envoye={cr?.statut === "Envoyé"} />
        </Bloc>
        <Bloc titre="Historique" compteur={liste.length} className="lg:col-span-2">
          {liste.length === 0 ? (
            <EtatVide Icone={NotebookPen} titre="Aucun compte rendu" description="Vos comptes rendus du soir apparaîtront ici." />
          ) : (
            <ul className="divide-y" data-testid="historique-cr">
              {liste.map((c) => (
                <li key={c.id} className="py-2.5 text-sm">
                  <details>
                    <summary className="flex cursor-pointer list-none items-center gap-2">
                      <span className="chiffres font-medium">{date(c.date_cr)}</span>
                      {equipe && <span className="truncate text-muted-foreground">{c.profiles?.nom}</span>}
                      <span className="chiffres ml-auto text-xs text-muted-foreground">
                        {c.appels} appels · {c.visites} visites · {c.signatures} sign.
                      </span>
                      <Pastille ton={c.statut === "Envoyé" ? "bon" : "discret"}>{c.statut}</Pastille>
                    </summary>
                    <dl className="mt-2 space-y-1.5 rounded-md bg-muted/50 p-3 text-xs">
                      <div>
                        <dt className="inline font-medium">Compteurs : </dt>
                        <dd className="inline chiffres">
                          {c.appels} appels, {c.contacts_utiles} contacts utiles, {c.visites} visites, {c.devis} devis, {c.relances} relances, {c.signatures} signatures
                        </dd>
                      </div>
                      {c.meilleure_opportunite && (
                        <div>
                          <dt className="inline font-medium">Meilleure opportunité : </dt>
                          <dd className="inline">{c.meilleure_opportunite}</dd>
                        </div>
                      )}
                      {c.blocages && (
                        <div>
                          <dt className="inline font-medium">Blocages : </dt>
                          <dd className="inline">{c.blocages}</dd>
                        </div>
                      )}
                      {c.priorites.length > 0 && (
                        <div>
                          <dt className="inline font-medium">Priorités : </dt>
                          <dd className="inline">{c.priorites.join(" · ")}</dd>
                        </div>
                      )}
                      {c.texte && <p className="whitespace-pre-line">{c.texte}</p>}
                    </dl>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </Bloc>
      </div>
    </>
  );
}
