// Calculs d'un chantier (CLAUDE.md §4). Même formule que la vue chantiers_vue.

export function resteAuBudget(budget: number | null, depense: number, engage: number): number | null {
  return budget === null ? null : budget - depense - engage;
}

export function resteAEncaisser(factureTtc: number, encaisse: number): number {
  return factureTtc - encaisse;
}

/** Part du budget consommée (dépensé + engagé), en %. */
export function consommationBudgetPct(budget: number | null, depense: number, engage: number): number | null {
  if (!budget) return null;
  return ((depense + engage) / budget) * 100;
}
