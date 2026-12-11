// Trésorerie du groupe (phase 7b, D-076 à D-079). Fonctions pures, testées (tests/unit/tresorerie.test.ts).
// Règle d'or : les sociétés ne se compensent jamais. Chaque calcul se fait société par société.

import { plusJours } from "@/lib/format";

const arrondi2 = (v: number) => Math.round(v * 100) / 100;

export type SourceMouvement = "Saisi" | "Facture" | "Dépense" | "Financement" | "Achat" | "Revente";

/** Un mouvement prévu. `montant` est signé : positif = entrée, négatif = sortie. */
export type Mouvement = {
  societeId: string;
  date: string;
  montant: number;
  libelle: string;
  source: SourceMouvement;
  lien?: string | null;
};

export type PointTresorerie = { date: string; solde: number };

export type Projection = {
  points: PointTresorerie[];
  soldeFinal: number;
  plusBas: PointTresorerie;
  entrees: number;
  sorties: number;
  /** Mouvements dont la date est passée (facture en retard, dépense à régler) : comptés aujourd'hui. */
  enRetard: number;
};

/**
 * Solde jour par jour, de `debut` à `debut + jours` inclus. Un mouvement en retard compte
 * le premier jour ; un mouvement au-delà de l'horizon est ignoré.
 */
export function projeterTresorerie(soldeInitial: number, mouvements: readonly Mouvement[], debut: string, jours: number): Projection {
  const fin = plusJours(debut, jours);
  const parJour = new Map<string, number>();
  let entrees = 0;
  let sorties = 0;
  let enRetard = 0;
  for (const m of mouvements) {
    if (m.date > fin || !Number.isFinite(m.montant) || m.montant === 0) continue;
    const jour = m.date < debut ? debut : m.date;
    if (m.date < debut) enRetard += 1;
    parJour.set(jour, (parJour.get(jour) ?? 0) + m.montant);
    if (m.montant > 0) entrees += m.montant;
    else sorties += -m.montant;
  }
  const points: PointTresorerie[] = [];
  let solde = soldeInitial;
  for (let i = 0; i <= jours; i += 1) {
    const jour = plusJours(debut, i);
    solde = arrondi2(solde + (parJour.get(jour) ?? 0));
    points.push({ date: jour, solde });
  }
  const plusBas = points.reduce((bas, p) => (p.solde < bas.solde ? p : bas), points[0]);
  return { points, soldeFinal: solde, plusBas, entrees: arrondi2(entrees), sorties: arrondi2(sorties), enRetard };
}

export type CompteSolde = { solde: number | null; date_solde: string | null };

/** Solde d'une société : somme des derniers soldes ; « à actualiser » si un compte est trop ancien ou vide. */
export function soldeSociete(comptes: readonly CompteSolde[], aujourdhui: string, actualiserJours: number) {
  const solde = arrondi2(comptes.reduce((s, c) => s + (c.solde ?? 0), 0));
  const dates = comptes.map((c) => c.date_solde).filter((d): d is string => !!d);
  const plusAncien = dates.length ? dates.reduce((a, b) => (a < b ? a : b)) : null;
  const limite = plusJours(aujourdhui, -actualiserJours);
  const aActualiser = comptes.length > 0 && comptes.some((c) => !c.date_solde || c.date_solde < limite);
  return { solde, plusAncien, aActualiser };
}

/** Intérêts simples d'un financement entre deux dates (base 365 jours). null si une donnée manque. */
export function interetsFinancement(montant: number, tauxAnnuelPct: number | null, debut: string | null, echeance: string | null): number | null {
  if (tauxAnnuelPct === null || !debut || !echeance || echeance < debut) return null;
  const jours = Math.round((Date.parse(`${echeance}T00:00:00Z`) - Date.parse(`${debut}T00:00:00Z`)) / 86_400_000);
  return arrondi2((montant * tauxAnnuelPct * jours) / 36_500);
}

// -----------------------------------------------------------------------------
// Les mouvements calculés à partir des données de l'application
// -----------------------------------------------------------------------------

export type FactureTresorerie = { societe_id: string | null; ref: string | null; montant_ttc: number; encaisse: number; echeance: string | null; emise_le: string | null; statut: string };
export type DepenseTresorerie = { societe_id: string | null; libelle: string; montant_ttc: number; date_depense: string; statut: string; validation_statut: string; ref?: string | null };
export type FinancementTresorerie = {
  societe_id: string | null;
  libelle: string;
  type: string;
  montant: number;
  taux_annuel_pct: number | null;
  date_debut: string | null;
  echeance: string | null;
  rembourse_le: string | null;
  statut: string;
  ref?: string | null;
};
export type OperationTresorerie = {
  societe_id: string | null;
  ref: string | null;
  statut: string | null;
  date_acte_achat: string | null;
  date_vente: string | null;
  prix_achat: number | null;
  frais_notaire_retenus: number | null;
  montant_emprunte: number | null;
  revente_nette: number | null;
  /** Des financements avec une date de déblocage sont déjà au registre : on ne compte pas le prêt de la fiche. */
  financementsAuRegistre: boolean;
};

const AVANT_ACHAT = ["Nouveau", "À chiffrer", "Analysé", "Visité", "Offre faite", "Offre acceptée", "Compromis"];

/** Entrées et sorties prévues tirées des factures, dépenses, financements et opérations. */
export function mouvementsAutomatiques(d: {
  factures: readonly FactureTresorerie[];
  depenses: readonly DepenseTresorerie[];
  financements: readonly FinancementTresorerie[];
  operations: readonly OperationTresorerie[];
  aujourdhui: string;
}): Mouvement[] {
  const m: Mouvement[] = [];
  for (const f of d.factures) {
    const reste = arrondi2(f.montant_ttc - f.encaisse);
    if (!f.societe_id || reste <= 0 || f.statut === "Brouillon" || f.statut === "Annulée") continue;
    m.push({ societeId: f.societe_id, date: f.echeance ?? f.emise_le ?? d.aujourdhui, montant: reste, libelle: `Facture ${f.ref ?? ""} à encaisser`.trim(), source: "Facture" });
  }
  for (const x of d.depenses) {
    if (!x.societe_id || x.statut !== "Engagé" || x.validation_statut === "Refusée" || x.validation_statut === "En attente") continue;
    m.push({ societeId: x.societe_id, date: x.date_depense, montant: -x.montant_ttc, libelle: x.ref ? `${x.ref} · ${x.libelle}` : x.libelle, source: "Dépense" });
  }
  for (const f of d.financements) {
    if (!f.societe_id || f.rembourse_le) continue;
    if (f.date_debut && f.date_debut >= d.aujourdhui) {
      m.push({ societeId: f.societe_id, date: f.date_debut, montant: f.montant, libelle: `${f.libelle} : versement`, source: "Financement" });
    }
    if (f.echeance && f.type !== "Apport") {
      const interets = interetsFinancement(f.montant, f.taux_annuel_pct, f.date_debut, f.echeance) ?? 0;
      m.push({ societeId: f.societe_id, date: f.echeance, montant: -arrondi2(f.montant + interets), libelle: `${f.libelle} : remboursement`, source: "Financement" });
    }
  }
  for (const o of d.operations) {
    if (!o.societe_id) continue;
    if (o.date_acte_achat && o.date_acte_achat >= d.aujourdhui && AVANT_ACHAT.includes(o.statut ?? "")) {
      const cout = (o.prix_achat ?? 0) + (o.frais_notaire_retenus ?? 0);
      if (cout > 0) m.push({ societeId: o.societe_id, date: o.date_acte_achat, montant: -cout, libelle: `Acte d'achat ${o.ref ?? ""}`.trim(), source: "Achat" });
      if (!o.financementsAuRegistre && (o.montant_emprunte ?? 0) > 0) {
        m.push({ societeId: o.societe_id, date: o.date_acte_achat, montant: o.montant_emprunte!, libelle: `Prêt ${o.ref ?? ""} (montant de la fiche)`.trim(), source: "Financement" });
      }
    }
    if (o.date_vente && o.date_vente >= d.aujourdhui && o.statut === "En vente" && (o.revente_nette ?? 0) > 0) {
      m.push({ societeId: o.societe_id, date: o.date_vente, montant: o.revente_nette!, libelle: `Vente ${o.ref ?? ""}`.trim(), source: "Revente" });
    }
  }
  return m;
}

// -----------------------------------------------------------------------------
// Prévu, réel et écart d'une opération (D-078)
// -----------------------------------------------------------------------------

export type LignePrevuReel = { poste: string; prevu: number | null; reel: number | null; ecart: number | null; sens: "cout" | "produit" | "resultat" };

export function prevuReel(p: {
  prevu: { achat: number | null; notaire: number | null; travaux: number | null; financement: number | null; portage: number | null; reventeNette: number | null };
  reel: { achat: number | null; notaire: number | null; travaux: number | null; autresFrais: number | null; financement: number | null; reventeNette: number | null };
}): { lignes: LignePrevuReel[]; beneficePrevu: number | null; beneficeReel: number | null; coutReel: number; margeReelPct: number | null } {
  const ecart = (prevu: number | null, reel: number | null) => (prevu === null || reel === null ? null : arrondi2(reel - prevu));
  const lignes: LignePrevuReel[] = [
    { poste: "Achat", prevu: p.prevu.achat, reel: p.reel.achat, ecart: ecart(p.prevu.achat, p.reel.achat), sens: "cout" },
    { poste: "Frais de notaire", prevu: p.prevu.notaire, reel: p.reel.notaire, ecart: ecart(p.prevu.notaire, p.reel.notaire), sens: "cout" },
    { poste: "Travaux", prevu: p.prevu.travaux, reel: p.reel.travaux, ecart: ecart(p.prevu.travaux, p.reel.travaux), sens: "cout" },
    { poste: "Portage et autres frais", prevu: p.prevu.portage, reel: p.reel.autresFrais, ecart: ecart(p.prevu.portage, p.reel.autresFrais), sens: "cout" },
    { poste: "Financement", prevu: p.prevu.financement, reel: p.reel.financement, ecart: ecart(p.prevu.financement, p.reel.financement), sens: "cout" },
    { poste: "Revente nette", prevu: p.prevu.reventeNette, reel: p.reel.reventeNette, ecart: ecart(p.prevu.reventeNette, p.reel.reventeNette), sens: "produit" },
  ];
  const benefice = (vente: number | null, couts: (number | null)[]) =>
    vente === null ? null : arrondi2(vente - couts.reduce<number>((s, c) => s + (c ?? 0), 0));
  const beneficePrevu = benefice(p.prevu.reventeNette, [p.prevu.achat, p.prevu.notaire, p.prevu.travaux, p.prevu.portage, p.prevu.financement]);
  // Réel : un poste non saisi reprend le prévu, pour que le bénéfice reste lisible en cours d'opération.
  const ou = (reel: number | null, prevu: number | null) => reel ?? prevu;
  const beneficeReel = benefice(ou(p.reel.reventeNette, p.prevu.reventeNette), [
    ou(p.reel.achat, p.prevu.achat),
    ou(p.reel.notaire, p.prevu.notaire),
    ou(p.reel.travaux, p.prevu.travaux),
    ou(p.reel.autresFrais, p.prevu.portage),
    ou(p.reel.financement, p.prevu.financement),
  ]);
  const coutReel = arrondi2(lignes.filter((l) => l.sens === "cout").reduce((s, l) => s + (l.reel ?? l.prevu ?? 0), 0));
  const margeReelPct = beneficeReel === null || coutReel <= 0 ? null : arrondi2((beneficeReel / coutReel) * 100);
  lignes.push({ poste: "Bénéfice", prevu: beneficePrevu, reel: beneficeReel, ecart: ecart(beneficePrevu, beneficeReel), sens: "resultat" });
  return { lignes, beneficePrevu, beneficeReel, coutReel, margeReelPct };
}
