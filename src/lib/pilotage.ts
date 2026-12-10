// Pilotage : indicateurs des comptes rendus et des objectifs, périodes.

export const INDICATEURS_OBJECTIF = [
  "appels",
  "contacts_utiles",
  "biens_recus",
  "analyses",
  "visites",
  "devis",
  "relances",
  "signatures",
  "operations_achetees",
  "chiffre_affaires_ht",
] as const;
export type IndicateurObjectif = (typeof INDICATEURS_OBJECTIF)[number];

export const LIBELLES_INDICATEURS: Record<IndicateurObjectif, string> = {
  appels: "Appels",
  contacts_utiles: "Contacts utiles",
  biens_recus: "Biens reçus",
  analyses: "Analyses",
  visites: "Visites",
  devis: "Devis envoyés",
  relances: "Relances faites",
  signatures: "Signatures",
  operations_achetees: "Opérations achetées",
  chiffre_affaires_ht: "Chiffre d'affaires HT",
};

/** Compteurs du compte rendu du soir (le reste des indicateurs ne se saisit pas). */
export const COMPTEURS_CR = ["appels", "contacts_utiles", "biens_recus", "analyses", "visites", "devis", "relances", "signatures"] as const;
export type CompteurCR = (typeof COMPTEURS_CR)[number];

export function libelleIndicateur(code: string): string {
  return (LIBELLES_INDICATEURS as Record<string, string>)[code] ?? code;
}

/** Progression bornée à 0–100 % ; null si la cible est nulle. */
export function progressionPct(realise: number | null | undefined, cible: number | null | undefined): number | null {
  if (!cible || cible <= 0) return null;
  return Math.max(0, Math.min(100, ((realise ?? 0) / cible) * 100));
}

/** Rythme attendu à date : part de la période déjà écoulée (jour courant inclus), en %. */
export function rythmeAttenduPct(debut: string, fin: string, jour: string): number {
  const d = Date.parse(`${debut}T12:00:00Z`);
  const f = Date.parse(`${fin}T12:00:00Z`);
  const j = Date.parse(`${jour}T12:00:00Z`);
  const total = Math.round((f - d) / 86_400_000) + 1;
  const ecoule = Math.round((j - d) / 86_400_000) + 1;
  return Math.max(0, Math.min(100, (ecoule / total) * 100));
}

/** Premier et dernier jour du mois d'une date AAAA-MM-JJ. */
export function bornesMois(jour: string): { debut: string; fin: string } {
  const [a, m] = jour.split("-").map(Number);
  const dernier = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, "0");
  return { debut: `${a}-${mm}-01`, fin: `${a}-${mm}-${String(dernier).padStart(2, "0")}` };
}

/** Lundi et dimanche de la semaine d'une date AAAA-MM-JJ. */
export function bornesSemaine(jour: string): { debut: string; fin: string } {
  const t = Date.parse(`${jour}T12:00:00Z`);
  const decalage = (new Date(t).getUTCDay() + 6) % 7;
  const lundi = new Date(t - decalage * 86_400_000);
  const dimanche = new Date(lundi.getTime() + 6 * 86_400_000);
  return { debut: lundi.toISOString().slice(0, 10), fin: dimanche.toISOString().slice(0, 10) };
}
