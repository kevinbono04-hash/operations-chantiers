import { DecisionDepense } from "@/components/finances/decision-depense";
import { MurPhotos, type PhotoMur } from "@/components/photos/mur-photos";
import { liensPhotos } from "@/lib/photos-serveur";
import {
  AlertTriangle,
  Building2,
  CircleCheck,
  HandCoins,
  HardHat,
  Landmark,
  PaintRoller,
  PiggyBank,
  TrendingUp,
} from "lucide-react";
import { BarreAvancement } from "@/components/commun/barre-avancement";
import { CarteChiffre } from "@/components/commun/carte-chiffre";
import { Pastille, TON_STATUT_OPERATION } from "@/components/commun/pastille";
import { BarreObjectif } from "@/components/pilotage/objectifs";
import { Carte, type PointCarte } from "@/components/tableaux/carte";
import { lireAlertes } from "@/lib/alertes";
import { lireObjectifs } from "@/lib/objectifs-serveur";
import { consommationBudgetPct } from "@/lib/calculs/chantier";
import { euros, ilYA, pourcent } from "@/lib/format";
import type { Profil } from "@/lib/session";
import { conditionChantiersSociete, lireSocieteActive, montreRenovation } from "@/lib/societes-serveur";
import type { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { Bloc, Bonjour, Ligne } from "./commun";
import { BlocsSemaine } from "./semaine";

type Client = Awaited<ReturnType<typeof createClient>>;

const ACTIVES = ["Nouveau", "À chiffrer", "Analysé", "Visité", "Offre faite", "Offre acceptée", "Compromis", "Acheté", "En travaux", "En vente"];
const ENGAGEES = ["Compromis", "Acheté", "En travaux", "En vente"];
const somme = (valeurs: (number | null)[]) => valeurs.reduce<number>((s, v) => s + (v ?? 0), 0);

export async function TableauDirection({ supabase, profil }: { supabase: Client; profil: Profil }) {
  // Le sélecteur de société du haut de l'écran filtre opérations, chantiers et dépenses.
  const societe = await lireSocieteActive();
  const condition = societe ? await conditionChantiersSociete(supabase, societe.id) : null;
  const requeteOps = supabase
    .from("operations_vue")
    .select("ref, titre, ville, statut, benefice, marge_pct, capital_necessaire, latitude, longitude")
    .in("statut", ACTIVES)
    .is("archived_at", null);
  const requeteChantiers = supabase
    .from("chantiers_vue")
    .select("id, ref, nom, statut, budget, depense_ht, engage_ht, reste_budget, reste_a_encaisser, avancement_reel, avancement_prevu, jours_retard, latitude, longitude")
    .is("archived_at", null);
  const requeteDepenses = supabase
    .from("depenses")
    .select("id, libelle, montant_ht, created_at, chantiers_vue(ref), operations(ref), profiles!depenses_proposee_par_fkey(nom)")
    .eq("validation_statut", "En attente")
    .is("archived_at", null);
  const [ops, leads, chantiers, depenses, journal, alertes, photos, objectifs] = await Promise.all([
    societe ? requeteOps.eq("societe_id", societe.id) : requeteOps,
    montreRenovation(societe) ? supabase.from("leads_vue").select("etape, devis_ht, marge_ponderee").is("archived_at", null) : Promise.resolve({ data: [] }),
    (condition ? requeteChantiers.or(condition) : requeteChantiers).order("ref"),
    (societe ? requeteDepenses.eq("societe_id", societe.id) : requeteDepenses).order("created_at", { ascending: false }),
    supabase.from("journal_activite").select("id, ref, action, resume, created_at, profiles(nom)").order("created_at", { ascending: false }).limit(8),
    lireAlertes(supabase),
    supabase
      .from("medias")
      .select("id, bucket_path, miniature_path, chantier_id, legende, pris_le, profiles!medias_auteur_id_fkey(nom)")
      .eq("type", "photo")
      .neq("objet_type", "depense")
      .not("chantier_id", "is", null)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(8),
    lireObjectifs(supabase),
  ]);

  const operations = ops.data ?? [];
  const listeLeads = leads.data ?? [];
  const listeChantiers = chantiers.data ?? [];
  const enCours = listeChantiers.filter((c) => c.statut === "En cours");
  const pipeline = listeLeads.filter((l) => l.etape === "Devis envoyé" || l.etape === "Négociation");
  const ouverts = listeLeads.filter((l) => l.etape !== "Signé" && l.etape !== "Perdu");
  const budget = somme(enCours.map((c) => c.budget));
  const refs = Object.fromEntries(listeChantiers.filter((c) => c.id && c.ref).map((c) => [c.id!, c.ref!]));
  const dernieres = photos.data ?? [];
  const liens = await liensPhotos(supabase, dernieres.map((m) => m.miniature_path ?? m.bucket_path));
  const mur: PhotoMur[] = dernieres.flatMap((m) => {
    const url = liens.get(m.miniature_path ?? m.bucket_path);
    return url ? [{ id: m.id, url, chantierRef: refs[m.chantier_id!] ?? "", legende: m.legende, prisLe: m.pris_le, auteur: m.profiles?.nom ?? null }] : [];
  });
  const points: PointCarte[] = [
    ...operations.flatMap((o) =>
      o.ref && o.latitude !== null && o.longitude !== null
        ? [{ type: "operation" as const, ref: o.ref, titre: o.titre ?? "", statut: o.statut ?? "", lat: o.latitude, lng: o.longitude, href: `/immobilier/${o.ref}` }]
        : [],
    ),
    ...listeChantiers.flatMap((c) =>
      c.ref && c.statut !== "Terminé" && c.latitude !== null && c.longitude !== null
        ? [{ type: "chantier" as const, ref: c.ref, titre: c.nom ?? "", statut: c.statut ?? "", lat: c.latitude, lng: c.longitude, href: `/chantiers/${c.ref}` }]
        : [],
    ),
  ];
  const consomme = consommationBudgetPct(budget, somme(enCours.map((c) => c.depense_ht)), somme(enCours.map((c) => c.engage_ht)));

  return (
    <>
      <Bonjour
        nom={profil.nom}
        phrase={
          alertes.length > 0
            ? `${alertes.length} point${alertes.length > 1 ? "s" : ""} d'attention aujourd'hui.`
            : "Rien d'urgent aujourd'hui."
        }
      />

      <BlocsSemaine supabase={supabase} profil={profil} societe={societe} />

      <section aria-label="Chiffres clés" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CarteChiffre libelle="Opérations actives" valeur={String(operations.length)} Icone={Building2} href="/immobilier" detail={`${operations.filter((o) => ENGAGEES.includes(o.statut)).length} engagées`} />
        <CarteChiffre libelle="Marge potentielle" valeur={euros(somme(operations.map((o) => o.benefice)))} Icone={TrendingUp} ton="bon" detail="Bénéfice cumulé, hors TVA" />
        <CarteChiffre libelle="Capital engagé" valeur={euros(somme(operations.filter((o) => ENGAGEES.includes(o.statut)).map((o) => o.capital_necessaire)))} Icone={Landmark} detail="Du compromis à la vente" />
        <CarteChiffre libelle="Pipeline devis HT" valeur={euros(somme(pipeline.map((l) => l.devis_ht)))} Icone={PaintRoller} href="/renovation" detail={`${pipeline.length} devis en attente`} />
        <CarteChiffre libelle="Marge pondérée" valeur={euros(somme(ouverts.map((l) => l.marge_ponderee)))} Icone={PiggyBank} detail="Leads ouverts × probabilité" />
        <CarteChiffre libelle="Chantiers en cours" valeur={String(enCours.length)} Icone={HardHat} href="/chantiers" detail={`${listeChantiers.filter((c) => (c.jours_retard ?? 0) > 0).length} en retard`} />
        <CarteChiffre libelle="Budget consommé" valeur={pourcent(consomme, 0)} Icone={HandCoins} ton={consomme !== null && consomme > 100 ? "danger" : "neutre"} detail={`sur ${euros(budget)} de budget`} />
        <CarteChiffre libelle="Reste à encaisser" valeur={euros(somme(listeChantiers.map((c) => c.reste_a_encaisser)))} Icone={Landmark} href="/finances" detail="Factures émises non payées" />
      </section>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-3 lg:items-start">
        <Bloc titre="Dernières photos" lien={{ href: "/chantiers", libelle: "Chantiers" }} className="lg:col-span-3">
          <MurPhotos initiales={mur} refs={refs} />
        </Bloc>

        <Bloc titre="Points d'attention" compteur={alertes.length} lien={{ href: "/alertes", libelle: "Toutes" }} className="lg:col-span-2">
          {alertes.length === 0 ? (
            <p className="flex items-center gap-2 py-3 text-sm text-muted-foreground">
              <CircleCheck className="size-4 text-success" aria-hidden="true" /> Toutes les règles sont respectées.
            </p>
          ) : (
            alertes.filter((a) => a.gravite === "haute").slice(0, 15).map((a) => (
              <Ligne key={a.cle} href={a.href}>
                <AlertTriangle
                  className={cn("size-4 shrink-0", a.gravite === "haute" ? "text-destructive" : "text-warning")}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{a.titre}</span>
                  <span className="block truncate text-xs text-muted-foreground">{a.detail}</span>
                </span>
              </Ligne>
            ))
          )}
          {alertes.some((a) => a.gravite !== "haute") && (
            <Ligne href="/alertes" className="text-muted-foreground">
              <span className="flex-1">
                Et {alertes.filter((a) => a.gravite !== "haute").length} autres points à surveiller (échéances, relances, tâches bloquées…)
              </span>
            </Ligne>
          )}
        </Bloc>

        <Bloc titre="Dépenses à valider" compteur={depenses.data?.length ?? 0} lien={{ href: "/finances", libelle: "Finances" }}>
          {(depenses.data ?? []).length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">Aucune dépense en attente.</p>
          ) : (
            <ul className="divide-y" data-testid="depenses-a-valider">
              {(depenses.data ?? []).map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{d.libelle}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {d.chantiers_vue?.ref ?? d.operations?.ref} · {d.profiles?.nom} · {ilYA(d.created_at)}
                    </span>
                  </span>
                  <span className="chiffres font-semibold">{euros(d.montant_ht)} HT</span>
                  <DecisionDepense id={d.id} libelle={d.libelle} />
                </li>
              ))}
            </ul>
          )}
        </Bloc>

        <Bloc titre="Avancement des chantiers" lien={{ href: "/chantiers", libelle: "Tous" }} className="lg:col-span-2">
          <div className="space-y-4 py-1">
            {listeChantiers.map((c) => (
              <div key={c.ref} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="font-medium">{c.ref}</span> <span className="text-muted-foreground">{c.nom}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {(c.jours_retard ?? 0) > 0 && <Pastille ton="alerte">{c.jours_retard} j de retard</Pastille>}
                    {c.reste_budget !== null && c.reste_budget < 0 && <Pastille ton="danger">Budget dépassé</Pastille>}
                    <span className="chiffres text-xs text-muted-foreground">
                      {pourcent(c.avancement_reel, 0)} / {pourcent(c.avancement_prevu, 0)} prévu
                    </span>
                  </span>
                </div>
                <BarreAvancement reel={c.avancement_reel} prevu={c.avancement_prevu} libelle={`Avancement ${c.ref}`} />
              </div>
            ))}
          </div>
        </Bloc>

        <Bloc titre="Objectifs face au réalisé" lien={{ href: "/objectifs", libelle: "Objectifs" }}>
          {objectifs.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">Aucun objectif en cours.</p>
          ) : (
            <div className="space-y-4 py-1">
              {objectifs.map((o) => (
                <BarreObjectif key={o.id} o={o} />
              ))}
            </div>
          )}
        </Bloc>

        <Bloc titre="Activité de l'équipe">
          {(journal.data ?? []).map((j) => (
            <Ligne key={j.id}>
              <span className="min-w-0 flex-1">
                <span className="block truncate">
                  <span className="font-medium">{j.ref}</span> · {j.resume ?? j.action}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {j.profiles?.nom ?? "Système"} · {ilYA(j.created_at)}
                </span>
              </span>
            </Ligne>
          ))}
        </Bloc>

        <Bloc titre="Pipeline immobilier" lien={{ href: "/immobilier", libelle: "Opérations" }} className="lg:col-span-2">
          <div className="flex flex-wrap gap-2 py-1">
            {ACTIVES.map((statut) => {
              const n = operations.filter((o) => o.statut === statut).length;
              return (
                <Pastille key={statut} ton={n > 0 ? TON_STATUT_OPERATION[statut] : "discret"} className="px-2.5 py-1">
                  {statut} <span className="chiffres font-semibold">{n}</span>
                </Pastille>
              );
            })}
          </div>
        </Bloc>

        <Bloc titre="Carte des opérations et des chantiers" className="lg:col-span-3">
          <Carte points={points} />
        </Bloc>
      </div>
    </>
  );
}
