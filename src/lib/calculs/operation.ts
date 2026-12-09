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

// -----------------------------------------------------------------------------
// Phase 2 : hypothèses gardées sur l'opération (vue operations_vue, migration 11)
// -----------------------------------------------------------------------------

const arrondi2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Mini-calculateur du coût du financement : intérêts simples sur la durée, plus les
 * frais (dossier, garantie, courtage). Même formule que private.cout_financement.
 */
export function coutFinancement(
  montant: number | null | undefined,
  tauxAnnuelPct: number | null | undefined,
  dureeMois: number | null | undefined,
  frais?: number | null,
): number | null {
  if (montant == null || tauxAnnuelPct == null || dureeMois == null) return null;
  return arrondi2((montant * tauxAnnuelPct) / 100 * (dureeMois / 12) + z(frais));
}

export type LotRevente = { prixVenteFai: number | null; fraisVente: number | null };

export type HypothesesOperation = {
  prixDemande: number | null;
  offreCible: number | null;
  surfaceM2?: number | null;
  fraisNotaire?: number | null;
  fraisNotairePct?: number | null;
  travaux?: number | null;
  financement?: number | null;
  financementCalcule?: boolean;
  montantEmprunte?: number | null;
  tauxCreditAnnuel?: number | null;
  fraisFinancement?: number | null;
  dureeMois?: number | null;
  portage?: number | null;
  modeRevente?: "global" | "lots";
  reventeFai?: number | null;
  fraisVente?: number | null;
  fraisVentePct?: number | null;
  lots?: LotRevente[];
  apport?: number | null;
  regimeTva?: RegimeTva;
};

export type ValeursRetenues = {
  prixAchat: number | null;
  fraisNotaire: number | null;
  financement: number | null;
  reventeFai: number | null;
  fraisVente: number | null;
};

/**
 * Valeurs réellement utilisées par le calcul : un montant saisi l'emporte sur le
 * pourcentage de l'opération ; en mode « lots », la revente est la somme des lots.
 */
export function valeursRetenues(h: HypothesesOperation): ValeursRetenues {
  const prixAchat = h.offreCible ?? h.prixDemande ?? null;
  const pctDe = (base: number | null, pct: number | null | undefined) =>
    base === null || pct == null ? null : arrondi2((base * pct) / 100);

  let reventeFai: number | null;
  let fraisVente: number | null;
  if (h.modeRevente === "lots") {
    const lots = h.lots ?? [];
    const prix = lots.map((l) => l.prixVenteFai).filter((v): v is number => v !== null);
    reventeFai = prix.length === 0 ? null : prix.reduce((a, b) => a + b, 0);
    fraisVente =
      lots.length === 0
        ? null
        : arrondi2(lots.reduce((a, l) => a + (l.fraisVente ?? pctDe(l.prixVenteFai, h.fraisVentePct) ?? 0), 0));
  } else {
    reventeFai = h.reventeFai ?? null;
    fraisVente = h.fraisVente ?? pctDe(reventeFai, h.fraisVentePct);
  }

  return {
    prixAchat,
    fraisNotaire: h.fraisNotaire ?? pctDe(prixAchat, h.fraisNotairePct),
    financement: h.financementCalcule
      ? coutFinancement(h.montantEmprunte, h.tauxCreditAnnuel, h.dureeMois, h.fraisFinancement)
      : (h.financement ?? null),
    reventeFai,
    fraisVente,
  };
}

/** Calcul complet d'une opération à partir de ses hypothèses (calculateur en direct). */
export function calculerHypotheses(h: HypothesesOperation, tvaTauxPct: number | null) {
  const r = valeursRetenues(h);
  return {
    retenues: r,
    ...calculerOperation({
      prixDemande: h.prixDemande,
      offreCible: h.offreCible,
      surfaceM2: h.surfaceM2,
      fraisNotaire: r.fraisNotaire,
      travaux: h.travaux,
      financement: r.financement,
      portage: h.portage,
      reventeFai: r.reventeFai,
      fraisVente: r.fraisVente,
      apport: h.apport,
      montantEmprunte: h.montantEmprunte,
      regimeTva: h.regimeTva,
      tvaTauxPct,
    }),
  };
}
