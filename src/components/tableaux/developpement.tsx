import { CalendarClock, NotebookPen, Phone } from "lucide-react";
import Link from "next/link";
import { Pastille, TON_ETAPE_LEAD } from "@/components/commun/pastille";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { lireEcheancesOperations, quandEcheance } from "@/lib/alertes";
import { date, euros, nombre } from "@/lib/format";
import type { Profil } from "@/lib/session";
import type { createClient } from "@/lib/supabase/server";
import { Bloc, Bonjour, Ligne } from "./commun";

type Client = Awaited<ReturnType<typeof createClient>>;

const ETAPES = ["Nouveau", "Qualifié", "Visite planifiée", "Visite faite", "Devis en cours", "Devis envoyé", "Négociation", "Signé"];
const INDICATEURS: Record<string, string> = {
  appels: "Appels",
  visites: "Visites",
  analyses: "Analyses",
  devis: "Devis",
  signatures: "Signatures",
};

function aujourdHui() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
}

export async function TableauDeveloppement({ supabase, profil }: { supabase: Client; profil: Profil }) {
  const jour = aujourdHui();
  const debutMois = `${jour.slice(0, 7)}-01`;
  const [relances, agences, leads, objectifs, comptesRendus, echeances] = await Promise.all([
    supabase
      .from("relances")
      .select("id, objet_type, objet_id, date_prevue, modele")
      .eq("statut", "À faire")
      .lte("date_prevue", jour)
      .is("archived_at", null)
      .order("date_prevue"),
    supabase
      .from("agences")
      .select("id, ref, prochaine_action, prochaine_date, statut, contact_id, contacts(societe, prenom, nom, telephone)")
      .lte("prochaine_date", jour)
      .neq("statut", "Pas intéressé")
      .is("archived_at", null)
      .order("prochaine_date"),
    supabase.from("leads_vue").select("etape, marge_ponderee").is("archived_at", null),
    supabase.from("objectifs").select("indicateur, cible").eq("profil_id", profil.id).lte("date_debut", jour).gte("date_fin", jour),
    supabase
      .from("comptes_rendus")
      .select("appels, visites, analyses, devis, signatures, date_cr")
      .eq("profil_id", profil.id)
      .gte("date_cr", debutMois),
    lireEcheancesOperations(supabase),
  ]);

  // Libellés des relances : référence du devis, ou nom de l'agence.
  const idsDevis = (relances.data ?? []).filter((r) => r.objet_type === "devis").map((r) => r.objet_id);
  const idsAgences = (relances.data ?? []).filter((r) => r.objet_type === "agence").map((r) => r.objet_id);
  const [devis, agencesRelancees] = await Promise.all([
    idsDevis.length ? supabase.from("devis").select("id, ref, objet").in("id", idsDevis) : Promise.resolve({ data: [] }),
    idsAgences.length
      ? supabase.from("agences").select("id, ref, contacts(societe)").in("id", idsAgences)
      : Promise.resolve({ data: [] }),
  ]);
  const libelle = new Map<string, string>();
  for (const d of devis.data ?? []) libelle.set(d.id, `${d.ref} · ${d.objet ?? ""}`);
  for (const a of agencesRelancees.data ?? []) libelle.set(a.id, `${a.ref} · ${a.contacts?.societe ?? ""}`);

  const realise = (indicateur: string) =>
    (comptesRendus.data ?? []).reduce((s, cr) => s + Number((cr as Record<string, unknown>)[indicateur] ?? 0), 0);

  return (
    <>
      <Bonjour nom={profil.nom} phrase={`${relances.data?.length ?? 0} relances et ${agences.data?.length ?? 0} agences à appeler aujourd'hui.`} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Bloc titre="Relances du jour" compteur={relances.data?.length ?? 0}>
          {(relances.data ?? []).length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">Aucune relance aujourd&apos;hui.</p>
          ) : (
            (relances.data ?? []).map((r) => (
              <Ligne key={r.id}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{libelle.get(r.objet_id) ?? r.objet_type}</span>
                  <span className="block truncate text-xs text-muted-foreground">{r.modele}</span>
                </span>
                {r.date_prevue < jour ? <Pastille ton="danger">En retard</Pastille> : <Pastille ton="info">Aujourd&apos;hui</Pastille>}
              </Ligne>
            ))
          )}
        </Bloc>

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

        <Bloc titre="Objectifs du mois">
          <div className="space-y-3 py-1">
            {(objectifs.data ?? []).map((o) => {
              const fait = realise(o.indicateur);
              const pct = o.cible ? Math.min(100, (fait / Number(o.cible)) * 100) : 0;
              return (
                <div key={o.indicateur} className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span>{INDICATEURS[o.indicateur] ?? o.indicateur}</span>
                    <span className="chiffres text-muted-foreground">
                      {nombre(fait)} / {nombre(o.cible)}
                    </span>
                  </div>
                  <Progress value={pct} aria-label={`${INDICATEURS[o.indicateur] ?? o.indicateur} : ${Math.round(pct)} %`} />
                </div>
              );
            })}
          </div>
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
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Mis à jour le {date(new Date())}.</p>
    </>
  );
}
