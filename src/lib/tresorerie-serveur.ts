import "server-only";
import {
  mouvementsAutomatiques,
  projeterTresorerie,
  soldeSociete,
  type Mouvement,
  type Projection,
} from "@/lib/calculs/tresorerie";
import { aujourdhuiParis } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import type { Societe } from "@/lib/societes";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

export type CompteAffiche = { id: string; societe_id: string; nom: string; banque: string | null; fin_iban: string | null; solde: number | null; date_solde: string | null };
export type MouvementAffiche = Mouvement & { id?: string };

export type TresorerieSociete = {
  societe: Societe;
  comptes: CompteAffiche[];
  solde: number;
  plusAncien: string | null;
  aActualiser: boolean;
  projection: Projection;
  mouvements: MouvementAffiche[];
};

/**
 * Trésorerie de chaque société : derniers soldes, mouvements prévus (saisis et calculés)
 * et projection jour par jour. Une société sans compte ni mouvement n'apparaît pas.
 */
export async function lireTresorerie(supabase: Client, societes: Societe[]) {
  const p = await lireParametres();
  const aujourdhui = aujourdhuiParis();
  const horizon = p.valeur("tresorerie_horizon_jours") ?? 30;
  const actualiser = p.valeur("tresorerie_actualiser_jours") ?? 7;
  const ids = societes.map((s) => s.id);

  const [comptes, saisis, factures, depenses, financements, operations] = await Promise.all([
    supabase.from("comptes_vue").select("id, societe_id, nom, banque, fin_iban, solde, date_solde").in("societe_id", ids).is("archived_at", null).order("ordre"),
    supabase.from("mouvements_prevus").select("id, societe_id, sens, libelle, montant, date_prevue").in("societe_id", ids).eq("realise", false).is("archived_at", null),
    supabase
      .from("factures")
      .select("societe_id, ref, montant_ttc, echeance, emise_le, statut, encaissements(montant, archived_at)")
      .in("societe_id", ids)
      .in("statut", ["Émise", "Partiellement payée"])
      .is("archived_at", null),
    supabase
      .from("depenses")
      .select("societe_id, libelle, montant_ttc, date_depense, statut, validation_statut, chantiers(ref), operations(ref)")
      .in("societe_id", ids)
      .eq("statut", "Engagé")
      .is("archived_at", null),
    supabase
      .from("financements")
      .select("societe_id, operation_id, libelle, type, montant, taux_annuel_pct, date_debut, echeance, rembourse_le, statut, operations(ref)")
      .in("societe_id", ids)
      .is("rembourse_le", null)
      .is("archived_at", null),
    supabase
      .from("operations_vue")
      .select("id, societe_id, ref, statut, date_acte_achat, date_vente, prix_achat, frais_notaire_retenus, montant_emprunte, revente_nette")
      .in("societe_id", ids)
      .or("date_acte_achat.not.is.null,date_vente.not.is.null")
      .is("archived_at", null),
  ]);

  const avecRegistre = new Set((financements.data ?? []).filter((f) => f.operation_id && f.date_debut).map((f) => f.operation_id));
  const calcules = mouvementsAutomatiques({
    aujourdhui,
    factures: (factures.data ?? []).map((f) => ({
      ...f,
      montant_ttc: f.montant_ttc ?? 0,
      encaisse: (f.encaissements ?? []).filter((e) => !e.archived_at).reduce((s, e) => s + e.montant, 0),
    })),
    depenses: (depenses.data ?? []).map((d) => ({ ...d, montant_ttc: d.montant_ttc ?? 0, ref: d.chantiers?.ref ?? d.operations?.ref ?? null })),
    financements: (financements.data ?? []).map((f) => ({ ...f, libelle: f.operations?.ref ? `${f.operations.ref} · ${f.libelle}` : f.libelle })),
    operations: (operations.data ?? []).map((o) => ({ ...o, financementsAuRegistre: avecRegistre.has(o.id) })),
  });
  const manuels: MouvementAffiche[] = (saisis.data ?? []).map((m) => ({
    id: m.id,
    societeId: m.societe_id,
    date: m.date_prevue,
    montant: m.sens === "Entrée" ? m.montant : -m.montant,
    libelle: m.libelle,
    source: "Saisi",
  }));
  const tous: MouvementAffiche[] = [...manuels, ...calcules];

  const resultat: TresorerieSociete[] = societes.flatMap((societe) => {
    const sesComptes = (comptes.data ?? []).filter((c): c is CompteAffiche => c.societe_id === societe.id && !!c.id);
    const sesMouvements = tous
      .filter((m) => m.societeId === societe.id)
      .sort((a, b) => a.date.localeCompare(b.date) || a.montant - b.montant);
    if (sesComptes.length === 0 && sesMouvements.length === 0) return [];
    const s = soldeSociete(sesComptes, aujourdhui, actualiser);
    return [{ societe, comptes: sesComptes, ...s, projection: projeterTresorerie(s.solde, sesMouvements, aujourdhui, horizon), mouvements: sesMouvements }];
  });
  return { societes: resultat, aujourdhui, horizon, seuil: p.valeur("tresorerie_seuil_bas"), actualiser };
}
