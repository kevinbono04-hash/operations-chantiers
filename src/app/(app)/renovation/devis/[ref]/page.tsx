import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EditeurDevis, type PrixBibliotheque } from "@/components/renovation/editeur-devis";
import { dateHeure } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { exigerAcces } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/renovation/devis/[ref]">): Promise<Metadata> {
  return { title: decodeURIComponent((await params).ref).toUpperCase() };
}

export default async function PageDevis({ params }: PageProps<"/renovation/devis/[ref]">) {
  const { supabase } = await exigerAcces("/renovation");
  const ref = decodeURIComponent((await params).ref).toUpperCase();
  const { data: d } = await supabase
    .from("devis")
    .select(
      "id, ref, type, version, statut, objet, date_devis, tva_taux, acompte_pct, conditions_paiement, envoye_le, accepte_le, lead_id, chantier_id, leads_renovation(ref, adresse, ville, contacts(prenom, nom, societe)), chantiers(ref, nom, adresse, ville), lignes_devis(id, ordre, lot, designation, quantite, unite, prix_unitaire_ht, cout_unitaire, archived_at)",
    )
    .eq("ref", ref)
    .is("archived_at", null)
    .maybeSingle();
  if (!d) notFound();

  const [biblio, modeles, p] = await Promise.all([
    supabase.from("bibliotheque_prix").select("id, lot, designation, unite, cout_unitaire, prix_vente_ht").is("archived_at", null).order("lot").order("designation"),
    supabase.from("modeles_messages").select("code, texte").in("code", ["entete_documents", "mentions_devis"]),
    lireParametres(),
  ]);
  const modele = (code: string) => modeles.data?.find((m) => m.code === code)?.texte ?? "";
  const lead = d.leads_renovation;
  const chantier = d.chantiers;
  const c = lead?.contacts;
  const nomClient = c ? c.societe || [c.prenom, c.nom].filter(Boolean).join(" ") : null;
  const adresse = chantier?.adresse ?? lead?.adresse;
  const ville = chantier?.ville ?? lead?.ville;
  const bibliotheque: PrixBibliotheque[] = (biblio.data ?? []).map((b) => ({
    id: b.id,
    lot: b.lot,
    designation: b.designation,
    unite: b.unite,
    cout: b.cout_unitaire,
    prix: b.prix_vente_ht,
  }));
  const type = d.type === "Avenant" ? "Avenant" : "Devis";

  return (
    <>
      <header className="mb-4">
        <p className="text-sm text-muted-foreground">
          <Link href="/renovation" className="hover:underline">
            Rénovation
          </Link>
          {lead?.ref && (
            <>
              {" / "}
              <Link href={`/renovation/${lead.ref}`} className="hover:underline">
                {lead.ref}
              </Link>
            </>
          )}
          {chantier?.ref && (
            <>
              {" / "}
              <Link href={`/chantiers/${chantier.ref}?onglet=finances`} className="hover:underline">
                {chantier.ref}
              </Link>
            </>
          )}
        </p>
        <h1 className="text-xl font-semibold tracking-tight lg:text-2xl">
          {type} {d.ref} <span className="text-base font-normal text-muted-foreground">· version {d.version}</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          {[nomClient, adresse, ville].filter(Boolean).join(" · ") || "Client à préciser"}
          {d.envoye_le && ` · envoyé le ${dateHeure(d.envoye_le)}`}
          {d.accepte_le && ` · accepté le ${dateHeure(d.accepte_le)}`}
        </p>
      </header>
      <EditeurDevis
        margeMin={p.valeur("reno_marge_min")}
        provisionPct={p.valeur("provision_imprevus_pct")}
        bibliotheque={bibliotheque}
        devis={{
          id: d.id,
          ref: d.ref ?? ref,
          type,
          version: d.version,
          statut: d.statut,
          objet: d.objet ?? "",
          dateDevis: d.date_devis,
          tvaTaux: d.tva_taux,
          acomptePct: d.acompte_pct,
          conditions: d.conditions_paiement ?? "",
          lignes: d.lignes_devis
            .filter((l) => !l.archived_at)
            .sort((a, b) => a.ordre - b.ordre)
            .map((l) => ({
              id: l.id,
              lot: l.lot ?? "",
              designation: l.designation,
              quantite: l.quantite,
              unite: l.unite,
              prixUnitaireHt: l.prix_unitaire_ht,
              coutUnitaire: l.cout_unitaire,
            })),
        }}
        pdf={{
          entete: modele("entete_documents") || "Opérations & Chantiers",
          mentions: modele("mentions_devis"),
          reference: d.ref ?? ref,
          type,
          version: d.version,
          client: [nomClient, adresse, ville].filter((x): x is string => !!x),
          chantier: chantier ? `${chantier.ref} · ${chantier.nom}` : null,
        }}
      />
    </>
  );
}
