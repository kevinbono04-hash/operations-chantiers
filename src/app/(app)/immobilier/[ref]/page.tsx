import { CalendarClock, FileText, HardHat, ImageIcon, Mail, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NoterEchange } from "@/components/contacts/noter-echange";
import { ListeEchanges } from "@/components/contacts/liste-echanges";
import { BarreAvancement } from "@/components/commun/barre-avancement";
import { EtatVide } from "@/components/commun/etat-vide";
import { Historique } from "@/components/commun/historique";
import { Pastille, TON_ETAPE_OPERATION, TON_STATUT_CHANTIER } from "@/components/commun/pastille";
import { ParcoursEtapes } from "@/components/immobilier/parcours-etapes";
import { SectionFinancement } from "@/components/immobilier/section-financement";
import { ChoixSociete } from "@/components/commun/choix-societe";
import { PastilleSociete } from "@/components/coque/selecteur-societe";
import { BoutonLettreOffre } from "@/components/immobilier/bouton-lettre-offre";
import { SectionClub, SectionSpv } from "@/components/immobilier/section-modeles";
import { Calculateur } from "@/components/immobilier/calculateur";
import { type PhotoOperation, PhotosOperation } from "@/components/immobilier/photos-operation";
import { ChangerStatut } from "@/components/immobilier/changer-statut";
import { EditeurLots } from "@/components/immobilier/editeur-lots";
import { Decision, FormulaireInfos } from "@/components/immobilier/infos-operation";
import { Scenarios } from "@/components/immobilier/scenarios";
import { Verifications } from "@/components/immobilier/verifications";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { echeancesProches } from "@/lib/calculs/echeances";
import { aujourdhuiParis, date, euros, nombre, plusJours } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { liensPhotos } from "@/lib/photos-serveur";
import { etapeOperation, libelleEtapeJalon } from "@/lib/operations";
import { exigerAcces } from "@/lib/session";
import { societesParId } from "@/lib/societes-serveur";
import type { Database } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

const ONGLETS = [
  { valeur: "synthese", libelle: "Synthèse" },
  { valeur: "financement", libelle: "Financement" },
  { valeur: "investisseurs", libelle: "Investisseurs", modele: "SPV investisseurs" },
  { valeur: "accompagnement", libelle: "Accompagnement", modele: "Accompagnement Club" },
  { valeur: "scenarios", libelle: "Scénarios" },
  { valeur: "verifications", libelle: "Vérifications" },
  { valeur: "documents", libelle: "Documents" },
  { valeur: "chantier", libelle: "Chantier" },
  { valeur: "contacts", libelle: "Contacts" },
  { valeur: "historique", libelle: "Historique" },
] as const;
type Onglet = (typeof ONGLETS)[number]["valeur"];

export async function generateMetadata({ params }: PageProps<"/immobilier/[ref]">): Promise<Metadata> {
  const { ref } = await params;
  return { title: decodeURIComponent(ref).toUpperCase() };
}

function libelleContact(c: { societe: string | null; nom: string; prenom: string | null }) {
  const personne = [c.prenom, c.nom].filter(Boolean).join(" ");
  return c.societe ? `${c.societe} · ${personne}` : personne;
}

export default async function PageOperation({ params, searchParams }: PageProps<"/immobilier/[ref]">) {
  const { supabase, profil } = await exigerAcces("/immobilier");
  const ref = decodeURIComponent((await params).ref).toUpperCase();
  const sp = await searchParams;
  const onglet: Onglet = ONGLETS.some((o) => o.valeur === sp.onglet) ? (sp.onglet as Onglet) : "synthese";

  const { data: op } = await supabase.from("operations_vue").select("*").eq("ref", ref).is("archived_at", null).maybeSingle();
  if (!op?.id) notFound();
  const id = op.id;

  const [p, lots, scenarios, verifications, profils, nbEchanges, chantiers, medias, societes] = await Promise.all([
    lireParametres(),
    supabase.from("lots_revente").select("id, nom, surface_m2, prix_vente_fai, frais_vente, statut").eq("operation_id", id).is("archived_at", null).order("ordre"),
    supabase.from("scenarios").select("id, nom, prix_achat, frais_notaire, travaux, financement, portage, revente_fai, frais_vente, duree_mois").eq("operation_id", id).is("archived_at", null),
    supabase.from("verifications").select("id, categorie, point, statut, notes").eq("operation_id", id).is("archived_at", null).order("ordre"),
    supabase.from("profiles").select("id, nom, role").in("role", ["direction", "developpement"]).eq("actif", true).order("nom"),
    supabase.from("interactions").select("*", { count: "exact", head: true }).eq("objet_type", "operation").eq("objet_id", id),
    supabase.from("chantiers_vue").select("id, ref, nom, statut, societe_id, avancement_reel, avancement_prevu, jours_retard, budget, depense_ht, engage_ht, date_debut, date_fin_prevue").eq("operation_id", id),
    supabase
      .from("medias")
      .select("id, bucket_path, miniature_path, tags, legende")
      .eq("objet_type", "operation")
      .eq("objet_id", id)
      .eq("type", "photo")
      .is("archived_at", null)
      .order("created_at")
      .order("id"),
    societesParId(),
  ]);
  const liens = await liensPhotos(supabase, (medias.data ?? []).flatMap((m) => [m.miniature_path, m.bucket_path]));
  const photos: PhotoOperation[] = (medias.data ?? []).flatMap((m) => {
    const grande = liens.get(m.bucket_path);
    return grande
      ? [{ id: m.id, grande, miniature: liens.get(m.miniature_path ?? "") ?? grande, couverture: m.tags?.includes("couverture") ?? false, legende: m.legende }]
      : [];
  });

  const modifiable = profil.role === "direction" || profil.role === "developpement";
  const estDirection = profil.role === "direction";
  const seuils = {
    margeMinPct: p.valeur("immo_marge_min"),
    beneficeMin: p.valeur("immo_benefice_min"),
    dureeMaxMois: p.valeur("immo_duree_max_mois"),
    apportMax: p.valeur("immo_apport_max"),
  };
  const aujourdhui = aujourdhuiParis();
  const echeances = echeancesProches(op as Parameters<typeof echeancesProches>[0], aujourdhui, p.valeur("immo_alerte_echeance_jours"));
  const nbFaites = op.nb_verifications_faites ?? 0;
  const responsable = profils.data?.find((x) => x.id === op.responsable_id)?.nom;

  const compteurs: Partial<Record<Onglet, string>> = {
    scenarios: scenarios.data?.length ? String(scenarios.data.length) : undefined,
    verifications: `${nbFaites}/${op.nb_verifications ?? 0}`,
    contacts: nbEchanges.count ? String(nbEchanges.count) : undefined,
    chantier: chantiers.data?.[0]?.ref ?? undefined,
  };

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/immobilier" className="text-muted-foreground hover:text-foreground">
          ← Opérations
        </Link>
      </p>

      <header className="mb-4 grid min-w-0 gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight lg:text-2xl">
              {op.ref} · {op.titre ?? "Sans nom"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {[op.type, op.ville, op.surface_m2 ? `${nombre(op.surface_m2)} m²` : null, op.prix_demande ? `${euros(op.prix_demande)} demandés` : null]
                .filter(Boolean)
                .join(" · ")}
              {responsable && ` · suivi par ${responsable}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {modifiable ? (
              <ChoixSociete table="operations" id={id} societeId={op.societe_id} societes={[...societes.values()]} className="w-48" />
            ) : (
              <PastilleSociete societe={op.societe_id ? societes.get(op.societe_id) : null} />
            )}
            {op.modele && op.modele !== "Achat-revente" && <Pastille ton="info">{op.modele}</Pastille>}
            {modifiable ? (
              <ChangerStatut id={id} statut={op.statut ?? "Nouveau"} estDirection={estDirection} />
            ) : (
              <Pastille ton={TON_ETAPE_OPERATION[etapeOperation(op.statut ?? "Nouveau")]}>
                {libelleEtapeJalon(op.statut ?? "Nouveau")}
              </Pastille>
            )}
            {modifiable &&
              (op.offre_cible ? (
                <BoutonLettreOffre reference={op.ref ?? ""} />
              ) : (
                <Button variant="outline" className="h-11 gap-2 lg:h-10" disabled title="Renseignez l'offre cible pour générer la lettre">
                  <FileText className="size-4" aria-hidden="true" />
                  Lettre d&apos;offre (PDF)
                </Button>
              ))}
          </div>
        </div>
        <PhotosOperation operationId={id} reference={op.ref ?? ""} photos={photos} modifiable={modifiable} />
        <ParcoursEtapes statut={op.statut ?? "Nouveau"} />
        {op.statut === "Abandonné" && op.motif && <p className="text-sm text-muted-foreground">Motif d&apos;abandon : {op.motif}</p>}
        {echeances.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Dates clés proches">
            {echeances.map((e) => (
              <li key={e.libelle}>
                <Pastille ton={e.joursRestants < 0 ? "danger" : "alerte"} className="whitespace-normal">
                  <CalendarClock className="size-3 shrink-0" aria-hidden="true" />
                  <span>
                    {e.libelle} · {e.joursRestants < 0 ? `dépassée depuis ${-e.joursRestants} j` : e.joursRestants === 0 ? "aujourd'hui" : `dans ${e.joursRestants} j`} ({date(e.date)})
                  </span>
                </Pastille>
              </li>
            ))}
          </ul>
        )}
      </header>

      <nav aria-label="Rubriques de l'opération" className="relative -mx-4 mb-5 overflow-x-auto border-b px-4 lg:mx-0 lg:px-0">
        <ul className="flex min-w-max gap-1">
          {ONGLETS.filter((o) => !("modele" in o) || o.modele === op.modele).map((o) => (
            <li key={o.valeur}>
              <Link
                href={`/immobilier/${op.ref}${o.valeur === "synthese" ? "" : `?onglet=${o.valeur}`}`}
                aria-current={onglet === o.valeur ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-1.5 border-b-2 px-3 text-sm font-medium whitespace-nowrap",
                  onglet === o.valeur ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {o.libelle}
                {compteurs[o.valeur] && <span className="chiffres rounded-full bg-muted px-1.5 text-xs">{compteurs[o.valeur]}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {onglet === "synthese" && (
        <SectionSynthese op={op} id={id} lots={lots.data ?? []} seuils={seuils} modifiable={modifiable} estDirection={estDirection} nouvelle={sp.nouvelle === "1"} profils={profils.data ?? []} />
      )}

      {onglet === "financement" && <SectionFinancement op={op} modifiable={modifiable} />}
      {onglet === "investisseurs" && op.modele === "SPV investisseurs" && <SectionSpv op={op} modifiable={modifiable} />}
      {onglet === "accompagnement" && op.modele === "Accompagnement Club" && <SectionClub op={op} modifiable={modifiable} />}

      {onglet === "scenarios" && (
        <Scenarios
          operationId={id}
          scenarios={scenarios.data ?? []}
          contexte={{ regimeTva: op.regime_tva === "prix_total" ? "prix_total" : "marge", apport: op.apport, montantEmprunte: op.montant_emprunte }}
          tvaTauxPct={op.tva_taux_pct}
          seuils={seuils}
          modifiable={modifiable}
          ecarts={`prudent : revente −${nombre(p.valeur("scenario_prudent_baisse_revente_pct"))} %, travaux +${nombre(p.valeur("scenario_prudent_hausse_travaux_pct"))} %, +${nombre(p.valeur("scenario_prudent_duree_sup_mois"))} mois ; optimiste : revente +${nombre(p.valeur("scenario_optimiste_hausse_revente_pct"))} %, travaux −${nombre(p.valeur("scenario_optimiste_baisse_travaux_pct"))} %`}
        />
      )}

      {onglet === "verifications" && <Verifications verifications={verifications.data ?? []} modifiable={modifiable} />}

      {onglet === "documents" && <SectionDocuments id={id} />}

      {onglet === "chantier" && <SectionChantier chantiers={chantiers.data ?? []} travauxPrevus={op.travaux} statut={op.statut ?? ""} societes={societes} />}

      {onglet === "contacts" && <SectionContacts id={id} contactSourceId={op.contact_source_id} relance={plusJours(aujourdhui, p.valeur("agence_relance_jours") ?? 3)} />}

      {onglet === "historique" && <SectionHistorique ids={[id, ...(lots.data ?? []).map((l) => l.id), ...(scenarios.data ?? []).map((s) => s.id)]} />}
    </>
  );
}

// -----------------------------------------------------------------------------
// Onglets
// -----------------------------------------------------------------------------

type Operation = Database["public"]["Views"]["operations_vue"]["Row"];

async function SectionSynthese({
  op,
  id,
  lots,
  seuils,
  modifiable,
  estDirection,
  nouvelle,
  profils,
}: {
  op: Operation;
  id: string;
  lots: { id: string; nom: string; surface_m2: number | null; prix_vente_fai: number | null; frais_vente: number | null; statut: string }[];
  seuils: Parameters<typeof Calculateur>[0]["seuils"];
  modifiable: boolean;
  estDirection: boolean;
  nouvelle: boolean;
  profils: { id: string; nom: string }[];
}) {
  const { supabase } = await exigerAcces("/immobilier");
  const [{ data: villes }, { data: contacts }] = await Promise.all([
    supabase.from("villes").select("nom").is("archived_at", null).order("nom"),
    supabase.from("contacts").select("id, societe, nom, prenom, type").in("type", ["agence", "apporteur", "vendeur", "notaire"]).is("archived_at", null).order("societe"),
  ]);
  return (
    <div className="grid gap-4">
      <Calculateur
        key={op.updated_at}
        operationId={id}
        nouvelle={nouvelle}
        modifiable={modifiable}
        tvaTauxPct={op.tva_taux_pct}
        seuils={seuils}
        lots={lots}
        editeurLots={<EditeurLots operationId={id} lots={lots} modifiable={modifiable} />}
        initial={{
          prix_demande: op.prix_demande,
          offre_cible: op.offre_cible,
          surface_m2: op.surface_m2,
          frais_notaire: op.frais_notaire,
          frais_notaire_pct: op.frais_notaire_pct,
          travaux: op.travaux,
          financement: op.financement,
          financement_calcule: op.financement_calcule ?? false,
          montant_emprunte: op.montant_emprunte,
          taux_credit_annuel: op.taux_credit_annuel,
          frais_financement: op.frais_financement,
          portage: op.portage,
          revente_fai: op.revente_fai,
          frais_vente: op.frais_vente,
          frais_vente_pct: op.frais_vente_pct,
          duree_mois: op.duree_mois,
          apport: op.apport,
          mode_revente: op.mode_revente === "lots" ? "lots" : "global",
          regime_tva: op.regime_tva === "prix_total" ? "prix_total" : "marge",
        }}
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <FormulaireInfos
          key={op.updated_at}
          operationId={id}
          modifiable={modifiable}
          villes={(villes ?? []).map((v) => v.nom)}
          profils={profils}
          contacts={(contacts ?? []).map((c) => ({ id: c.id, libelle: libelleContact(c) }))}
          initial={{
            titre: op.titre,
            adresse: op.adresse,
            ville: op.ville,
            type: op.type,
            source: op.source,
            contact_source_id: op.contact_source_id,
            lien_annonce: op.lien_annonce,
            potentiel: op.potentiel,
            responsable_id: op.responsable_id,
            prochaine_action: op.prochaine_action,
            echeance: op.echeance,
            documents_complets: op.documents_complets ?? false,
            notes: op.notes,
            date_offre: op.date_offre,
            date_compromis: op.date_compromis,
            date_fin_conditions: op.date_fin_conditions,
            date_acte_achat: op.date_acte_achat,
            date_mise_en_vente: op.date_mise_en_vente,
            date_vente: op.date_vente,
          }}
        />
        <Decision key={op.decision ?? ""} operationId={id} decision={op.decision} estDirection={estDirection} />
      </div>
    </div>
  );
}

async function SectionDocuments({ id }: { id: string }) {
  const { supabase } = await exigerAcces("/immobilier");
  const { data } = await supabase
    .from("medias")
    .select("id, type, legende, pris_le")
    .eq("objet_type", "operation")
    .eq("objet_id", id)
    .neq("type", "photo")
    .is("archived_at", null);
  if (!data?.length)
    return (
      <EtatVide
        Icone={ImageIcon}
        titre="Pas encore de documents"
        description="Les photos de l'annonce et de la visite s'ajoutent en haut de la fiche. Le dépôt de documents (diagnostics, titre de propriété, compromis) arrive dans une prochaine phase."
      />
    );
  return (
    <ul className="grid gap-2">
      {data.map((m) => (
        <li key={m.id} className="rounded-lg border p-3 text-sm">
          {m.legende ?? m.type} · {date(m.pris_le)}
        </li>
      ))}
    </ul>
  );
}

function SectionChantier({
  chantiers,
  travauxPrevus,
  statut,
  societes,
}: {
  societes: Awaited<ReturnType<typeof societesParId>>;
  chantiers: { id: string | null; ref: string | null; nom: string | null; statut: string | null; societe_id: string | null; avancement_reel: number | null; avancement_prevu: number | null; jours_retard: number | null; budget: number | null; depense_ht: number | null; engage_ht: number | null; date_debut: string | null; date_fin_prevue: string | null }[];
  travauxPrevus: number | null;
  statut: string;
}) {
  if (chantiers.length === 0)
    return (
      <EtatVide
        Icone={HardHat}
        titre="Aucun chantier lié"
        description={
          ["Acheté", "En travaux"].includes(statut)
            ? "Cette opération a été achetée avant la création automatique des chantiers : la direction peut en créer un depuis Chantiers."
            : "Le chantier interne (lots types, budget des travaux) sera créé automatiquement quand l'opération passera à « Acheté »."
        }
      />
    );
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {chantiers.map((c) => {
        const consomme = c.depense_ht === null ? null : (c.depense_ht ?? 0) + (c.engage_ht ?? 0);
        return (
          <Card key={c.id} className="gap-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium">
                  <Link href={`/chantiers/${c.ref}`} className="text-primary hover:underline">
                    {c.ref}
                  </Link>{" "}
                  · {c.nom}
                </p>
                <p className="text-xs text-muted-foreground">
                  {date(c.date_debut)} → {date(c.date_fin_prevue)}
                </p>
                {c.societe_id && societes.get(c.societe_id) && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    Réalisé par <PastilleSociete societe={societes.get(c.societe_id)} />
                  </p>
                )}
              </div>
              <Pastille ton={TON_STATUT_CHANTIER[c.statut ?? ""]}>{c.statut}</Pastille>
            </div>
            <BarreAvancement reel={c.avancement_reel} prevu={c.avancement_prevu} libelle={`Avancement de ${c.ref}`} />
            <p className="text-xs text-muted-foreground">
              {nombre(c.avancement_reel)} % réalisé · {nombre(c.avancement_prevu)} % prévu
              {c.jours_retard ? ` · ${c.jours_retard} j de retard estimés` : ""}
            </p>
            <dl className="chiffres grid grid-cols-2 gap-2 border-t pt-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Travaux prévus (opération, TTC)</dt>
                <dd className="font-medium">{euros(travauxPrevus)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Dépensé + engagé (chantier, HT)</dt>
                <dd className="font-medium">{consomme === null ? "Réservé à la direction" : euros(consomme)}</dd>
              </div>
            </dl>
            <Button asChild variant="outline" className="h-10 justify-self-start">
              <Link href={`/chantiers?q=${c.ref}`}>Voir le chantier</Link>
            </Button>
          </Card>
        );
      })}
    </div>
  );
}

async function SectionContacts({ id, contactSourceId, relance }: { id: string; contactSourceId: string | null; relance: string }) {
  const { supabase } = await exigerAcces("/immobilier");
  const [{ data: source }, { data: contacts }, { data: echanges }] = await Promise.all([
    contactSourceId
      ? supabase.from("contacts").select("id, type, societe, nom, prenom, telephone, email, ville").eq("id", contactSourceId).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("contacts").select("id, societe, nom, prenom, type").in("type", ["agence", "apporteur", "vendeur", "notaire", "banque"]).is("archived_at", null).order("societe"),
    supabase
      .from("interactions")
      .select("id, type, date_interaction, resume, resultat, contact_id, contacts(id, societe, nom, prenom), profiles!interactions_created_by_fkey(nom)")
      .or(`and(objet_type.eq.operation,objet_id.eq.${id})${contactSourceId ? `,contact_id.eq.${contactSourceId}` : ""}`)
      .order("date_interaction", { ascending: false })
      .limit(50),
  ]);
  const liste = (contacts ?? []).map((c) => ({ id: c.id, libelle: libelleContact(c), estAgence: c.type === "agence" }));
  const ordonnes = source ? [...liste.filter((c) => c.id === source.id), ...liste.filter((c) => c.id !== source.id)] : liste;

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
      <div className="grid gap-4">
        <Card className="gap-2 p-4">
          <h2 className="text-sm font-semibold">Contact source</h2>
          {source ? (
            <>
              <Link href={`/contacts/${source.id}`} className="font-medium hover:underline">
                {libelleContact(source)}
              </Link>
              <p className="text-xs text-muted-foreground">{[source.type, source.ville].filter(Boolean).join(" · ")}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {source.telephone && (
                  <Button asChild variant="outline" className="h-10 gap-2">
                    <a href={`tel:${source.telephone.replace(/\s/g, "")}`}>
                      <Phone className="size-4" aria-hidden="true" />
                      {source.telephone}
                    </a>
                  </Button>
                )}
                {source.email && (
                  <Button asChild variant="outline" className="h-10 gap-2">
                    <a href={`mailto:${source.email}`}>
                      <Mail className="size-4" aria-hidden="true" />
                      Email
                    </a>
                  </Button>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Aucun. Choisissez-le dans Synthèse → Informations.</p>
          )}
        </Card>
        <Card className="gap-3 p-4">
          <h2 className="text-sm font-semibold">Noter un échange</h2>
          <NoterEchange contacts={ordonnes} objet={{ type: "operation", id }} relanceParDefaut={relance} />
        </Card>
      </div>
      <Card className="gap-3 p-4">
        <h2 className="text-sm font-semibold">Échanges</h2>
        <ListeEchanges
          echanges={(echanges ?? []).map((e) => ({
            id: e.id,
            type: e.type,
            date_interaction: e.date_interaction,
            resume: e.resume,
            resultat: e.resultat,
            auteur: e.profiles?.nom ?? null,
            contact: e.contacts ? { id: e.contacts.id, libelle: libelleContact(e.contacts) } : null,
          }))}
        />
      </Card>
    </div>
  );
}

async function SectionHistorique({ ids }: { ids: string[] }) {
  const { supabase } = await exigerAcces("/immobilier");
  const { data } = await supabase
    .from("journal_activite")
    .select("id, ref, action, resume, created_at, table_name, profiles(nom)")
    .in("record_id", ids)
    .order("created_at", { ascending: false })
    .limit(60);
  return (
    <Card className="p-4 sm:p-5">
      <Historique
        entrees={(data ?? []).map((e) => ({ id: e.id, ref: e.ref, action: e.action, resume: e.resume, created_at: e.created_at, table_name: e.table_name, auteur: e.profiles?.nom ?? null }))}
      />
    </Card>
  );
}
