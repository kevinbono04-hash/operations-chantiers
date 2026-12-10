import "server-only";

import { plusJours } from "@/lib/format";
import type { ElementAgenda, ElementCharge } from "@/lib/semaine";
import { objetDansPerimetre, refDansPerimetre } from "@/lib/perimetre";
import { lirePerimetre } from "@/lib/perimetre-serveur";
import { conditionChantiersSociete } from "@/lib/societes-serveur";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

const ACTIVES = ["Nouveau", "À chiffrer", "Analysé", "Visité", "Offre faite", "Offre acceptée", "Compromis", "Acheté", "En travaux", "En vente"];

const jourParis = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
const heureParis = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });

/**
 * Tout ce qui tombe entre deux dates (par défaut les 7 prochains jours), pris dans les dossiers
 * existants et les rendez-vous. Les droits de la base (RLS) filtrent selon le rôle : chacun ne
 * voit que son périmètre.
 */
export async function lireAgenda(supabase: Client, aujourdhui: string, societeId: string | null, jusquAu?: string): Promise<ElementAgenda[]> {
  const fin = jusquAu ?? plusJours(aujourdhui, 6);
  const condition = societeId ? await conditionChantiersSociete(supabase, societeId) : null;
  // Avec une société choisie, ce qui n'a pas de colonne société suit son périmètre (D-096).
  const perimetre = societeId ? await lirePerimetre() : null;
  const parSociete = <T extends { eq: (c: "societe_id", v: string) => T }>(q: T) => (societeId ? q.eq("societe_id", societeId) : q);
  const chantiers = supabase
    .from("chantiers")
    .select("ref, nom, date_fin_prevue")
    .gte("date_fin_prevue", aujourdhui)
    .lte("date_fin_prevue", fin)
    .neq("statut", "Terminé")
    .is("archived_at", null);
  const [visites, relances, taches, ops, decisions, engagements, factures, finsChantier, rendezVous] = await Promise.all([
    supabase
      .from("visites_techniques")
      .select("id, date_visite, leads_renovation(ref, ville), chantiers(ref, nom)")
      .gte("date_visite", aujourdhui)
      .lte("date_visite", `${fin}T23:59:59`)
      .is("archived_at", null),
    supabase.from("relances").select("id, objet_type, objet_id, date_prevue, modele, texte").eq("statut", "À faire").gte("date_prevue", aujourdhui).lte("date_prevue", fin).is("archived_at", null),
    supabase
      .from("taches")
      .select("id, titre, fin, chantiers(ref)")
      .gte("fin", aujourdhui)
      .lte("fin", fin)
      .neq("statut", "Terminée")
      .is("archived_at", null),
    parSociete(
      supabase
        .from("operations")
        .select("ref, titre, echeance, prochaine_action, date_acte_achat, date_vente, statut")
        .in("statut", ACTIVES)
        .or(
          `and(echeance.gte.${aujourdhui},echeance.lte.${fin}),and(date_acte_achat.gte.${aujourdhui},date_acte_achat.lte.${fin}),and(date_vente.gte.${aujourdhui},date_vente.lte.${fin})`,
        )
        .is("archived_at", null),
    ),
    parSociete(supabase.from("decisions").select("ref, titre, echeance").eq("statut", "Ouverte").gte("echeance", aujourdhui).lte("echeance", fin).is("archived_at", null)),
    parSociete(
      supabase
        .from("engagements_investisseurs")
        .select("id, prochaine_etape, prochaine_date, contacts(societe, prenom, nom)")
        .neq("niveau", "Contrat signé")
        .gte("prochaine_date", aujourdhui)
        .lte("prochaine_date", fin)
        .is("archived_at", null),
    ),
    parSociete(
      supabase
        .from("factures")
        .select("ref, echeance, montant_ttc")
        .in("statut", ["Émise", "Partiellement payée"])
        .gte("echeance", aujourdhui)
        .lte("echeance", fin)
        .is("archived_at", null),
    ),
    condition ? chantiers.or(condition) : chantiers,
    supabase
      .from("rendez_vous")
      .select("id, titre, type, debut, lieu, operations(ref), chantiers(ref)")
      .gte("debut", `${plusJours(aujourdhui, -1)}T00:00:00Z`)
      .lte("debut", `${plusJours(fin, 1)}T23:59:59Z`)
      .is("archived_at", null),
  ]);

  const elements: ElementAgenda[] = [];
  for (const r of rendezVous.data ?? []) {
    const jour = jourParis.format(new Date(r.debut));
    if (jour < aujourdhui || jour > fin) continue;
    const ref = r.chantiers?.ref ?? r.operations?.ref;
    if (ref && !refDansPerimetre(perimetre, ref)) continue;
    elements.push({
      id: r.id,
      date: jour,
      heure: heureParis.format(new Date(r.debut)),
      type: "rdv",
      titre: r.titre,
      detail: [r.type, r.lieu, ref].filter(Boolean).join(" · "),
      href: r.chantiers?.ref ? `/chantiers/${r.chantiers.ref}` : r.operations?.ref ? `/immobilier/${r.operations.ref}` : undefined,
    });
  }
  for (const v of visites.data ?? []) {
    if (v.chantiers?.ref ? !refDansPerimetre(perimetre, v.chantiers.ref) : !objetDansPerimetre(perimetre, "lead", null)) continue;
    const ref = v.leads_renovation?.ref ?? v.chantiers?.ref;
    elements.push({ date: v.date_visite, type: "visite", titre: `Visite technique ${ref ?? ""}`.trim(), detail: v.leads_renovation?.ville ?? v.chantiers?.nom, href: v.leads_renovation ? `/renovation/${v.leads_renovation.ref}` : "/renovation" });
  }
  for (const r of (relances.data ?? []).filter((x) => objetDansPerimetre(perimetre, x.objet_type, x.objet_id))) elements.push({ date: r.date_prevue, type: "relance", titre: r.texte ?? `Relance ${r.modele}`, href: "/relances" });
  for (const t of taches.data ?? []) {
    if (t.chantiers?.ref && !refDansPerimetre(perimetre, t.chantiers.ref)) continue;
    if (t.fin) elements.push({ date: t.fin, type: "tache", titre: t.titre, detail: t.chantiers?.ref, href: t.chantiers?.ref ? `/chantiers/${t.chantiers.ref}?onglet=taches` : "/taches" });
  }
  for (const o of ops.data ?? []) {
    const href = `/immobilier/${o.ref}`;
    const dansAgenda = (d: string | null) => d !== null && d >= aujourdhui && d <= fin;
    if (dansAgenda(o.echeance)) elements.push({ date: o.echeance!, type: "echeance", titre: `${o.ref} · ${o.prochaine_action ?? "prochaine action"}`, detail: o.titre, href });
    if (dansAgenda(o.date_acte_achat)) elements.push({ date: o.date_acte_achat!, type: "acte", titre: `${o.ref} · acte d'achat`, detail: o.titre, href });
    if (dansAgenda(o.date_vente)) elements.push({ date: o.date_vente!, type: "vente", titre: `${o.ref} · vente`, detail: o.titre, href });
  }
  for (const d of decisions.data ?? []) elements.push({ date: d.echeance!, type: "decision", titre: d.titre, detail: d.ref, href: "/decisions" });
  for (const e of engagements.data ?? []) {
    const qui = e.contacts ? (e.contacts.societe ?? [e.contacts.prenom, e.contacts.nom].filter(Boolean).join(" ")) : "Investisseur";
    elements.push({ date: e.prochaine_date!, type: "investisseur", titre: e.prochaine_etape ?? "Relancer", detail: qui, href: "/contacts/investisseurs" });
  }
  for (const f of factures.data ?? []) elements.push({ date: f.echeance!, type: "facture", titre: `Échéance de la facture ${f.ref ?? ""}`.trim(), href: "/finances" });
  for (const c of finsChantier.data ?? []) elements.push({ date: c.date_fin_prevue!, type: "chantier", titre: `${c.ref} · fin prévue`, detail: c.nom, href: `/chantiers/${c.ref}` });
  return elements;
}

/** Les dossiers ouverts de chacun, pour la charge de travail. */
export async function lireCharge(supabase: Client): Promise<ElementCharge[]> {
  const [taches, ops, leads, relances, decisions] = await Promise.all([
    supabase.from("taches").select("assigne_profil_id, fin").neq("statut", "Terminée").not("assigne_profil_id", "is", null).is("archived_at", null),
    supabase.from("operations").select("responsable_id, echeance").in("statut", ACTIVES).is("archived_at", null),
    supabase.from("leads_renovation").select("responsable_id, echeance").not("etape", "in", "(Signé,Perdu)").is("archived_at", null),
    supabase.from("relances").select("responsable_id, date_prevue").eq("statut", "À faire").is("archived_at", null),
    supabase.from("decisions").select("decideur_id, echeance").eq("statut", "Ouverte").is("archived_at", null),
  ]);
  return [
    ...(taches.data ?? []).map((t) => ({ profil_id: t.assigne_profil_id, type: "taches" as const, echeance: t.fin })),
    ...(ops.data ?? []).map((o) => ({ profil_id: o.responsable_id, type: "operations" as const, echeance: o.echeance })),
    ...(leads.data ?? []).map((l) => ({ profil_id: l.responsable_id, type: "leads" as const, echeance: l.echeance })),
    ...(relances.data ?? []).map((r) => ({ profil_id: r.responsable_id, type: "relances" as const, echeance: r.date_prevue })),
    ...(decisions.data ?? []).map((d) => ({ profil_id: d.decideur_id, type: "decisions" as const, echeance: d.echeance })),
  ];
}
