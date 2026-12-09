// Pastilles vertes ou rouges d'une opération (CLAUDE.md §5). Les seuils viennent
// toujours de la table `parametres` ; une règle sans seuil défini n'est pas affichée.

export type EtatRegle = "ok" | "alerte" | "inconnu";

export type Regle = {
  cle: string;
  libelle: string;
  etat: EtatRegle;
  /** Valeur de l'opération et seuil, pour l'affichage (formatés par l'écran). */
  valeur: number | null;
  seuil: number;
  sens: "min" | "max";
};

export type SeuilsOperation = {
  margeMinPct: number | null;
  beneficeMin: number | null;
  dureeMaxMois: number | null;
  apportMax: number | null;
};

function evaluer(valeur: number | null, seuil: number, sens: "min" | "max"): EtatRegle {
  if (valeur === null) return "inconnu";
  return (sens === "min" ? valeur >= seuil : valeur <= seuil) ? "ok" : "alerte";
}

export function evaluerRegles(
  r: { margePct: number | null; benefice: number | null; capitalNecessaire: number | null },
  dureeMois: number | null,
  s: SeuilsOperation,
): Regle[] {
  const regles: Regle[] = [];
  const ajouter = (cle: string, libelle: string, valeur: number | null, seuil: number | null, sens: "min" | "max") => {
    if (seuil !== null) regles.push({ cle, libelle, valeur, seuil, sens, etat: evaluer(valeur, seuil, sens) });
  };
  ajouter("immo_marge_min", "Marge", r.margePct, s.margeMinPct, "min");
  ajouter("immo_benefice_min", "Bénéfice", r.benefice, s.beneficeMin, "min");
  ajouter("immo_duree_max_mois", "Durée", dureeMois, s.dureeMaxMois, "max");
  ajouter("immo_apport_max", "Capital nécessaire", r.capitalNecessaire, s.apportMax, "max");
  return regles;
}
