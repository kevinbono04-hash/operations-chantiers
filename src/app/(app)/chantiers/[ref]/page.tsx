import { Camera, CheckCircle2, HardHat, ListChecks, MapPin, NotebookPen, Paperclip, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Point } from "@/components/commun/point";
import { BarreAvancement } from "@/components/commun/barre-avancement";
import { CarteChiffre } from "@/components/commun/carte-chiffre";
import { EtatVide } from "@/components/commun/etat-vide";
import { Pastille, TON_DEVIS, TON_FACTURE, TON_STATUT_CHANTIER, TON_VALIDATION } from "@/components/commun/pastille";
import { DecisionDepense } from "@/components/finances/decision-depense";
import { type ChantierFacturable, Encaisser, NouvelleFacture } from "@/components/finances/factures";
import { CreerDevis } from "@/components/renovation/creer-devis";
import { Button } from "@/components/ui/button";
import { NouvelleNote, NouveauProbleme, StatutProbleme } from "@/components/chantiers/formulaires";
import { Galerie, type PhotoChantier } from "@/components/chantiers/galerie";
import { KanbanTaches, type TacheChantier } from "@/components/chantiers/kanban-taches";
import { Planning } from "@/components/chantiers/planning";
import { PlanReserves, type Repere } from "@/components/chantiers/plan-reserves";
import { CiblePhotoPage } from "@/components/chantiers/cible-photo-page";
import { StatutChantier } from "@/components/chantiers/statut-chantier";
import { lienItineraire } from "@/components/tableaux/execution";
import { Card } from "@/components/ui/card";
import { avertissementSimultanes, lireChecklist } from "@/lib/chantiers";
import { consommationBudgetPct } from "@/lib/calculs/chantier";
import { factureEnRetard, resteAEncaisser, type StatutFacture } from "@/lib/calculs/finances";
import { construireFil } from "@/lib/fil-chantier";
import { aujourdhuiParis, date, dateHeure, euros, ilYA, pourcent } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { liensPhotos } from "@/lib/photos-serveur";
import { exigerAcces } from "@/lib/session";
import { societesParId } from "@/lib/societes-serveur";
import { PastilleSociete } from "@/components/coque/selecteur-societe";
import { BoutonRapport } from "@/components/chantiers/bouton-rapport";
import { EmettreFacture, PreparerEcheancier } from "@/components/chantiers/echeancier";
import { preparerEcheancier, type TrancheType } from "@/lib/calculs/echeancier";
import { provisionImprevus } from "@/lib/calculs/devis";
import type { Profil } from "@/lib/session";
import type { Database } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

type Client = Awaited<ReturnType<typeof exigerAcces>>["supabase"];

const ONGLETS = [
  { valeur: "apercu", libelle: "Vue d'ensemble" },
  { valeur: "planning", libelle: "Planning" },
  { valeur: "taches", libelle: "Tâches" },
  { valeur: "photos", libelle: "Photos" },
  { valeur: "journal", libelle: "Journal" },
  { valeur: "problemes", libelle: "Problèmes" },
  { valeur: "finances", libelle: "Finances" },
  { valeur: "fil", libelle: "Fil d'activité" },
] as const;
type Onglet = (typeof ONGLETS)[number]["valeur"];

const TON_GRAVITE = { Faible: "discret", Moyenne: "info", Haute: "alerte", Bloquante: "danger" } as const;

export async function generateMetadata({ params }: PageProps<"/chantiers/[ref]">): Promise<Metadata> {
  const { ref } = await params;
  return { title: decodeURIComponent(ref).toUpperCase() };
}

export default async function PageChantier({ params, searchParams }: PageProps<"/chantiers/[ref]">) {
  const { supabase, profil } = await exigerAcces("/chantiers");
  const ref = decodeURIComponent((await params).ref).toUpperCase();
  const sp = await searchParams;
  // Les finances du chantier : direction et conducteurs de travaux (ceux qui voient les coûts).
  const voitFinances = profil.role === "direction" || profil.role === "execution";
  const onglets = ONGLETS.filter((o) => o.valeur !== "finances" || voitFinances);
  const onglet: Onglet = onglets.some((o) => o.valeur === sp.onglet) ? (sp.onglet as Onglet) : "apercu";
  const ajout = sp.ajout === "1";

  const { data: ch } = await supabase.from("chantiers_vue").select("*").eq("ref", ref).is("archived_at", null).maybeSingle();
  if (!ch?.id) notFound();
  const id = ch.id;

  const direction = profil.role === "direction";
  const terrain = direction || profil.role === "execution";
  const ctx: Ctx = { supabase, profil, direction };

  const [lotsR, nbTaches, nbPhotos, responsable, operationLiee, societes] = await Promise.all([
    supabase.from("lots_vue").select("id, nom, ordre, budget, depense_ht, avancement_reel").eq("chantier_id", id).is("archived_at", null).order("ordre"),
    supabase.from("taches").select("*", { count: "exact", head: true }).eq("chantier_id", id).is("archived_at", null),
    supabase.from("medias").select("*", { count: "exact", head: true }).eq("chantier_id", id).eq("type", "photo")
      .neq("objet_type", "depense").is("archived_at", null),
    ch.responsable_id ? supabase.from("profiles").select("nom").eq("id", ch.responsable_id).maybeSingle() : Promise.resolve({ data: null }),
    // L'opération servie par ce chantier (invisible pour les rôles qui ne voient pas l'immobilier).
    ch.operation_id
      ? supabase.from("operations").select("ref, societe_id, modele").eq("id", ch.operation_id).maybeSingle()
      : Promise.resolve({ data: null }),
    societesParId(),
  ]);
  const op = operationLiee.data;
  const societeChantier = ch.societe_id ? societes.get(ch.societe_id) : undefined;
  const societeOperation = op?.societe_id ? societes.get(op.societe_id) : undefined;
  const opClub = op?.modele === "Accompagnement Club" || societeOperation?.activite === "Club";
  const lots = (lotsR.data ?? []).filter((l): l is typeof l & { id: string; nom: string } => !!l.id && !!l.nom);
  const compteurs: Partial<Record<Onglet, number>> = {
    taches: nbTaches.count ?? 0,
    photos: nbPhotos.count ?? 0,
    problemes: ch.nb_problemes_ouverts ?? 0,
  };

  return (
    <>
      <CiblePhotoPage chantierId={id} />
      <header className="mb-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">
              <Link href="/chantiers" className="hover:underline">
                Chantiers
              </Link>{" "}
              / {ch.ref} · {ch.operation_id ? "Opération interne" : "Client"}
            </p>
            <h1 className="text-xl font-semibold tracking-tight lg:text-2xl">{ch.nom}</h1>
            {(societeChantier || op) && (
              <p data-testid="liens-societes" className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                {societeChantier && (
                  <span className="inline-flex items-center gap-1.5">
                    Réalisé par <PastilleSociete societe={societeChantier} />
                  </span>
                )}
                {op && (
                  <span className="inline-flex items-center gap-1.5">
                    {societeChantier && <span aria-hidden="true">·</span>}
                    Pour{" "}
                    <Link href={`/immobilier/${op.ref}${opClub ? "?onglet=accompagnement" : ""}`} className="font-medium text-primary hover:underline">
                      {op.ref}
                    </Link>
                    {societeOperation && <PastilleSociete societe={societeOperation} />}
                    {opClub && <span>(accompagnement du Club)</span>}
                  </span>
                )}
              </p>
            )}
            {(ch.adresse || ch.ville) && (
              <a
                href={lienItineraire(ch.adresse, ch.ville, ch.latitude, ch.longitude)}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-9 items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
              >
                <MapPin className="size-4 shrink-0" aria-hidden="true" />
                {[ch.adresse, ch.ville].filter(Boolean).join(", ")}
              </a>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <BoutonRapport chantierRef={ch.ref ?? ref} />
            {direction ? (
              <StatutChantier id={id} statut={ch.statut ?? "À préparer"} avertissement={await avertissement(supabase, ch.statut)} />
            ) : (
              <Pastille ton={TON_STATUT_CHANTIER[ch.statut ?? ""]}>{ch.statut}</Pastille>
            )}
          </div>
        </div>
        <div className="max-w-xl space-y-1.5">
          <BarreAvancement reel={ch.avancement_reel} prevu={ch.avancement_prevu} libelle={`Avancement ${ch.ref}`} />
          <p className="chiffres flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
            <span>
              {pourcent(ch.avancement_reel, 0)} réalisé · {pourcent(ch.avancement_prevu, 0)} prévu
              {(ch.jours_retard ?? 0) > 0 && <span className="text-warning-foreground"> · {ch.jours_retard} j de retard estimés</span>}
            </span>
            <span>
              {date(ch.date_debut)} → {date(ch.date_fin_prevue)}
            </span>
          </p>
        </div>
      </header>

      <nav aria-label="Rubriques du chantier" className="relative -mx-4 mb-5 overflow-x-auto border-b px-4 lg:mx-0 lg:px-0">
        <ul className="flex min-w-max gap-1">
          {onglets.map((o) => (
            <li key={o.valeur}>
              <Link
                href={`/chantiers/${ch.ref}${o.valeur === "apercu" ? "" : `?onglet=${o.valeur}`}`}
                aria-current={onglet === o.valeur ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-1.5 border-b-2 px-3 text-sm font-medium whitespace-nowrap",
                  onglet === o.valeur ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {o.libelle}
                {!!compteurs[o.valeur] && <span className="chiffres rounded-full bg-muted px-1.5 text-xs">{compteurs[o.valeur]}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {onglet === "apercu" && (
        <SectionApercu
          ctx={ctx}
          id={id}
          ch={ch}
          lots={lots}
          responsable={responsable.data?.nom ?? null}
        />
      )}
      {onglet === "planning" && <SectionPlanning ctx={ctx} id={id} lots={lots} />}
      {onglet === "taches" && <SectionTaches ctx={ctx} id={id} lots={lots} terrain={terrain} />}
      {onglet === "photos" && <SectionPhotos ctx={ctx} id={id} chantierRef={ch.ref ?? ""} lots={lots} terrain={terrain} />}
      {onglet === "journal" && <SectionJournal ctx={ctx} id={id} terrain={terrain} ouvrir={ajout} />}
      {onglet === "problemes" && <SectionProblemes ctx={ctx} id={id} terrain={terrain} ouvrir={ajout} />}
      {onglet === "finances" && <SectionFinances ctx={ctx} id={id} ch={ch} />}
      {onglet === "fil" && <SectionFil ctx={ctx} id={id} chantierRef={ch.ref ?? ""} />}
    </>
  );
}

async function avertissement(s: Client, statut: string | null) {
  if (statut === "En cours") return null;
  const [p, enCours] = await Promise.all([
    lireParametres(),
    s.from("chantiers").select("*", { count: "exact", head: true }).eq("statut", "En cours").is("archived_at", null),
  ]);
  return avertissementSimultanes(enCours.count ?? 0, p.valeur("chantiers_simultanes_max"));
}

// ---------------------------------------------------------------------------
// Vue d'ensemble
// ---------------------------------------------------------------------------
async function SectionApercu({
  ctx: { supabase },
  id,
  ch,
  lots,
  responsable,
}: {
  ctx: Ctx;
  id: string;
  ch: LigneChantier;
  lots: Lot[];
  responsable: string | null;
}) {
  const [photos, problemes, operation, p] = await Promise.all([
    supabase
      .from("medias")
      .select("id, miniature_path, bucket_path, legende")
      .eq("chantier_id", id)
      .eq("type", "photo")
      .neq("objet_type", "depense")
      .is("archived_at", null)
      .order("pris_le", { ascending: false })
      .limit(4),
    supabase
      .from("problemes")
      .select("id, titre, gravite, statut, created_at")
      .eq("chantier_id", id)
      .neq("statut", "Résolu")
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(5),
    ch.operation_id ? supabase.from("operations").select("ref, titre").eq("id", ch.operation_id).maybeSingle() : Promise.resolve({ data: null }),
    lireParametres(),
  ]);
  // Provision pour imprévus (Paramètres) : réservée sur le budget, elle ne change pas le reste affiché.
  const provision = ch.budget !== null ? provisionImprevus(ch.budget, p.valeur("provision_imprevus_pct")) : 0;
  const resteApresImprevus = ch.reste_budget !== null ? ch.reste_budget - provision : null;
  const liens = await liensPhotos(supabase, (photos.data ?? []).map((p) => p.miniature_path ?? p.bucket_path));
  const consomme = consommationBudgetPct(ch.budget, ch.depense_ht ?? 0, ch.engage_ht ?? 0);

  return (
    <div className="grid gap-4 lg:grid-cols-3 lg:items-start">
      {ch.budget !== null && (
        <section aria-label="Budget" className="grid grid-cols-2 gap-3 lg:col-span-3 lg:grid-cols-4">
          <CarteChiffre libelle="Budget (HT)" valeur={euros(ch.budget)} detail={consomme === null ? undefined : `${pourcent(consomme, 0)} consommé`} />
          <CarteChiffre libelle="Payé (HT)" valeur={euros(ch.depense_ht)} />
          <CarteChiffre libelle="Engagé (HT)" valeur={euros(ch.engage_ht)} />
          <CarteChiffre
            libelle="Reste au budget"
            valeur={euros(ch.reste_budget)}
            detail={provision > 0 && resteApresImprevus !== null ? `${euros(resteApresImprevus)} après imprévus (${euros(provision)})` : undefined}
            ton={ch.reste_budget !== null && ch.reste_budget < 0 ? "danger" : resteApresImprevus !== null && resteApresImprevus < 0 ? "alerte" : undefined}
          />
        </section>
      )}

      <Card className="gap-3 p-4 lg:col-span-2">
        <h2 className="font-semibold">Lots</h2>
        {lots.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun lot.</p>
        ) : (
          <ul className="divide-y">
            {lots.map((l) => (
              <li key={l.id} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-2.5 text-sm">
                <span className="font-medium">{l.nom}</span>
                <span className="chiffres text-xs text-muted-foreground">
                  {l.budget !== null ? `${euros(l.depense_ht)} / ${euros(l.budget)}` : pourcent(l.avancement_reel, 0)}
                </span>
                <div className="col-span-2">
                    <BarreAvancement reel={l.avancement_reel} prevu={null} libelle={`Avancement du lot ${l.nom}`} />
                  </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="gap-2 p-4 text-sm">
        <h2 className="font-semibold">Informations</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
          <dt className="text-muted-foreground">Responsable</dt>
          <dd>{responsable ?? "—"}</dd>
          <dt className="text-muted-foreground">Début</dt>
          <dd>{date(ch.date_debut)}</dd>
          <dt className="text-muted-foreground">Fin prévue</dt>
          <dd>{date(ch.date_fin_prevue)}</dd>
          {ch.date_fin_reelle && (
            <>
              <dt className="text-muted-foreground">Fin réelle</dt>
              <dd>{date(ch.date_fin_reelle)}</dd>
            </>
          )}
          {operation.data && (
            <>
              <dt className="text-muted-foreground">Opération</dt>
              <dd>
                <Link href={`/immobilier/${operation.data.ref}?onglet=chantier`} className="text-primary hover:underline">
                  {operation.data.ref}
                </Link>{" "}
                {operation.data.titre}
              </dd>
            </>
          )}
          {ch.devis_ht !== null && (
            <>
              <dt className="text-muted-foreground">Devis</dt>
              <dd className="chiffres">{euros(ch.devis_ht)} HT</dd>
              <dt className="text-muted-foreground">Encaissé</dt>
              <dd className="chiffres">{euros(ch.encaisse)} TTC</dd>
            </>
          )}
        </dl>
      </Card>

      <Card className="gap-3 p-4 lg:col-span-2">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Dernières photos</h2>
          <Link href={`/chantiers/${ch.ref}?onglet=photos`} className="text-sm text-primary hover:underline">
            Toutes
          </Link>
        </div>
        {(photos.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">Pas encore de photo : bouton « + » puis « Photo ».</p>
        ) : (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(photos.data ?? []).map((p) => (
              <li key={p.id} className="aspect-[4/3] overflow-hidden rounded-lg bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element -- lien temporaire vers un bucket privé */}
                <img src={liens.get(p.miniature_path ?? p.bucket_path)} alt={p.legende ?? "Photo du chantier"} className="size-full object-cover" />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="gap-2 p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Problèmes ouverts</h2>
          <Link href={`/chantiers/${ch.ref}?onglet=problemes`} className="text-sm text-primary hover:underline">
            Tous
          </Link>
        </div>
        {(problemes.data ?? []).length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="size-4 text-success" aria-hidden="true" /> Aucun problème ouvert.
          </p>
        ) : (
          <ul className="divide-y text-sm">
            {(problemes.data ?? []).map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{p.titre}</span>
                  <span className="text-xs text-muted-foreground">{ilYA(p.created_at)}</span>
                </span>
                <Pastille ton={TON_GRAVITE[p.gravite as keyof typeof TON_GRAVITE]}>{p.gravite}</Pastille>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Finances : dépenses (tous ceux qui voient les coûts), devis, avenants et factures (direction)
// ---------------------------------------------------------------------------
async function SectionFinances({ ctx: { supabase, direction }, id, ch }: { ctx: Ctx; id: string; ch: LigneChantier }) {
  const aujourdhui = aujourdhuiParis();
  const [depenses, devis, factures, p, tranches] = await Promise.all([
    supabase
      .from("depenses")
      .select("id, libelle, montant_ht, statut, validation_statut, motif_refus, date_depense, justificatif_media_id, lots(nom), profiles!depenses_proposee_par_fkey(nom)")
      .eq("chantier_id", id)
      .is("archived_at", null)
      .order("date_depense", { ascending: false })
      .order("created_at", { ascending: false }),
    direction
      ? supabase
          .from("devis_vue")
          .select("id, ref, type, version, statut, objet, total_ht, marge_pct, tva_taux, acompte_pct, date_devis")
          .eq("chantier_id", id)
          .is("archived_at", null)
          .order("type")
          .order("ref")
      : Promise.resolve({ data: [] }),
    direction
      ? supabase
          .from("factures")
          .select("id, ref, type, libelle, montant_ht, montant_ttc, emise_le, echeance, statut, encaissements(montant, archived_at)")
          .eq("chantier_id", id)
          .is("archived_at", null)
          .order("emise_le", { ascending: true })
      : Promise.resolve({ data: [] }),
    lireParametres(),
    direction
      ? supabase.from("echeancier_type").select("libelle, moment, type_facture, pct").is("archived_at", null).order("ordre")
      : Promise.resolve({ data: [] }),
  ]);
  const listeDepenses = depenses.data ?? [];
  const listeDevis = devis.data ?? [];
  const initial = listeDevis.find((d) => d.type === "Devis" && d.statut === "Accepté");
  const facturable: ChantierFacturable = {
    id,
    ref: ch.ref ?? "",
    nom: ch.nom ?? "",
    devisHt: ch.devis_ht,
    tvaPct: initial?.tva_taux ?? null,
    acomptePct: initial?.acompte_pct ?? null,
  };
  const apercuEcheancier =
    direction && (factures.data ?? []).length === 0 && ch.devis_ht
      ? preparerEcheancier((tranches.data ?? []) as TrancheType[], {
          montantHt: ch.devis_ht,
          tvaPct: facturable.tvaPct ?? p.valeur("tva_taux") ?? 20,
          aujourdhui,
          debut: ch.date_debut,
          fin: ch.date_fin_prevue,
        })
      : [];

  return (
    <div className="space-y-5">
      <section aria-label="Chiffres du chantier" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CarteChiffre libelle="Budget (HT)" valeur={euros(ch.budget)} />
        <CarteChiffre libelle="Dépensé et engagé (HT)" valeur={euros((ch.depense_ht ?? 0) + (ch.engage_ht ?? 0))} />
        {direction ? (
          <>
            <CarteChiffre libelle="Facturé (TTC)" valeur={euros(ch.facture_ttc)} detail={ch.devis_ht !== null ? `Devis ${euros(ch.devis_ht)} HT` : undefined} />
            <CarteChiffre
              libelle="Reste à encaisser"
              valeur={euros(ch.reste_a_encaisser)}
              detail={`${euros(ch.encaisse)} encaissés`}
              ton={(ch.reste_a_encaisser ?? 0) > 0 ? "alerte" : undefined}
            />
          </>
        ) : (
          <CarteChiffre libelle="Reste au budget" valeur={euros(ch.reste_budget)} ton={ch.reste_budget !== null && ch.reste_budget < 0 ? "danger" : undefined} />
        )}
      </section>

      <Card className="gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Dépenses</h2>
          <Button asChild variant="outline" className="h-11 gap-2 lg:h-9">
            <Link href={`/depenses/nouvelle?chantier=${id}`}>
              <Plus className="size-4" aria-hidden="true" /> Nouvelle dépense
            </Link>
          </Button>
        </div>
        {listeDepenses.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune dépense sur ce chantier.</p>
        ) : (
          <ul className="divide-y text-sm" aria-label="Dépenses du chantier">
            {listeDepenses.map((d) => (
              <li key={d.id} className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-medium">
                    <span className="truncate">{d.libelle}</span>
                    {d.justificatif_media_id && <Paperclip className="size-3.5 shrink-0 text-muted-foreground" aria-label="Justificatif joint" />}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[d.lots?.nom, date(d.date_depense), d.statut === "Payé" ? "payée" : "engagée", d.profiles?.nom].filter(Boolean).join(" · ")}
                  </span>
                  {d.validation_statut === "Refusée" && d.motif_refus && <span className="mt-0.5 block text-xs text-destructive">Motif : {d.motif_refus}</span>}
                </span>
                <span className="flex flex-col items-end gap-1">
                  <span className="chiffres font-semibold">{euros(d.montant_ht, true)} HT</span>
                  {d.validation_statut !== "Non requise" && <Pastille ton={TON_VALIDATION[d.validation_statut]}>{d.validation_statut}</Pastille>}
                </span>
                {direction && d.validation_statut === "En attente" && (
                  <div className="w-full sm:w-auto">
                    <DecisionDepense id={d.id} libelle={d.libelle} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {direction && (
        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          <Card className="gap-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Devis et avenants</h2>
              <CreerDevis chantierId={id} libelle="Nouvel avenant" />
            </div>
            {listeDevis.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun devis rattaché à ce chantier.</p>
            ) : (
              <ul className="divide-y text-sm" aria-label="Devis et avenants">
                {listeDevis.map((d) => (
                  <li key={d.id} className="flex min-h-12 items-center gap-3 py-2">
                    <span className="min-w-0 flex-1">
                      <Link href={`/renovation/devis/${d.ref}`} className="font-medium text-primary hover:underline">
                        {d.ref}
                      </Link>{" "}
                      <span className="text-muted-foreground">· {d.type === "Avenant" ? (d.objet ?? "Avenant") : "Devis initial"}</span>
                      <span className="block text-xs text-muted-foreground">
                        {date(d.date_devis)} · marge {pourcent(d.marge_pct, 0)}
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <span className="chiffres font-semibold">{euros(d.total_ht)} HT</span>
                      <Pastille ton={TON_DEVIS[d.statut ?? ""]}>{d.statut}</Pastille>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="gap-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Factures</h2>
              {ch.statut !== "Terminé" && (
                <div className="flex flex-wrap gap-2">
                  {apercuEcheancier.length > 0 && <PreparerEcheancier chantierId={id} apercu={apercuEcheancier} />}
                  <NouvelleFacture chantiers={[facturable]} aujourdhui={aujourdhui} tvaDefaut={p.valeur("tva_taux") ?? 20} acompteDefaut={p.valeur("acompte_min") ?? 30} />
                </div>
              )}
            </div>
            {(factures.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune facture émise.</p>
            ) : (
              <ul className="divide-y text-sm" aria-label="Factures du chantier">
                {(factures.data ?? []).map((f) => {
                  const encaisse = f.encaissements.filter((e) => !e.archived_at).reduce((t, e) => t + e.montant, 0);
                  const reste = resteAEncaisser(f.montant_ttc, encaisse);
                  const enRetard = factureEnRetard(f.echeance, f.statut as StatutFacture, aujourdhui);
                  return (
                    <li key={f.id} className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{f.ref}</span> <span className="text-muted-foreground">· {f.libelle ?? f.type}</span>
                        <span className="block text-xs text-muted-foreground">
                          {f.statut === "Brouillon" ? `Prévue le ${date(f.emise_le)}` : `Émise le ${date(f.emise_le)}`}
                          {f.statut !== "Brouillon" && f.echeance && ` · échéance ${date(f.echeance)}`}
                        </span>
                      </span>
                      <span className="flex flex-col items-end gap-1">
                        <span className="chiffres font-semibold">{euros(f.montant_ttc, true)} TTC</span>
                        <span className="flex gap-1">
                          {enRetard && <Pastille ton="danger">En retard</Pastille>}
                          <Pastille ton={TON_FACTURE[f.statut]}>{f.statut}</Pastille>
                        </span>
                      </span>
                      {f.statut === "Brouillon" && (
                        <div className="w-full sm:w-auto">
                          <EmettreFacture id={f.id} reference={f.ref ?? ""} />
                        </div>
                      )}
                      {reste > 0 && f.statut !== "Annulée" && f.statut !== "Brouillon" && (
                        <div className="w-full sm:w-auto">
                          <Encaisser factureId={f.id} reference={f.ref ?? ""} reste={reste} aujourdhui={aujourdhui} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}


// ---------------------------------------------------------------------------
// Planning et tâches
// ---------------------------------------------------------------------------
async function lireTaches(supabase: Client, chantierId: string) {
  const { data } = await supabase
    .from("taches")
    .select(
      "id, titre, description, lot_id, zone, debut, fin, depend_de, statut, avancement, priorite, ordre, checklist, assigne_profil_id, assigne_sous_traitant_id, profiles!taches_assigne_profil_id_fkey(nom), sous_traitants(contacts(societe, nom))",
    )
    .eq("chantier_id", chantierId)
    .is("archived_at", null)
    .order("ordre");
  return (data ?? []).map(
    (t): TacheChantier => ({
      id: t.id,
      titre: t.titre,
      description: t.description,
      lot_id: t.lot_id,
      zone: t.zone,
      debut: t.debut,
      fin: t.fin,
      depend_de: t.depend_de,
      statut: t.statut,
      avancement: t.avancement,
      priorite: t.priorite,
      checklist: lireChecklist(t.checklist),
      assigne_profil_id: t.assigne_profil_id,
      assigne_sous_traitant_id: t.assigne_sous_traitant_id,
      assigne: t.profiles?.nom ?? t.sous_traitants?.contacts?.societe ?? t.sous_traitants?.contacts?.nom ?? null,
    }),
  );
}

async function SectionPlanning({ ctx, id, lots }: { ctx: Ctx; id: string; lots: Lot[] }) {
  const taches = await lireTaches(ctx.supabase, id);
  if (taches.length === 0) return <EtatVide Icone={ListChecks} titre="Aucune tâche" description="Créez les tâches dans l'onglet « Tâches » : elles apparaîtront ici." />;
  return <Planning taches={taches} lots={lots.map((l) => ({ id: l.id, nom: l.nom }))} modifiable={ctx.direction} />;
}

async function SectionTaches({ ctx: { supabase, direction }, id, lots, terrain }: { ctx: Ctx; id: string; lots: Lot[]; terrain: boolean }) {
  const [taches, personnes, sousTraitants] = await Promise.all([
    lireTaches(supabase, id),
    direction ? supabase.from("profiles").select("id, nom").in("role", ["direction", "execution"]).eq("actif", true).order("nom") : Promise.resolve({ data: [] }),
    direction ? supabase.from("sous_traitants").select("id, contacts(societe, nom)").is("archived_at", null) : Promise.resolve({ data: [] }),
  ]);
  return (
    <KanbanTaches
      chantierId={id}
      taches={taches}
      lots={lots.map((l) => ({ id: l.id, nom: l.nom }))}
      direction={direction}
      terrain={terrain}
      personnes={(personnes.data ?? []).map((p) => ({ id: p.id, nom: p.nom }))}
      sousTraitants={(sousTraitants.data ?? []).map((s) => ({ id: s.id, nom: s.contacts?.societe ?? s.contacts?.nom ?? "Sous-traitant" }))}
    />
  );
}

// ---------------------------------------------------------------------------
// Photos
// ---------------------------------------------------------------------------
async function SectionPhotos({ ctx: { supabase, direction, profil }, id, chantierRef, lots, terrain }: { ctx: Ctx; id: string; chantierRef: string; lots: Lot[]; terrain: boolean }) {
  const { data } = await supabase
    .from("medias")
    .select("id, bucket_path, miniature_path, annotation_path, legende, zone, etiquette, lot_id, pris_le, auteur_id, profiles!medias_auteur_id_fkey(nom)")
    .eq("chantier_id", id)
    .eq("type", "photo")
      .neq("objet_type", "depense")
    .is("archived_at", null)
    .order("pris_le", { ascending: false });
  const medias = data ?? [];
  const liens = await liensPhotos(supabase, medias.flatMap((m) => [m.bucket_path, m.miniature_path, m.annotation_path]));
  const photos: PhotoChantier[] = medias.map((m) => ({
    id: m.id,
    lot_id: m.lot_id,
    zone: m.zone,
    etiquette: m.etiquette,
    legende: m.legende,
    pris_le: m.pris_le,
    auteur: m.profiles?.nom ?? null,
    modifiable: direction || m.auteur_id === profil.id,
    miniature: liens.get(m.miniature_path ?? m.bucket_path) ?? "",
    originale: liens.get(m.bucket_path) ?? "",
    annotee: m.annotation_path ? (liens.get(m.annotation_path) ?? null) : null,
  }));
  return <Galerie chantierId={id} chantierRef={chantierRef} photos={photos} lots={lots.map((l) => ({ id: l.id, nom: l.nom }))} terrain={terrain} />;
}

// ---------------------------------------------------------------------------
// Journal, problèmes, fil
// ---------------------------------------------------------------------------
async function SectionJournal({ ctx: { supabase }, id, terrain, ouvrir }: { ctx: Ctx; id: string; terrain: boolean; ouvrir: boolean }) {
  const { data } = await supabase
    .from("journal_chantier")
    .select("id, date_journal, meteo, presents, texte, created_at, profiles!journal_chantier_auteur_id_fkey(nom)")
    .eq("chantier_id", id)
    .is("archived_at", null)
    .order("date_journal", { ascending: false })
    .order("created_at", { ascending: false });
  const notes = data ?? [];
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <section aria-label="Journal de chantier" className="space-y-3">
        {notes.length === 0 ? (
          <EtatVide Icone={NotebookPen} titre="Journal vide" description="Les notes du terrain apparaîtront ici, jour après jour." />
        ) : (
          notes.map((n) => (
            <Card key={n.id} className="gap-1.5 p-4">
              <p className="text-xs text-muted-foreground">
                {date(n.date_journal)} · {n.profiles?.nom ?? "—"}
                {n.meteo && ` · ${n.meteo}`}
              </p>
              <p className="text-sm whitespace-pre-line">{n.texte}</p>
              {n.presents && <p className="text-xs text-muted-foreground">Présents : {n.presents}</p>}
            </Card>
          ))
        )}
      </section>
      {terrain && <NouvelleNote chantierId={id} ouvert={ouvrir} />}
    </div>
  );
}

async function SectionProblemes({ ctx: { supabase }, id, terrain, ouvrir }: { ctx: Ctx; id: string; terrain: boolean; ouvrir: boolean }) {
  const [pbs, taches, plans] = await Promise.all([
    supabase
      .from("problemes")
      .select("id, titre, description, gravite, statut, zone, est_reserve, created_at, resolu_le, tache_id, plan_media_id, plan_x, plan_y, profiles!problemes_created_by_fkey(nom)")
      .eq("chantier_id", id)
      .is("archived_at", null)
      .order("statut")
      .order("created_at", { ascending: false }),
    supabase.from("taches").select("id, titre").eq("chantier_id", id).is("archived_at", null).order("ordre"),
    supabase.from("medias").select("id, bucket_path").eq("chantier_id", id).eq("type", "plan").is("archived_at", null).order("created_at", { ascending: false }).limit(1),
  ]);
  const liste = pbs.data ?? [];
  const titres = new Map((taches.data ?? []).map((t) => [t.id, t.titre]));
  const planMedia = plans.data?.[0] ?? null;
  const urlPlan = planMedia ? ((await liensPhotos(supabase, [planMedia.bucket_path])).get(planMedia.bucket_path) ?? null) : null;
  // Les repères du plan courant, numérotés dans l'ordre de la liste.
  const reperes: Repere[] = liste
    .filter((p) => planMedia && p.plan_media_id === planMedia.id && p.plan_x !== null && p.plan_y !== null)
    .map((p, i) => ({
      id: p.id,
      numero: i + 1,
      titre: p.titre,
      x: p.plan_x ?? 0,
      y: p.plan_y ?? 0,
      resolu: p.statut === "Résolu",
      grave: p.gravite === "Haute" || p.gravite === "Bloquante",
    }));
  const numeros = new Map(reperes.map((r) => [r.id, r.numero]));
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <section aria-label="Problèmes et réserves" className="space-y-3">
        <PlanReserves chantierId={id} plan={urlPlan} reperes={reperes} peutModifier={terrain} />
        {liste.length === 0 ? (
          <EtatVide Icone={CheckCircle2} titre="Aucun problème" description="Rien à signaler sur ce chantier." />
        ) : (
          liste.map((p) => (
            <Card key={p.id} className={cn("gap-2 p-4", p.statut === "Résolu" && "opacity-70")}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium">
                    {numeros.has(p.id) && (
                      <span className="chiffres mr-1.5 inline-flex size-5 items-center justify-center rounded-full bg-muted text-xs" title="Repère sur le plan">
                        {numeros.get(p.id)}
                      </span>
                    )}
                    {p.titre}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {p.profiles?.nom ?? "—"} · {dateHeure(p.created_at)}
                    {p.zone && ` · ${p.zone}`}
                    {p.tache_id && titres.get(p.tache_id) && ` · ${titres.get(p.tache_id)}`}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap justify-end gap-1">
                  {p.est_reserve && <Pastille ton="info">Réserve</Pastille>}
                  <Pastille ton={TON_GRAVITE[p.gravite as keyof typeof TON_GRAVITE]}>{p.gravite}</Pastille>
                </div>
              </div>
              {p.description && <p className="text-sm whitespace-pre-line text-muted-foreground">{p.description}</p>}
              {terrain ? (
                <StatutProbleme id={p.id} statut={p.statut} />
              ) : (
                <Pastille ton={p.statut === "Résolu" ? "bon" : "alerte"}>{p.statut}</Pastille>
              )}
              {p.resolu_le && <p className="text-xs text-muted-foreground">Résolu le {date(p.resolu_le)}</p>}
            </Card>
          ))
        )}
      </section>
      {terrain && (
        <NouveauProbleme chantierId={id} taches={taches.data ?? []} ouvert={ouvrir} plan={planMedia && urlPlan ? { id: planMedia.id, url: urlPlan } : null} />
      )}
    </div>
  );
}

async function SectionFil({ ctx: { supabase }, id, chantierRef }: { ctx: Ctx; id: string; chantierRef: string }) {
  const [notes, pbs, taches, photos] = await Promise.all([
    supabase
      .from("journal_chantier")
      .select("id, created_at, meteo, texte, profiles!journal_chantier_auteur_id_fkey(nom)")
      .eq("chantier_id", id)
      .is("archived_at", null),
    supabase
      .from("problemes")
      .select("id, created_at, titre, gravite, resolu_le, profiles!problemes_created_by_fkey(nom)")
      .eq("chantier_id", id)
      .is("archived_at", null),
    supabase.from("taches").select("id, titre, statut, updated_at").eq("chantier_id", id).eq("statut", "Terminée").is("archived_at", null),
    supabase
      .from("medias")
      .select("id, pris_le, miniature_path, bucket_path, legende, profiles!medias_auteur_id_fkey(nom)")
      .eq("chantier_id", id)
      .eq("type", "photo")
      .neq("objet_type", "depense")
      .is("archived_at", null),
  ]);
  const fil = construireFil({
    notes: (notes.data ?? []).map((n) => ({ id: n.id, created_at: n.created_at, auteur: n.profiles?.nom ?? null, texte: n.texte, meteo: n.meteo })),
    problemes: (pbs.data ?? []).map((p) => ({ id: p.id, created_at: p.created_at, auteur: p.profiles?.nom ?? null, titre: p.titre, gravite: p.gravite, resolu_le: p.resolu_le })),
    taches: taches.data ?? [],
    photos: (photos.data ?? []).map((p) => ({ id: p.id, pris_le: p.pris_le, auteur: p.profiles?.nom ?? null })),
  });
  const parId = new Map((photos.data ?? []).map((p) => [p.id, p]));
  const liens = await liensPhotos(supabase, (photos.data ?? []).map((p) => p.miniature_path ?? p.bucket_path));
  if (fil.length === 0) return <EtatVide Icone={HardHat} titre="Rien pour l'instant" description="Notes, photos, problèmes et tâches terminées s'afficheront ici." />;

  return (
    <ol className="relative max-w-2xl space-y-4 border-l pl-5" aria-label={`Fil d'activité de ${chantierRef}`}>
      {fil.map((e) => (
        <li key={e.cle} className="relative">
          <span className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full bg-primary ring-4 ring-background" aria-hidden="true" />
          <p className="text-xs text-muted-foreground">{dateHeure(e.date)}</p>
          {e.type === "note" && (
            <p className="text-sm">
              <NotebookPen className="mr-1 inline size-3.5" aria-hidden="true" />
              <span className="font-medium">{e.auteur ?? "—"}</span> : {e.texte}
            </p>
          )}
          {e.type === "probleme" && (
            <p className="text-sm">
              <Point className="mr-1 size-3.5 align-[-2px] text-warning" />
              Problème signalé par {e.auteur ?? "—"} : <span className="font-medium">{e.titre}</span> ({e.gravite.toLowerCase()})
            </p>
          )}
          {e.type === "resolution" && (
            <p className="text-sm">
              <CheckCircle2 className="mr-1 inline size-3.5 text-success" aria-hidden="true" />
              Problème résolu : <span className="font-medium">{e.titre}</span>
            </p>
          )}
          {e.type === "tache" && (
            <p className="text-sm">
              <ListChecks className="mr-1 inline size-3.5 text-success" aria-hidden="true" />
              Tâche terminée : <span className="font-medium">{e.titre}</span>
            </p>
          )}
          {e.type === "photos" && (
            <div className="space-y-1.5">
              <p className="text-sm">
                <Camera className="mr-1 inline size-3.5" aria-hidden="true" />
                {e.ids.length > 1 ? `${e.ids.length} photos` : "1 photo"} par {e.auteur ?? "—"}
              </p>
              <div className="flex gap-1.5 overflow-x-auto">
                {e.ids.slice(0, 6).map((pid) => {
                  const p = parId.get(pid);
                  const url = p ? liens.get(p.miniature_path ?? p.bucket_path) : undefined;
                  return url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- lien temporaire vers un bucket privé
                    <img key={pid} src={url} alt={p?.legende ?? "Photo"} className="h-16 w-20 shrink-0 rounded-md object-cover" />
                  ) : null;
                })}
              </div>
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

type Lot = { id: string; nom: string; ordre: number | null; budget: number | null; depense_ht: number | null; avancement_reel: number | null };
type LigneChantier = Database["public"]["Views"]["chantiers_vue"]["Row"];
type Ctx = { supabase: Client; profil: Profil; direction: boolean };
