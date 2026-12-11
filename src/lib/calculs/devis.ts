// Calculs d'un devis de rénovation (CLAUDE.md §4). Mêmes arrondis que la vue
// public.devis_vue : chaque ligne est arrondie au centime, puis additionnée.

export type LigneChiffree = { lot?: string | null; quantite: number; prixUnitaireHt: number; coutUnitaire?: number | null };

export const arrondi2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const totalLigne = (quantite: number, prixUnitaire: number) => arrondi2(quantite * prixUnitaire);

export type TotauxDevis = {
  totalHt: number;
  coutTotal: number;
  margeHt: number;
  margePct: number | null;
  tva: number;
  totalTtc: number;
  acompteTtc: number;
};

export function totauxDevis(lignes: LigneChiffree[], tvaPct: number, acomptePct: number | null = 0): TotauxDevis {
  const totalHt = arrondi2(lignes.reduce((s, l) => s + totalLigne(l.quantite, l.prixUnitaireHt), 0));
  const coutTotal = arrondi2(lignes.reduce((s, l) => s + totalLigne(l.quantite, l.coutUnitaire ?? 0), 0));
  const margeHt = arrondi2(totalHt - coutTotal);
  const totalTtc = arrondi2(totalHt * (1 + tvaPct / 100));
  return {
    totalHt,
    coutTotal,
    margeHt,
    margePct: totalHt > 0 ? arrondi2((margeHt / totalHt) * 100) : null,
    tva: arrondi2((totalHt * tvaPct) / 100),
    totalTtc,
    acompteTtc: arrondi2((totalTtc * (acomptePct ?? 0)) / 100),
  };
}

/** Sous-totaux par lot, dans l'ordre d'apparition des lots. */
export function sousTotauxParLot(lignes: LigneChiffree[]): { lot: string; totalHt: number; coutTotal: number }[] {
  const lots = new Map<string, { lot: string; totalHt: number; coutTotal: number }>();
  for (const l of lignes) {
    const nom = l.lot?.trim() || "Divers";
    const s = lots.get(nom) ?? { lot: nom, totalHt: 0, coutTotal: 0 };
    s.totalHt = arrondi2(s.totalHt + totalLigne(l.quantite, l.prixUnitaireHt));
    s.coutTotal = arrondi2(s.coutTotal + totalLigne(l.quantite, l.coutUnitaire ?? 0));
    lots.set(nom, s);
  }
  return [...lots.values()];
}

/** Mode « prix par la marge » : le prix de vente qui donne la marge visée sur ce coût. */
export function prixParLaMarge(cout: number, margePct: number): number | null {
  if (!Number.isFinite(cout) || cout < 0 || !(margePct < 100) || margePct < 0) return null;
  return arrondi2(cout / (1 - margePct / 100));
}

/** Heures restantes avant l'envoi attendu du devis (négatif : dépassé). */
export function heuresAvantDevis(visiteFaiteLe: string | null, delaiH: number | null, maintenant: Date = new Date()): number | null {
  if (!visiteFaiteLe || delaiH === null) return null;
  const limite = new Date(visiteFaiteLe).getTime() + delaiH * 3_600_000;
  return Math.floor((limite - maintenant.getTime()) / 3_600_000);
}

// -----------------------------------------------------------------------------
// Provision pour imprévus et prix conseillé (phase 7f, D-091 et D-092)
// -----------------------------------------------------------------------------

/**
 * Prix HT conseillé : celui qui atteint la marge minimale une fois la provision pour
 * imprévus ajoutée aux coûts directs. Sans marge minimale ou sans coût : pas de conseil.
 */
export const provisionImprevus = (cout: number, provisionPct: number | null) => arrondi2((cout * (provisionPct ?? 0)) / 100);

export function prixConseille(coutDirect: number, provisionPct: number | null, margeMinPct: number | null) {
  const provision = provisionImprevus(coutDirect, provisionPct);
  const coutRevient = arrondi2(coutDirect + provision);
  const prixHt = margeMinPct === null || coutDirect <= 0 ? null : prixParLaMarge(coutRevient, margeMinPct);
  return { provision, coutRevient, prixHt };
}

/** Marge une fois la provision pour imprévus déduite. */
export function margeApresImprevus(totalHt: number, coutRevient: number) {
  const margeHt = arrondi2(totalHt - coutRevient);
  return { margeHt, margePct: totalHt > 0 ? arrondi2((margeHt / totalHt) * 100) : null };
}

/**
 * Ajuste les prix unitaires pour atteindre un total HT : même coefficient sur toutes les
 * lignes (les écarts de prix entre lignes sont gardés). Sans total de départ, chaque ligne
 * prend le prix qui donne la marge visée sur son coût, imprévus compris.
 */
export function ajusterPrix<T extends LigneChiffree>(lignes: T[], prixVise: number, provisionPct: number, margeMinPct: number): T[] {
  const totalHt = lignes.reduce((s, l) => s + totalLigne(l.quantite, l.prixUnitaireHt), 0);
  if (totalHt > 0) {
    const k = prixVise / totalHt;
    return lignes.map((l) => ({ ...l, prixUnitaireHt: arrondi2(l.prixUnitaireHt * k) }));
  }
  return lignes.map((l) => ({
    ...l,
    prixUnitaireHt: l.coutUnitaire ? (prixParLaMarge(l.coutUnitaire * (1 + provisionPct / 100), margeMinPct) ?? l.prixUnitaireHt) : l.prixUnitaireHt,
  }));
}
