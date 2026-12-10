import { CalendarClock, NotebookPen, Phone } from "lucide-react";
import Link from "next/link";
import { Pastille, TON_ETAPE_LEAD } from "@/components/commun/pastille";
import { Button } from "@/components/ui/button";
import { BarreObjectif } from "@/components/pilotage/objectifs";
import { ListeRelances } from "@/components/pilotage/liste-relances";
import { lireEcheancesOperations, quandEcheance } from "@/lib/alertes";
import { lireObjectifs } from "@/lib/objectifs-serveur";
import { lireRelances } from "@/lib/relances-serveur";
import { aujourdhuiParis, date, euros } from "@/lib/format";
import type { Profil } from "@/lib/session";
import type { createClient } from "@/lib/supabase/server";
import { lireSocieteActive } from "@/lib/societes-serveur";
import { Bloc, Bonjour, Ligne } from "./commun";
import { lirePerimetre } from "@/lib/perimetre-serveur";
import { BlocsSemaine } from "./semaine";

type Client = Awaited<ReturnType<typeof createClient>>;

const ETAPES = ["Nouveau", "Qualifié", "Visite planifiée", "Visite faite", "Devis en cours", "Devis envoyé", "Négociation", "Signé"];

export async function TableauDeveloppement({ supabase, profil }: { supabase: Client; profil: Profil }) {
  const jour = aujourdhuiParis();
  const perimetre = await lirePerimetre();
  // Avec une société choisie (D-096) : les agences vont au marchand de biens, les leads à la rénovation.
  const voitAgences = !perimetre || perimetre.marchand;
  const voitLeads = !perimetre || perimetre.renovation;
  const [relances, agences, leads, objectifs, echeances] = await Promise.all([
    lireRelances(supabase, { jusquau: jour }),
    voitAgences
      ? supabase
          .from("agences")
          .select("id, ref, prochaine_action, prochaine_date, statut, contact_id, contacts(societe, prenom, nom, telephone)")
          .lte("prochaine_date", jour)
          .neq("statut", "Pas intéressé")
          .is("archived_at", null)
          .order("prochaine_date")
      : Promise.resolve({ data: [] }),
    voitLeads ? supabase.from("leads_vue").select("etape, marge_ponderee").is("archived_at", null) : Promise.resolve({ data: [] }),
    lireObjectifs(supabase, { profilId: profil.id, jour }),
    lireEcheancesOperations(supabase),
  ]);

  return (
    <>
      <Bonjour nom={profil.nom} phrase={`${relances.length} relance${relances.length > 1 ? "s" : ""} et ${agences.data?.length ?? 0} agences à appeler aujourd'hui.`} />

      <BlocsSemaine supabase={supabase} profil={profil} societe={await lireSocieteActive()} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Bloc titre="Relances du jour" compteur={relances.length} lien={{ href: "/relances", libelle: "Toutes" }} className="lg:col-span-2">
          {relances.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">Aucune relance aujourd&apos;hui.</p>
          ) : (
            <ListeRelances relances={relances} />
          )}
        </Bloc>

        {voitAgences && (
          <Bloc titre="Agences à appeler" compteur={agences.data?.length ?? 0} lien={{ href: "/contacts?onglet=agences", libelle: "Agences" }}>
            {(agences.data ?? []).map((a) => (
              <Ligne key={a.id}>
                <span className="min-w-0 flex-1">
                  <Link href={`/contacts/${a.contact_id}`} className="block truncate font-medium hover:underline">
                    {a.contacts?.societe}
                  </Link>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[a.contacts?.prenom, a.contacts?.nom].filter(Boolean).join(" ")} · {a.prochaine_action}
                  </span>
                </span>
                {a.contacts?.telephone && (
                  <Button asChild size="icon" variant="outline" className="size-10 shrink-0">
                    <a href={`tel:${a.contacts.telephone.replace(/\s/g, "")}`} aria-label={`Appeler ${a.contacts.societe}`}>
                      <Phone className="size-4" aria-hidden="true" />
                    </a>
                  </Button>
                )}
              </Ligne>
            ))}
          </Bloc>
        )}

        <Bloc titre="Mes objectifs" lien={{ href: "/objectifs", libelle: "Détail" }}>
          {objectifs.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">Aucun objectif en cours.</p>
          ) : (
            <div className="space-y-4 py-1">
              {objectifs.map((o) => (
                <BarreObjectif key={o.id} o={o} />
              ))}
            </div>
          )}
          <Button asChild className="mt-4 h-11 w-full gap-2">
            <Link href="/comptes-rendus">
              <NotebookPen className="size-4" aria-hidden="true" />
              Mon compte rendu
            </Link>
          </Button>
        </Bloc>

        <Bloc titre="Échéances immobilier" compteur={echeances.length} lien={{ href: "/immobilier", libelle: "Immobilier" }}>
          {echeances.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">Aucune date clé dans les prochains jours.</p>
          ) : (
            echeances.map((e) => (
              <Ligne key={`${e.ref}-${e.libelle}`} href={`/immobilier/${e.ref}`}>
                <CalendarClock className={e.joursRestants <= 2 ? "size-4 shrink-0 text-destructive" : "size-4 shrink-0 text-warning"} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {e.ref} · {e.libelle}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{quandEcheance(e)}</span>
                </span>
              </Ligne>
            ))
          )}
        </Bloc>

        {voitLeads && (
          <Bloc titre="Leads par étape" lien={{ href: "/renovation", libelle: "Rénovation" }} className="lg:col-span-2">
            <div className="grid grid-cols-2 gap-2 py-1 sm:grid-cols-4">
              {ETAPES.map((etape) => {
                const liste = (leads.data ?? []).filter((l) => l.etape === etape);
                return (
                  <div key={etape} className="rounded-lg border p-3">
                    <Pastille ton={TON_ETAPE_LEAD[etape]}>{etape}</Pastille>
                    <p className="chiffres mt-2 text-xl font-semibold">{liste.length}</p>
                    <p className="chiffres text-xs text-muted-foreground">
                      {euros(liste.reduce((s, l) => s + (l.marge_ponderee ?? 0), 0))} pondérés
                    </p>
                  </div>
                );
              })}
            </div>
          </Bloc>
        )}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Mis à jour le {date(new Date())}.</p>
    </>
  );
}
