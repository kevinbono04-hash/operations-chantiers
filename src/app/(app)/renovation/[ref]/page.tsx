import { CheckCircle2, HardHat, Mail, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Point } from "@/components/commun/point";
import { CarteChiffre } from "@/components/commun/carte-chiffre";
import { Pastille, TON_DEVIS } from "@/components/commun/pastille";
import { CreerDevis } from "@/components/renovation/creer-devis";
import { ChangerEtapeLead, FormulaireEstimation, OuvrirVisite } from "@/components/renovation/fiche-lead";
import { FormulaireLead } from "@/components/renovation/formulaire-lead";
import { CompteARebours } from "@/components/renovation/kanban-leads";
import { Card } from "@/components/ui/card";
import { heuresAvantDevis } from "@/lib/calculs/devis";
import { date, dateHeure, euros, pourcent } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { ETAPES_COMPTE_A_REBOURS, fourchetteBudget } from "@/lib/renovation";
import { optionsLead } from "@/lib/renovation-serveur";
import { exigerAcces } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/renovation/[ref]">): Promise<Metadata> {
  return { title: decodeURIComponent((await params).ref).toUpperCase() };
}

export default async function PageLead({ params }: PageProps<"/renovation/[ref]">) {
  const { supabase } = await exigerAcces("/renovation");
  const ref = decodeURIComponent((await params).ref).toUpperCase();
  const { data: l } = await supabase
    .from("leads_vue")
    .select("*, contacts(prenom, nom, societe, telephone, email)")
    .eq("ref", ref)
    .is("archived_at", null)
    .maybeSingle();
  if (!l?.id) notFound();
  const id = l.id;

  const [visite, devis, chantier, options, p] = await Promise.all([
    supabase.from("visites_techniques").select("id, date_visite, conclusion, synthese, lignes_visite(reponse, risque, archived_at)").eq("lead_id", id).is("archived_at", null).maybeSingle(),
    supabase.from("devis_vue").select("id, ref, version, statut, date_devis, total_ht, marge_pct, envoye_le").eq("lead_id", id).eq("type", "Devis").is("archived_at", null).order("version", { ascending: false }),
    supabase.from("chantiers").select("ref, nom").eq("lead_id", id).is("archived_at", null).maybeSingle(),
    optionsLead(supabase),
    lireParametres(),
  ]);
  const margeMin = p.valeur("reno_marge_min");
  const heures = l.etape && ETAPES_COMPTE_A_REBOURS.includes(l.etape) ? heuresAvantDevis(l.visite_faite_le, p.valeur("reno_delai_devis_h"), new Date()) : null;
  const points = (visite.data?.lignes_visite ?? []).filter((x) => !x.archived_at);
  const faits = points.filter((x) => x.reponse || x.risque).length;
  const risques = points.filter((x) => x.risque === "Élevé" || x.risque === "Moyen").length;
  const listeDevis = devis.data ?? [];
  const avecDevis = listeDevis.length > 0;
  const brouillon = listeDevis.find((d) => d.statut === "Brouillon");
  const client = l.contacts;
  const nomClient = client ? [client.societe, [client.prenom, client.nom].filter(Boolean).join(" ")].filter(Boolean).join(" · ") : null;

  return (
    <>
      <header className="mb-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">
              <Link href="/renovation" className="hover:underline">
                Rénovation
              </Link>{" "}
              / {l.ref} · {l.segment ?? "—"}
            </p>
            <h1 className="text-xl font-semibold tracking-tight lg:text-2xl">{l.besoin}</h1>
            <p className="text-sm text-muted-foreground">{[nomClient, l.adresse, l.ville].filter(Boolean).join(" · ") || "Client à préciser"}</p>
            {client && (client.telephone || client.email) && (
              <p className="mt-1 flex flex-wrap gap-x-4 text-sm">
                {client.telephone && (
                  <a href={`tel:${client.telephone}`} className="flex min-h-9 items-center gap-1 text-primary hover:underline">
                    <Phone className="size-4" aria-hidden="true" /> {client.telephone}
                  </a>
                )}
                {client.email && (
                  <a href={`mailto:${client.email}`} className="flex min-h-9 items-center gap-1 text-primary hover:underline">
                    <Mail className="size-4" aria-hidden="true" /> {client.email}
                  </a>
                )}
              </p>
            )}
          </div>
          <div className="flex flex-col items-end gap-2">
            <ChangerEtapeLead id={id} etape={l.etape ?? "Nouveau"} />
            {heures !== null && <CompteARebours heures={heures} />}
          </div>
        </div>
        {l.etape === "Perdu" && l.motif_perte && <p className="text-sm text-destructive">Perdu : {l.motif_perte}</p>}
        {chantier.data && (
          <Link href={`/chantiers/${chantier.data.ref}`} className="flex w-fit items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm font-medium text-primary hover:underline">
            <HardHat className="size-4" aria-hidden="true" /> Chantier {chantier.data.ref} · {chantier.data.nom}
          </Link>
        )}
      </header>

      <section aria-label="Chiffres du lead" className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CarteChiffre libelle="Budget estimé" valeur={fourchetteBudget(l.budget_estime, l.budget_estime_max) ?? "—"} />
        <CarteChiffre libelle="Prix HT" valeur={euros(l.devis_ht)} detail={avecDevis ? `Devis ${l.devis_courant_ref}` : "Estimation"} />
        <CarteChiffre
          libelle="Marge"
          valeur={pourcent(l.marge_pct)}
          detail={l.marge_brute !== null ? euros(l.marge_brute) : undefined}
          ton={l.marge_pct !== null && margeMin !== null && l.marge_pct < margeMin ? "danger" : undefined}
        />
        <CarteChiffre libelle="Marge pondérée" valeur={euros(l.marge_ponderee)} detail={`Probabilité ${pourcent(l.probabilite, 0)}`} />
      </section>

      <div className="grid gap-4 lg:grid-cols-3 lg:items-start">
        <div className="space-y-4 lg:col-span-2">
          <Card className="gap-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Devis</h2>
              {!avecDevis && <CreerDevis leadId={id} libelle="Nouveau devis" />}
            </div>
            {!avecDevis ? (
              <p className="text-sm text-muted-foreground">Pas encore de devis. Il reprend le besoin du lead ; ajoutez les lignes depuis la bibliothèque de prix.</p>
            ) : (
              <ul className="divide-y text-sm" aria-label="Versions du devis">
                {listeDevis.map((d) => (
                  <li key={d.id} className="flex min-h-12 items-center gap-3 py-2">
                    <span className="min-w-0 flex-1">
                      <Link href={`/renovation/devis/${d.ref}`} className="font-medium text-primary hover:underline">
                        {d.ref}
                      </Link>{" "}
                      <span className="text-muted-foreground">· version {d.version}</span>
                      <span className="block text-xs text-muted-foreground">
                        {date(d.date_devis)}
                        {d.envoye_le && ` · envoyé le ${dateHeure(d.envoye_le)}`} · marge {pourcent(d.marge_pct)}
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
            {brouillon && (
              <p className="text-xs text-muted-foreground">
                Brouillon en cours : <Link href={`/renovation/devis/${brouillon.ref}`} className="text-primary hover:underline">{brouillon.ref}</Link>.
              </p>
            )}
          </Card>

          <Card className="gap-3 p-4">
            <h2 className="font-semibold">Synthèse</h2>
            <FormulaireLead
              clients={options.clients}
              responsables={options.responsables}
              lead={{
                id,
                besoin: l.besoin,
                segment: l.segment,
                clientId: l.client_id,
                adresse: l.adresse,
                ville: l.ville,
                budgetMin: l.budget_estime,
                budgetMax: l.budget_estime_max,
                dateVisitePrevue: l.date_visite_prevue,
                prochaineAction: l.prochaine_action,
                echeance: l.echeance,
                responsableId: l.responsable_id,
              }}
            />
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="gap-3 p-4">
            <h2 className="font-semibold">Visite technique</h2>
            {visite.data ? (
              <>
                <p className="chiffres text-sm">
                  {faits} / {points.length} points renseignés
                  {risques > 0 && (
                    <span className="ml-2 inline-flex items-center gap-1 text-warning-foreground">
                      <Point className="size-3.5" /> {risques} risque{risques > 1 ? "s" : ""}
                    </span>
                  )}
                </p>
                {visite.data.conclusion ? (
                  <p className="flex gap-2 text-sm">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                    <span>
                      <span className="font-medium">Conclusion : {visite.data.conclusion}</span>
                      {visite.data.synthese && <span className="block whitespace-pre-line text-muted-foreground">{visite.data.synthese}</span>}
                    </span>
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">Pas encore conclue.</p>
                )}
                <OuvrirVisite leadId={id} leadRef={l.ref ?? ref} libelle={visite.data.conclusion ? "Revoir la visite" : "Continuer la visite"} />
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  {l.date_visite_prevue ? `Prévue le ${dateHeure(l.date_visite_prevue)}.` : "Pas encore planifiée."} 23 points à passer, une rubrique par écran, une photo par point.
                </p>
                <OuvrirVisite leadId={id} leadRef={l.ref ?? ref} libelle="Commencer la visite" />
              </>
            )}
          </Card>

          <Card className="gap-3 p-4">
            <h2 className="font-semibold">{avecDevis ? "Probabilité" : "Estimation rapide"}</h2>
            <FormulaireEstimation
              id={id}
              avecDevis={avecDevis}
              initial={{
                materiaux: l.materiaux,
                mainOeuvre: l.main_oeuvre,
                sousTraitance: l.sous_traitance,
                autresCouts: l.autres_couts,
                devisHt: avecDevis ? null : l.devis_ht,
                probabilite: l.probabilite,
              }}
            />
          </Card>
        </div>
      </div>

    </>
  );
}
