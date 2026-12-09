// Calculs d'une opération de marchand de biens (CLAUDE.md §4, décision D-011).
// Même formule que private.calculer_operation (migration 9) : les deux sont testées
// sur le même exemple chiffré.

export type RegimeTva = "marge" | "prix_total";

export type EntreesOperation = {
  prixDemande: number | null;
  offreCible: number | null;
  surfaceM2?: number | null;
  fraisNotaire?: number | null;
  travaux?: number | null; // saisis TTC
  financement?: number | null;
  portage?: number | null;
  reventeFai: number | null;
  fraisVente?: number | null;
  apport?: number | null;
  montantEmprunte?: number | null;
  regimeTva?: RegimeTva;
  tvaTauxPct: number | null; // paramètre tva_taux (20 pour 20 %)
};

export type ResultatOperation = {
  prixAchat: number | null;
  prixM2: number | null;
  coutTotal: number | null;
  reventeNette: number | null;
  benefice: number | null;
  margePct: number | null;
  tvaDue: number | null;
  beneficeAvecTva: number | null;
  margeAvecTvaPct: number | null;
  capitalNecessaire: number | null;
};

const z = (v: number | null | undefined) => v ?? 0;

function diviser(a: number | null, b: number | null): number | null {
  if (a === null || b === null || b === 0) return null;
  return a / b;
}

export function calculerOperation(e: EntreesOperation): ResultatOperation {
  const prixAchat = e.offreCible ?? e.prixDemande ?? null;
  const coutTotal =
    prixAchat === null ? null : prixAchat + z(e.fraisNotaire) + z(e.travaux) + z(e.financement) + z(e.portage);
  const reventeNette = e.reventeFai === null ? null : e.reventeFai - z(e.fraisVente);
  const benefice = reventeNette === null || coutTotal === null ? null : reventeNette - coutTotal;

  let tvaDue: number | null = null;
  if (reventeNette !== null && prixAchat !== null && e.tvaTauxPct !== null) {
    const t = e.tvaTauxPct / 100;
    tvaDue =
      e.regimeTva === "prix_total"
        ? (reventeNette * t) / (1 + t) - (z(e.travaux) * t) / (1 + t)
        : (Math.max(0, reventeNette - prixAchat) * t) / (1 + t);
  }
  const beneficeAvecTva = benefice === null || tvaDue === null ? null : benefice - tvaDue;
  const pct = (v: number | null) => {
    const r = diviser(v, coutTotal);
    return r === null ? null : r * 100;
  };

  return {
    prixAchat,
    prixM2: diviser(e.prixDemande, e.surfaceM2 ?? null),
    coutTotal,
    reventeNette,
    benefice,
    margePct: pct(benefice),
    tvaDue,
    beneficeAvecTva,
    margeAvecTvaPct: pct(beneficeAvecTva),
    capitalNecessaire:
      e.apport ?? (e.montantEmprunte === null || e.montantEmprunte === undefined || coutTotal === null
        ? null
        : coutTotal - e.montantEmprunte),
  };
}

/** Hypothèse par défaut : un pourcentage d'une base (frais de notaire, frais de vente…). */
export function fraisParDefaut(base: number | null, pct: number | null): number | null {
  if (base === null || pct === null) return null;
  return Math.round((base * pct) / 100);
}
