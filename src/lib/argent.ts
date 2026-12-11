// Rubrique Argent (phase 7b). Partagé par le serveur et le navigateur.

export const TYPES_FINANCEMENT = ["Apport", "Compte courant d'associé", "Prêt bancaire", "Prêt investisseur", "Crédit vendeur", "Autre"] as const;
export type TypeFinancement = (typeof TYPES_FINANCEMENT)[number];

/** Niveau de certitude d'un financement : à vérifier → connu → signé. */
export const STATUTS_FINANCEMENT = ["À vérifier", "Connu", "Signé"] as const;
export type StatutFinancement = (typeof STATUTS_FINANCEMENT)[number];

/** « 1 234 567,5 € » ou « 1234567.5 » → 1234567.5 ; vide → null ; illisible → NaN. */
export function lireMontant(texte: string): number | null {
  const propre = texte.replace(/[\s  €%]/g, "").replace(",", ".");
  if (propre === "") return null;
  const n = Number(propre);
  return Number.isFinite(n) ? n : Number.NaN;
}
