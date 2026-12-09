// Calculs d'un lead de rénovation (CLAUDE.md §4). Même formule que private.calculer_lead.

export type EntreesLead = {
  materiaux?: number | null;
  mainOeuvre?: number | null;
  sousTraitance?: number | null;
  autresCouts?: number | null;
  devisHt: number | null;
  probabilitePct: number | null;
};

export function calculerLead(e: EntreesLead) {
  const couts = [e.materiaux, e.mainOeuvre, e.sousTraitance, e.autresCouts];
  const coutDirect = couts.every((c) => c === null || c === undefined)
    ? null
    : couts.reduce<number>((s, c) => s + (c ?? 0), 0);
  const margeBrute = e.devisHt === null || coutDirect === null ? null : e.devisHt - coutDirect;
  const margePct = margeBrute === null || !e.devisHt ? null : (margeBrute / e.devisHt) * 100;
  const margePonderee =
    margeBrute === null || e.probabilitePct === null ? null : (margeBrute * e.probabilitePct) / 100;
  return { coutDirect, margeBrute, margePct, margePonderee };
}
