import { Building2, HandCoins, HardHat, Landmark, Mail, MessageCircle, Paintbrush, Phone, ShieldCheck, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Historique } from "@/components/commun/historique";
import { Pastille, TON_STATUT_OPERATION } from "@/components/commun/pastille";
import { FicheAgence, FormulaireCoordonnees } from "@/components/contacts/formulaire-contact";
import { ListeEchanges } from "@/components/contacts/liste-echanges";
import { NoterEchange } from "@/components/contacts/noter-echange";
import { ActionsRgpd } from "@/components/contacts/rgpd";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { estStatutAgence, estTypeContact, libelleTypeContact, nomContact, numeroWhatsApp } from "@/lib/contacts";
import { aujourdhuiParis, date, euros, plusJours } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { exigerAcces } from "@/lib/session";

export const metadata: Metadata = { title: "Contact" };

function Bloc({ titre, children, action }: { titre: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Card className="gap-4 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">{titre}</h2>
        {action}
      </div>
      {children}
    </Card>
  );
}

type Lien = { cle: string; href: string; libelle: string; detail?: string; statut?: string; Icone: typeof Building2 };

export default async function PageContact({ params }: PageProps<"/contacts/[id]">) {
  const { supabase, profil } = await exigerAcces("/contacts");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const { data: c } = await supabase.from("contacts").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();

  const [{ data: agence }, { data: echanges }, { data: operations }, { data: chantiers }, { data: leads }, { data: lots }, { data: sousTraitant }, { data: engagements }, { data: financements }, p] =
    await Promise.all([
      supabase.from("agences").select("*").eq("contact_id", id).is("archived_at", null).maybeSingle(),
      supabase
        .from("interactions")
        .select("id, type, date_interaction, resume, resultat, objet_type, objet_id, profiles!interactions_created_by_fkey(nom)")
        .eq("contact_id", id)
        .is("archived_at", null)
        .order("date_interaction", { ascending: false })
        .limit(100),
      supabase.from("operations").select("id, ref, titre, statut, ville").eq("contact_source_id", id).is("archived_at", null).order("ref"),
      supabase.from("chantiers").select("id, ref, nom, statut").eq("client_id", id).is("archived_at", null).order("ref"),
      supabase.from("leads_renovation").select("id, ref, etape, ville").eq("client_id", id).is("archived_at", null).order("ref"),
      supabase.from("lots_revente").select("id, nom, statut, prix_vente_fai, operations(ref)").eq("acheteur_id", id).is("archived_at", null),
      supabase.from("sous_traitants").select("id, ref, statut").eq("contact_id", id).is("archived_at", null).maybeSingle(),
      supabase.from("engagements_investisseurs").select("id, montant, niveau, operations(ref)").eq("contact_id", id).is("archived_at", null),
      supabase.from("financements").select("id, libelle, type, montant, statut, operations(ref)").eq("contact_id", id).is("archived_at", null),
      lireParametres(),
    ]);

  // « À propos de » : la référence du dossier de chaque échange.
  const idsOperations = (echanges ?? []).filter((e) => e.objet_type === "operation" && e.objet_id).map((e) => e.objet_id as string);
  const { data: refsOperations } = idsOperations.length
    ? await supabase.from("operations").select("id, ref").in("id", idsOperations)
    : { data: [] as { id: string; ref: string | null }[] };
  const refDe = new Map((refsOperations ?? []).map((o) => [o.id, o.ref]));

  const idsJournal = [id, ...(agence ? [agence.id] : []), ...(echanges ?? []).map((e) => e.id)];
  const { data: journal } = await supabase
    .from("journal_activite")
    .select("id, ref, action, resume, created_at, table_name, profiles(nom)")
    .in("record_id", idsJournal)
    .order("created_at", { ascending: false })
    .limit(40);

  const nom = nomContact(c);
  const archive = c.archived_at !== null;
  const modifiable = !archive && (profil.role === "direction" || profil.role === "developpement");
  const whatsapp = numeroWhatsApp(c.telephone);
  const liens: Lien[] = [
    ...(operations ?? []).map((o) => ({
      cle: o.id,
      href: `/immobilier/${o.ref}`,
      libelle: `${o.ref} · ${o.titre ?? ""}`,
      detail: agence ? "Bien transmis par l'agence" : "Opération (source)",
      statut: o.statut,
      Icone: Building2,
    })),
    ...(lots ?? []).map((l) => ({
      cle: l.id,
      href: `/immobilier/${l.operations?.ref ?? ""}`,
      libelle: `${l.operations?.ref ?? ""} · ${l.nom}`,
      detail: `Acheteur du lot · ${euros(l.prix_vente_fai)}`,
      statut: l.statut,
      Icone: Building2,
    })),
    ...(leads ?? []).map((l) => ({
      cle: l.id,
      href: `/renovation?q=${l.ref}`,
      libelle: `${l.ref} · ${l.ville ?? ""}`,
      detail: "Demande de rénovation",
      statut: l.etape,
      Icone: Paintbrush,
    })),
    ...(chantiers ?? []).map((ch) => ({
      cle: ch.id,
      href: `/chantiers?q=${ch.ref}`,
      libelle: `${ch.ref} · ${ch.nom ?? ""}`,
      detail: "Chantier (client)",
      statut: ch.statut,
      Icone: HardHat,
    })),
    ...(engagements ?? []).map((e) => ({
      cle: e.id,
      href: "/contacts/investisseurs",
      libelle: `${e.operations?.ref ? `${e.operations.ref} · ` : ""}${euros(e.montant)}`,
      detail: "Engagement d'investisseur",
      statut: e.niveau,
      Icone: HandCoins,
    })),
    ...(financements ?? []).map((f) => ({
      cle: f.id,
      href: f.operations?.ref ? `/immobilier/${f.operations.ref}?onglet=financement` : "/finances/financements",
      libelle: `${f.operations?.ref ? `${f.operations.ref} · ` : ""}${f.libelle}`,
      detail: `${f.type} · ${euros(f.montant)}`,
      statut: f.statut,
      Icone: Landmark,
    })),
    ...(sousTraitant
      ? [
          {
            cle: sousTraitant.id,
            href: `/sous-traitants?q=${sousTraitant.ref}`,
            libelle: `${sousTraitant.ref} · fiche sous-traitant`,
            detail: "Sous-traitant",
            statut: sousTraitant.statut,
            Icone: Wrench,
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <p className="mb-2 text-sm">
        <Link href={agence ? "/contacts?onglet=agences" : "/contacts"} className="text-muted-foreground hover:text-foreground">
          ← Contacts
        </Link>
      </p>
      <header className="mb-5 grid min-w-0 gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight lg:text-2xl">{agence ? (c.societe ?? nom) : nom}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <Pastille ton="info">{libelleTypeContact(c.type)}</Pastille>
            {agence && <span className="font-medium text-foreground">{agence.ref}</span>}
            {agence ? <span>{nom}</span> : c.societe && <span>{c.societe}</span>}
            {c.ville && <span>· {c.ville}</span>}
            {agence && <Pastille ton={agence.statut === "Partenaire actif" ? "bon" : "neutre"}>{agence.statut}</Pastille>}
          </p>
        </div>
        {archive && (
          <p role="status" className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
            Fiche archivée le {date(c.archived_at)}
            {c.nom === "Contact anonymisé" ? " : données personnelles effacées (RGPD)." : "."}
          </p>
        )}
        {!archive && (c.telephone || c.email) && (
          <div className="flex flex-wrap gap-2">
            {c.telephone && (
              <Button asChild variant="outline" className="h-11 gap-2 lg:h-10">
                <a href={`tel:${c.telephone.replace(/\s/g, "")}`}>
                  <Phone className="size-4" aria-hidden="true" />
                  <span className="chiffres">{c.telephone}</span>
                </a>
              </Button>
            )}
            {whatsapp && (
              <Button asChild variant="outline" className="h-11 gap-2 lg:h-10">
                <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">
                  <MessageCircle className="size-4" aria-hidden="true" />
                  WhatsApp
                </a>
              </Button>
            )}
            {c.email && (
              <Button asChild variant="outline" className="h-11 min-w-0 gap-2 lg:h-10">
                <a href={`mailto:${c.email}`}>
                  <Mail className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{c.email}</span>
                </a>
              </Button>
            )}
          </div>
        )}
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
        <div className="grid min-w-0 gap-4 lg:order-last">
          {modifiable && (
            <Bloc titre="Noter un échange">
              <NoterEchange
                contacts={[{ id, libelle: nom, estAgence: Boolean(agence) }]}
                objet={agence ? { type: "agence", id: agence.id } : undefined}
                relanceParDefaut={plusJours(aujourdhuiParis(), p.valeur("agence_relance_jours") ?? 3)}
              />
            </Bloc>
          )}
          <Bloc titre={`Échanges (${echanges?.length ?? 0})`}>
            <ListeEchanges
              echanges={(echanges ?? []).map((e) => ({
                id: e.id,
                type: e.type,
                date_interaction: e.date_interaction,
                resume: e.resume,
                resultat: e.resultat,
                auteur: e.profiles?.nom ?? null,
                objet:
                  e.objet_type === "operation" && e.objet_id && refDe.get(e.objet_id)
                    ? { libelle: refDe.get(e.objet_id) ?? "", href: `/immobilier/${refDe.get(e.objet_id)}` }
                    : null,
              }))}
            />
          </Bloc>
        </div>

        <div className="grid min-w-0 gap-4">
          <Bloc titre="Coordonnées">
            <FormulaireCoordonnees
              key={c.updated_at}
              id={id}
              modifiable={modifiable}
              initial={{
                type: estTypeContact(c.type) ? c.type : "autre",
                societe: c.societe,
                prenom: c.prenom,
                nom: c.nom,
                telephone: c.telephone,
                email: c.email,
                ville: c.ville,
                notes: c.notes,
              }}
            />
          </Bloc>
          {agence && (
            <Bloc titre={`Suivi de l'agence ${agence.ref ?? ""}`}>
              <FicheAgence
                key={agence.updated_at}
                id={agence.id}
                modifiable={modifiable}
                datePremierAppel={agence.date_premier_appel}
                dernierContact={agence.dernier_contact}
                initial={{
                  statut: estStatutAgence(agence.statut) ? agence.statut : "À contacter",
                  reseau: agence.reseau,
                  origine: agence.origine,
                  resultat: agence.resultat,
                  nb_biens_transmis: agence.nb_biens_transmis,
                  prochaine_action: agence.prochaine_action,
                  prochaine_date: agence.prochaine_date,
                }}
              />
            </Bloc>
          )}
          <Bloc titre={`Dossiers liés (${liens.length})`}>
            {liens.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun dossier lié pour l&apos;instant.</p>
            ) : (
              <ul className="-mx-2 grid">
                {liens.map((l) => (
                  <li key={l.cle}>
                    <Link href={l.href} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-accent">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <l.Icone className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{l.libelle}</span>
                        {l.detail && <span className="block truncate text-xs text-muted-foreground">{l.detail}</span>}
                      </span>
                      {l.statut && <Pastille ton={TON_STATUT_OPERATION[l.statut] ?? "neutre"}>{l.statut}</Pastille>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Bloc>
          <Bloc titre="Modifications">
            <Historique
              entrees={(journal ?? []).map((e) => ({
                id: e.id,
                ref: e.ref,
                action: e.action,
                resume: e.resume,
                created_at: e.created_at,
                table_name: e.table_name,
                auteur: e.profiles?.nom ?? null,
              }))}
            />
          </Bloc>
          {profil.role === "direction" && !archive && (
            <Bloc titre="Données personnelles (RGPD)" action={<ShieldCheck className="size-4 text-muted-foreground" aria-hidden="true" />}>
              <p className="text-sm text-muted-foreground">
                Sur demande de la personne : exportez ses données (fichier JSON), ou anonymisez la fiche.
              </p>
              <ActionsRgpd id={id} nom={nom} />
            </Bloc>
          )}
        </div>
      </div>
    </div>
  );
}
