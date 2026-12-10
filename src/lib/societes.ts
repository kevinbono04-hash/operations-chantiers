// Sociétés du groupe (phase 7a, D-070). Partagé par le serveur et le navigateur.

export const ACTIVITES_SOCIETE = ["Marchand de biens", "Rénovation", "Club", "Holding", "Autre"] as const;
export type ActiviteSociete = (typeof ACTIVITES_SOCIETE)[number];

export const COULEURS_SOCIETE = ["bleu", "violet", "orange", "vert", "rose", "cyan", "ambre", "gris"] as const;
export type CouleurSociete = (typeof COULEURS_SOCIETE)[number];

export const STATUTS_SOCIETE = ["Existe", "À créer"] as const;

export const REGIMES_TVA_SOCIETE = { marge: "TVA sur marge", prix_total: "TVA sur le prix total", aucune: "Pas de TVA" } as const;

export type Societe = {
  id: string;
  nom: string;
  nom_court: string | null;
  activite: string;
  couleur: string;
  statut: string;
};

/** Nom affiché dans les pastilles et les listes serrées. */
export function nomCourt(s: Pick<Societe, "nom" | "nom_court">): string {
  return s.nom_court?.trim() || s.nom;
}

// Classes écrites en entier : Tailwind ne voit que les noms complets.
const PASTILLE: Record<CouleurSociete, { point: string; fond: string }> = {
  bleu: { point: "bg-sky-500", fond: "bg-sky-500/12 text-sky-800 dark:text-sky-300" },
  violet: { point: "bg-violet-500", fond: "bg-violet-500/12 text-violet-800 dark:text-violet-300" },
  orange: { point: "bg-orange-500", fond: "bg-orange-500/12 text-orange-800 dark:text-orange-300" },
  vert: { point: "bg-emerald-500", fond: "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300" },
  rose: { point: "bg-rose-500", fond: "bg-rose-500/12 text-rose-800 dark:text-rose-300" },
  cyan: { point: "bg-cyan-500", fond: "bg-cyan-500/12 text-cyan-800 dark:text-cyan-300" },
  ambre: { point: "bg-amber-500", fond: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  gris: { point: "bg-slate-400", fond: "bg-slate-500/12 text-slate-700 dark:text-slate-300" },
};

export function classesCouleur(couleur: string | null | undefined) {
  return PASTILLE[(COULEURS_SOCIETE as readonly string[]).includes(couleur ?? "") ? (couleur as CouleurSociete) : "gris"];
}

/** Nom du cookie qui garde la société choisie dans le sélecteur (vide : toutes). */
export const COOKIE_SOCIETE = "societe";

export function estUuid(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

/**
 * Couleur des courbes (trait de 2 px), validée pour le daltonisme et le contraste
 * sur fond clair et sombre (skill dataviz : bleu, violet, orange, vert).
 */
const TRAITS: Record<CouleurSociete, { clair: string; sombre: string }> = {
  bleu: { clair: "#0084d1", sombre: "#00a6f4" },
  violet: { clair: "#7f22fe", sombre: "#8e51ff" },
  orange: { clair: "#f54900", sombre: "#ff6900" },
  vert: { clair: "#009966", sombre: "#00a670" },
  rose: { clair: "#e60076", sombre: "#f6339a" },
  cyan: { clair: "#0092b8", sombre: "#00b8db" },
  ambre: { clair: "#bb4d00", sombre: "#e17100" },
  gris: { clair: "#62748e", sombre: "#90a1b9" },
};

export function couleurTrait(couleur: string | null | undefined, sombre: boolean): string {
  const t = TRAITS[(COULEURS_SOCIETE as readonly string[]).includes(couleur ?? "") ? (couleur as CouleurSociete) : "gris"];
  return sombre ? t.sombre : t.clair;
}
