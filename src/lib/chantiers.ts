// Listes de valeurs du module Chantiers (identiques aux contraintes de la base).

export const STATUTS_CHANTIER = ["À préparer", "Planifié", "En cours", "En pause", "Réception", "Réserves", "Terminé"] as const;
export const STATUTS_TACHE = ["À faire", "En cours", "Bloquée", "Terminée"] as const;
export const PRIORITES = ["Basse", "Normale", "Haute", "Urgente"] as const;
export const GRAVITES = ["Faible", "Moyenne", "Haute", "Bloquante"] as const;
export const STATUTS_PROBLEME = ["Ouvert", "En cours", "Résolu"] as const;
export const METEOS = ["Ensoleillé", "Nuageux", "Pluie", "Vent", "Froid", "Canicule"] as const;

export type StatutChantier = (typeof STATUTS_CHANTIER)[number];
export type StatutTache = (typeof STATUTS_TACHE)[number];

export type ElementChecklist = { texte: string; fait: boolean };

/** Lit la checklist stockée en JSON, en ignorant tout élément mal formé. */
export function lireChecklist(valeur: unknown): ElementChecklist[] {
  if (!Array.isArray(valeur)) return [];
  return valeur
    .filter((e): e is { texte: unknown; fait?: unknown } => typeof e === "object" && e !== null && "texte" in e)
    .map((e) => ({ texte: String(e.texte), fait: e.fait === true }));
}

/** « 2/5 » : éléments cochés sur le total. */
export function resumeChecklist(liste: ElementChecklist[]): string | null {
  return liste.length ? `${liste.filter((e) => e.fait).length}/${liste.length}` : null;
}

/** Chantiers qui comptent pour la règle `chantiers_simultanes_max`. */
export function avertissementSimultanes(enCours: number, max: number | null): string | null {
  if (max === null || enCours < max) return null;
  return `Déjà ${enCours} chantier(s) en cours pour un maximum conseillé de ${max}.`;
}
