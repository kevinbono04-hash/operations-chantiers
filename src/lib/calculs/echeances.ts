// Dates clés d'une opération (docs/fusion.md, idée reprise de MaBrik) et alertes
// avant la date : le délai vient du paramètre immo_alerte_echeance_jours.

export type DatesOperation = {
  statut: string;
  echeance?: string | null;
  prochaine_action?: string | null;
  date_compromis?: string | null;
  date_fin_conditions?: string | null;
  date_acte_achat?: string | null;
};

export type Echeance = { libelle: string; date: string; joursRestants: number };

const JOUR_MS = 86_400_000;

/** Nombre de jours entre deux dates AAAA-MM-JJ (positif si `date` est après `aujourdhui`). */
export function joursEntre(aujourdhui: string, date: string): number {
  return Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${aujourdhui}T12:00:00Z`)) / JOUR_MS);
}

const TERMINES = ["Vendu", "Abandonné"];

/**
 * Dates clés à surveiller : celles des `delaiJours` prochains jours, plus l'échéance
 * de la prochaine action si elle est dépassée. Rien pour une opération terminée.
 */
export function echeancesProches(op: DatesOperation, aujourdhui: string, delaiJours: number | null): Echeance[] {
  if (TERMINES.includes(op.statut) || delaiJours === null) return [];
  const dates: [string, string | null | undefined][] = [
    ["Signature du compromis", op.date_compromis],
    ["Fin des conditions suspensives", op.date_fin_conditions],
    ["Acte d'achat", op.date_acte_achat],
    [op.prochaine_action ? `Échéance : ${op.prochaine_action}` : "Échéance", op.echeance],
  ];
  const resultat: Echeance[] = [];
  for (const [libelle, date] of dates) {
    if (!date) continue;
    const j = joursEntre(aujourdhui, date);
    const estEcheance = date === op.echeance && libelle.startsWith("Échéance");
    if ((j >= 0 && j <= delaiJours) || (estEcheance && j < 0)) resultat.push({ libelle, date, joursRestants: j });
  }
  return resultat.sort((a, b) => a.joursRestants - b.joursRestants);
}
