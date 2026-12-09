// Vocabulaire des opérations de marchand de biens (CLAUDE.md §4, décision D-008).

export const STATUTS_OPERATION = [
  "Nouveau",
  "À chiffrer",
  "Analysé",
  "Visité",
  "Offre faite",
  "Offre acceptée",
  "Compromis",
  "Acheté",
  "En travaux",
  "En vente",
  "Vendu",
  "Abandonné",
] as const;
export type StatutOperation = (typeof STATUTS_OPERATION)[number];

/** Statuts que seule la direction peut donner (décision D-017, garde en base). */
export const STATUTS_DIRECTION: readonly StatutOperation[] = ["Offre faite", "Offre acceptée", "Compromis", "Acheté"];

export const TYPES_OPERATION = ["Appartement", "Maison", "Villa", "Immeuble", "Local", "Terrain", "Division"] as const;
export const SOURCES_OPERATION = ["Agence", "Apporteur", "Vendeur direct", "Annonce en ligne", "Réseau", "Autre"] as const;
export const POTENTIELS = ["Fort", "Moyen", "Faible"] as const;

/** Barre « avancement par phase » (D-008). « Abandonné » sort de la barre. */
export const PHASES_OPERATION: readonly { nom: string; statuts: readonly StatutOperation[] }[] = [
  { nom: "Étude", statuts: ["Nouveau", "À chiffrer", "Analysé", "Visité", "Offre faite"] },
  { nom: "Achat", statuts: ["Offre acceptée", "Compromis", "Acheté"] },
  { nom: "Travaux", statuts: ["En travaux"] },
  { nom: "Vente", statuts: ["En vente", "Vendu"] },
];

/** Rang de la phase en cours (0 à 3), ou null pour une opération abandonnée. */
export function phaseOperation(statut: string): number | null {
  const i = PHASES_OPERATION.findIndex((p) => (p.statuts as readonly string[]).includes(statut));
  return i === -1 ? null : i;
}

export function estStatutOperation(v: string): v is StatutOperation {
  return (STATUTS_OPERATION as readonly string[]).includes(v);
}

export const CATEGORIES_VERIFICATION = ["Bien", "Copropriété", "Technique", "Urbanisme", "Finance", "Commercial", "Documents"] as const;
export const STATUTS_VERIFICATION = ["À vérifier", "OK", "Problème", "Sans objet"] as const;
export type StatutVerification = (typeof STATUTS_VERIFICATION)[number];
