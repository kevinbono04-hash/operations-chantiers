import { versCsv, type Cellule } from "@/lib/csv";
import { aujourdhuiParis } from "@/lib/format";
import type { Role } from "@/lib/roles";
import { lireSession } from "@/lib/session";

// Exports CSV des listes (chantiers, leads, contacts, dépenses, factures), lisibles par Excel.
// La lecture passe par la session : la RLS s'applique (l'exécution n'exporte que ses
// chantiers, sans prix de vente). L'export des opérations est dans /immobilier/export.

type Session = NonNullable<Awaited<ReturnType<typeof lireSession>>>;
type Client = Session["supabase"];
type Export = { roles: Role[]; colonnes: string[]; lire: (db: Client) => Promise<Cellule[][]> };

async function noms(db: Client) {
  const { data } = await db.from("profiles").select("id, nom");
  const m = new Map((data ?? []).map((p) => [p.id, p.nom]));
  return (id: string | null) => (id ? (m.get(id) ?? "") : "");
}

const EXPORTS: Record<string, Export> = {
  chantiers: {
    roles: ["direction", "developpement", "execution"],
    colonnes: ["Réf.", "Nom", "Adresse", "Ville", "Statut", "Responsable", "Début", "Fin prévue", "Fin réelle", "Avancement réel (%)", "Avancement prévu (%)", "Jours de retard", "Budget", "Dépensé HT", "Engagé HT", "Reste budget", "Devis HT", "Facturé TTC", "Encaissé", "Reste à encaisser", "Tâches bloquées", "Problèmes ouverts"],
    lire: async (db) => {
      const [{ data }, nom] = await Promise.all([db.from("chantiers_vue").select("*").is("archived_at", null).order("ref"), noms(db)]);
      return (data ?? []).map((c) => [c.ref, c.nom, c.adresse, c.ville, c.statut, nom(c.responsable_id), c.date_debut, c.date_fin_prevue, c.date_fin_reelle, c.avancement_reel, c.avancement_prevu, c.jours_retard, c.budget, c.depense_ht, c.engage_ht, c.reste_budget, c.devis_ht, c.facture_ttc, c.encaisse, c.reste_a_encaisser, c.nb_taches_bloquees, c.nb_problemes_ouverts]);
    },
  },
  leads: {
    roles: ["direction", "developpement"],
    colonnes: ["Réf.", "Date", "Segment", "Ville", "Adresse", "Besoin", "Étape", "Probabilité (%)", "Budget estimé", "Devis HT", "Coût direct", "Marge (%)", "Marge pondérée", "Devis courant", "Responsable", "Prochaine action", "Échéance", "Motif de perte"],
    lire: async (db) => {
      const [{ data }, nom] = await Promise.all([db.from("leads_vue").select("*").is("archived_at", null).order("ref"), noms(db)]);
      return (data ?? []).map((l) => [l.ref, l.date_lead, l.segment, l.ville, l.adresse, l.besoin, l.etape, l.probabilite, l.budget_estime, l.devis_ht, l.cout_direct, l.marge_pct, l.marge_ponderee, l.devis_courant_ref, nom(l.responsable_id), l.prochaine_action, l.echeance, l.motif_perte]);
    },
  },
  contacts: {
    roles: ["direction", "developpement"],
    colonnes: ["Type", "Société", "Prénom", "Nom", "Téléphone", "Email", "Ville", "Étiquettes", "Créé le"],
    lire: async (db) => {
      const { data } = await db.from("contacts").select("type, societe, prenom, nom, telephone, email, ville, tags, created_at").is("archived_at", null).order("nom");
      return (data ?? []).map((c) => [c.type, c.societe, c.prenom, c.nom, c.telephone, c.email, c.ville, (c.tags ?? []).join(", "), c.created_at.slice(0, 10)]);
    },
  },
  depenses: {
    roles: ["direction"],
    colonnes: ["Date", "Chantier", "Opération", "Libellé", "Fournisseur", "HT", "TVA", "TTC", "Statut", "Validation", "Proposée par", "Validée par", "Motif de refus"],
    lire: async (db) => {
      const [{ data }, nom] = await Promise.all([
        db.from("depenses").select("date_depense, libelle, montant_ht, tva, montant_ttc, statut, validation_statut, proposee_par, validee_par, motif_refus, chantiers_vue(ref), operations(ref), contacts(societe, nom)").is("archived_at", null).order("date_depense", { ascending: false }),
        noms(db),
      ]);
      return (data ?? []).map((d) => [d.date_depense, d.chantiers_vue?.ref, d.operations?.ref, d.libelle, d.contacts?.societe ?? d.contacts?.nom, d.montant_ht, d.tva, d.montant_ttc, d.statut, d.validation_statut, nom(d.proposee_par), nom(d.validee_par), d.motif_refus]);
    },
  },
  factures: {
    roles: ["direction"],
    colonnes: ["Réf.", "Chantier", "Type", "HT", "TTC", "Émise le", "Échéance", "Statut"],
    lire: async (db) => {
      const { data } = await db.from("factures").select("ref, type, montant_ht, montant_ttc, emise_le, echeance, statut, chantiers_vue(ref)").is("archived_at", null).order("ref");
      return (data ?? []).map((f) => [f.ref, f.chantiers_vue?.ref, f.type, f.montant_ht, f.montant_ttc, f.emise_le, f.echeance, f.statut]);
    },
  },
};


export async function GET(_requete: Request, { params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  const session = await lireSession();
  const exp = Object.hasOwn(EXPORTS, type) ? EXPORTS[type] : undefined;
  if (!exp) return new Response("Export inconnu.", { status: 404 });
  if (!session?.profil || !exp.roles.includes(session.profil.role)) return new Response("Accès refusé.", { status: 403 });
  const csv = versCsv(exp.colonnes, await exp.lire(session.supabase));
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${type}-${aujourdhuiParis()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
