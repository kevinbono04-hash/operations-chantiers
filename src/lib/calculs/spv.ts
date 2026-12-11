// SPV investisseurs et accompagnement Club (phase 7e, D-088 et D-089).
// Fonctions pures, testées dans tests/unit/spv.test.ts.

const arrondi2 = (n: number) => Math.round(n * 100) / 100;

export type ApportSpv = { id: string; nom: string; montant: number; verse_le: string | null; operateur: boolean };

export type LigneSpv = ApportSpv & {
  /** Part du capital, en %. */
  part: number;
  /** Rendement prioritaire servi. */
  prioritaire: number;
  /** Part du surplus. */
  surplus: number;
  /** Gain total (négatif en cas de perte). */
  gain: number;
  /** Capital + gain : ce que la personne reçoit à la revente. */
  recoit: number;
  /** Gain rapporté à l'apport, en %. */
  rendementPct: number;
};

/**
 * Répartition des gains d'un SPV à la revente, en cascade :
 *  1. chacun récupère son apport ;
 *  2. le rendement prioritaire (taux annuel × durée de l'apport) est servi en premier,
 *     au prorata si le bénéfice ne suffit pas ;
 *  3. le surplus restant est partagé : `partSurplusInvestisseurs` % aux apporteurs au prorata
 *     du capital, le reste à l'opérateur (sa rémunération).
 * Une perte est supportée au prorata du capital. L'apport de l'opérateur est traité comme
 * celui d'un investisseur.
 */
export function repartitionSpv({
  apports,
  benefice,
  dateFin,
  dureeMois,
  tauxPrioritaire,
  partSurplusInvestisseurs,
}: {
  apports: ApportSpv[];
  benefice: number;
  dateFin: string | null;
  dureeMois: number | null;
  tauxPrioritaire: number;
  partSurplusInvestisseurs: number;
}) {
  const capital = apports.reduce((s, a) => s + a.montant, 0);
  // Durée de l'apport en années : du versement à la revente, sinon la durée prévue de l'opération.
  const annees = (a: ApportSpv) =>
    a.verse_le && dateFin ? Math.max(0, (Date.parse(`${dateFin}T00:00:00Z`) - Date.parse(`${a.verse_le}T00:00:00Z`)) / 86_400_000) / 365 : (dureeMois ?? 12) / 12;
  const dus = apports.map((a) => (a.montant * tauxPrioritaire * annees(a)) / 100);
  const totalDu = dus.reduce((s, d) => s + d, 0);

  let surplus = 0;
  const prioritaires = dus.map(() => 0);
  if (benefice > 0) {
    const servi = Math.min(benefice, totalDu);
    dus.forEach((d, i) => (prioritaires[i] = totalDu > 0 ? (d * servi) / totalDu : 0));
    surplus = Math.max(0, benefice - totalDu);
  }
  const auxInvestisseurs = (surplus * partSurplusInvestisseurs) / 100;

  const lignes: LigneSpv[] = apports.map((a, i) => {
    const part = capital > 0 ? a.montant / capital : 0;
    const prioritaire = arrondi2(prioritaires[i]);
    const partSurplus = arrondi2(auxInvestisseurs * part);
    const gain = benefice > 0 ? arrondi2(prioritaire + partSurplus) : arrondi2(benefice * part);
    return {
      ...a,
      part: arrondi2(part * 100),
      prioritaire: benefice > 0 ? prioritaire : 0,
      surplus: benefice > 0 ? partSurplus : 0,
      gain,
      recoit: arrondi2(a.montant + gain),
      rendementPct: a.montant > 0 ? arrondi2((gain / a.montant) * 100) : 0,
    };
  });
  // L'opérateur reçoit le reste : la somme des gains retombe exactement sur le bénéfice.
  const remuneration = benefice > 0 ? arrondi2(benefice - lignes.reduce((s, l) => s + l.gain, 0)) : 0;
  return {
    lignes,
    capital: arrondi2(capital),
    benefice: arrondi2(benefice),
    totalPrioritaire: arrondi2(lignes.reduce((s, l) => s + l.prioritaire, 0)),
    prioritaireComplet: benefice >= totalDu,
    surplus: arrondi2(surplus),
    remunerationOperateur: remuneration,
  };
}

// -----------------------------------------------------------------------------
// Accompagnement Club
// -----------------------------------------------------------------------------

export const FORMULES_CLUB = ["Honoraires fixes", "Pourcentage de la marge", "Participation au capital"] as const;
export type FormuleClub = (typeof FORMULES_CLUB)[number];

/** Ce que l'accompagnement rapporte au Club, selon la formule et le bénéfice de l'opération. */
export function remunerationClub({ formule, honoraires, pourcentage, benefice }: { formule: string; honoraires: number | null; pourcentage: number | null; benefice: number | null }) {
  if (formule === "Honoraires fixes") return honoraires ?? 0;
  const b = benefice ?? 0;
  const pct = (pourcentage ?? 0) / 100;
  // Une participation au capital supporte aussi les pertes ; un pourcentage de marge, non.
  return arrondi2(formule === "Participation au capital" ? b * pct : Math.max(0, b) * pct);
}

export function avancementEtapes<T extends { statut: string }>(etapes: T[]) {
  const faites = etapes.filter((e) => e.statut === "Faite").length;
  const enCours = etapes.find((e) => e.statut === "En cours") ?? etapes.find((e) => e.statut === "À faire") ?? null;
  return { faites, total: etapes.length, pct: etapes.length ? Math.round((faites / etapes.length) * 100) : 0, enCours };
}
