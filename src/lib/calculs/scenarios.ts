// Scénarios Prudent / Cible / Optimiste (CLAUDE.md §4). Les écarts par défaut viennent
// de Paramètres ; chaque scénario reste ensuite modifiable à la main.

import { calculerOperation, coutFinancement, type HypothesesOperation, valeursRetenues } from "./operation";

export const NOMS_SCENARIOS = ["Prudent", "Cible", "Optimiste"] as const;
export type NomScenario = (typeof NOMS_SCENARIOS)[number];

export type ValeursScenario = {
  prixAchat: number | null;
  fraisNotaire: number | null;
  travaux: number | null;
  financement: number | null;
  portage: number | null;
  reventeFai: number | null;
  fraisVente: number | null;
  dureeMois: number | null;
};

export type EcartsScenarios = {
  prudentBaisseRevente: number; // en %
  prudentHausseTravaux: number; // en %
  prudentDureeSupMois: number;
  optimisteHausseRevente: number; // en %
  optimisteBaisseTravaux: number; // en %
};

const euro = (v: number | null) => (v === null ? null : Math.round(v));
const fois = (v: number | null | undefined, k: number) => (v == null ? null : v * k);

/** Les trois scénarios proposés à partir des hypothèses actuelles de l'opération. */
export function scenariosParDefaut(h: HypothesesOperation, e: EcartsScenarios): Record<NomScenario, ValeursScenario> {
  const r = valeursRetenues(h);
  const duree = h.dureeMois ?? null;

  const decliner = (kRevente: number, kTravaux: number, moisSup: number): ValeursScenario => {
    const dureeS = duree === null ? null : duree + moisSup;
    // Les coûts liés au temps suivent la durée : financement et portage au prorata.
    const kTemps = duree && dureeS !== null ? dureeS / duree : 1;
    const financement = h.financementCalcule
      ? coutFinancement(h.montantEmprunte, h.tauxCreditAnnuel, dureeS, h.fraisFinancement)
      : fois(r.financement, kTemps);
    return {
      prixAchat: r.prixAchat,
      fraisNotaire: euro(r.fraisNotaire),
      travaux: euro(fois(h.travaux, kTravaux)),
      financement: euro(financement),
      portage: euro(fois(h.portage, kTemps)),
      reventeFai: euro(fois(r.reventeFai, kRevente)),
      fraisVente: euro(fois(r.fraisVente, kRevente)),
      dureeMois: dureeS,
    };
  };

  return {
    Prudent: decliner(1 - e.prudentBaisseRevente / 100, 1 + e.prudentHausseTravaux / 100, e.prudentDureeSupMois),
    Cible: decliner(1, 1, 0),
    Optimiste: decliner(1 + e.optimisteHausseRevente / 100, 1 - e.optimisteBaisseTravaux / 100, 0),
  };
}

/** Bénéfice et marge d'un scénario (mêmes formules que l'opération, D-011). */
export function calculerScenario(
  s: ValeursScenario,
  contexte: { regimeTva?: HypothesesOperation["regimeTva"]; apport?: number | null; montantEmprunte?: number | null },
  tvaTauxPct: number | null,
) {
  return calculerOperation({
    prixDemande: s.prixAchat,
    offreCible: s.prixAchat,
    fraisNotaire: s.fraisNotaire,
    travaux: s.travaux,
    financement: s.financement,
    portage: s.portage,
    reventeFai: s.reventeFai,
    fraisVente: s.fraisVente,
    apport: contexte.apport,
    montantEmprunte: contexte.montantEmprunte,
    regimeTva: contexte.regimeTva,
    tvaTauxPct,
  });
}
