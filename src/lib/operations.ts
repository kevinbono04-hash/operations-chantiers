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

/**
 * Les 6 étapes d'une opération (phase 7, D-073). Chaque étape regroupe des statuts
 * détaillés, gardés comme jalons : « Compromis » est un jalon de l'étape Financement.
 * `entree` : statut donné quand on dépose une opération dans l'étape.
 */
export const ETAPES_OPERATION = [
  { nom: "Opportunité", statuts: ["Nouveau", "À chiffrer"], entree: "Nouveau", passage: "Prix et surface renseignés" },
  { nom: "Analyse", statuts: ["Analysé", "Visité", "Offre faite"], entree: "Analysé", passage: "Offre acceptée" },
  { nom: "Financement", statuts: ["Offre acceptée", "Compromis"], entree: "Offre acceptée", passage: "Acte signé" },
  { nom: "Travaux", statuts: ["Acheté", "En travaux"], entree: "Acheté", passage: "Réception faite ou mise en vente" },
  { nom: "Commercialisation", statuts: ["En vente"], entree: "En vente", passage: "Tout est vendu" },
  { nom: "Clôturée", statuts: ["Vendu"], entree: "Vendu", passage: null },
] as const satisfies readonly { nom: string; statuts: readonly StatutOperation[]; entree: StatutOperation; passage: string | null }[];

export type EtapeOperation = (typeof ETAPES_OPERATION)[number]["nom"] | "Abandonnée";
export const NOMS_ETAPES: readonly EtapeOperation[] = [...ETAPES_OPERATION.map((e) => e.nom), "Abandonnée"];

/** Libellé du jalon pour chaque statut détaillé (ce qui est fait, en clair). */
export const JALONS_STATUT: Record<StatutOperation, string> = {
  Nouveau: "Repérée",
  "À chiffrer": "À chiffrer",
  Analysé: "Chiffrée",
  Visité: "Visitée",
  "Offre faite": "Offre envoyée",
  "Offre acceptée": "Offre acceptée",
  Compromis: "Compromis signé",
  Acheté: "Acte signé",
  "En travaux": "Travaux démarrés",
  "En vente": "En vente",
  Vendu: "Tout est vendu",
  Abandonné: "Abandonnée",
};

/** Étape d'un statut détaillé (« Compromis » → « Financement »). */
export function etapeOperation(statut: string): EtapeOperation {
  return ETAPES_OPERATION.find((e) => (e.statuts as readonly string[]).includes(statut))?.nom ?? "Abandonnée";
}

/** « Analyse · Chiffrée » ; « Abandonnée » seul quand l'étape et le jalon se confondent. */
export function libelleEtapeJalon(statut: string): string {
  const etape = etapeOperation(statut);
  const jalon = estStatutOperation(statut) ? JALONS_STATUT[statut] : statut;
  return etape === jalon ? etape : `${etape} · ${jalon}`;
}

/** Rang de l'étape (0 à 5), ou null pour une opération abandonnée. */
export function rangEtape(statut: string): number | null {
  const i = ETAPES_OPERATION.findIndex((e) => (e.statuts as readonly string[]).includes(statut));
  return i === -1 ? null : i;
}

export function estEtapeOperation(v: string): v is EtapeOperation {
  return (NOMS_ETAPES as readonly string[]).includes(v);
}

/** Statut à donner quand on dépose une opération dans une étape (inchangé si elle y est déjà). */
export function statutPourEtape(etape: EtapeOperation, statutActuel: string): StatutOperation {
  if (etape === "Abandonnée") return "Abandonné";
  const e = ETAPES_OPERATION.find((x) => x.nom === etape)!;
  return (e.statuts as readonly string[]).includes(statutActuel) ? (statutActuel as StatutOperation) : e.entree;
}

export function estStatutOperation(v: string): v is StatutOperation {
  return (STATUTS_OPERATION as readonly string[]).includes(v);
}

export const CATEGORIES_VERIFICATION = ["Bien", "Copropriété", "Technique", "Urbanisme", "Finance", "Commercial", "Documents"] as const;
export const STATUTS_VERIFICATION = ["À vérifier", "OK", "Problème", "Sans objet"] as const;
export type StatutVerification = (typeof STATUTS_VERIFICATION)[number];

// -----------------------------------------------------------------------------
// Modèles d'opération (phase 7e, D-087)
// -----------------------------------------------------------------------------

export const MODELES_OPERATION = [
  { valeur: "Achat-revente", libelle: "Achat-rénovation-revente", description: "La société achète, rénove et revend.", court: null },
  { valeur: "SPV investisseurs", libelle: "SPV investisseurs", description: "Des investisseurs apportent les fonds ; les gains sont partagés à la revente.", court: "SPV" },
  { valeur: "Accompagnement Club", libelle: "Accompagnement Club", description: "Un membre du Club achète ; nous l'accompagnons étape par étape.", court: "Club" },
] as const;
export type ModeleOperation = (typeof MODELES_OPERATION)[number]["valeur"];

export function estModeleOperation(v: string): v is ModeleOperation {
  return MODELES_OPERATION.some((m) => m.valeur === v);
}
