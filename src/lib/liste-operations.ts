// Filtres et tris de la liste des opérations. La même logique sert à l'écran et à
// l'export CSV : on exporte exactement ce que l'on voit.

import { estEtapeOperation, etapeOperation } from "@/lib/operations";

export const TRIS_OPERATIONS = {
  recent: "Plus récentes",
  marge: "Meilleure marge",
  benefice: "Plus gros bénéfice",
  echeance: "Échéance la plus proche",
  maj: "Modifiées récemment",
} as const;
export type TriOperations = keyof typeof TRIS_OPERATIONS;

export type FiltresOperations = {
  q: string;
  /** Étape (Opportunité… Clôturée, Abandonnée) : le filtre principal depuis la phase 7. */
  etape: string;
  statut: string;
  ville: string;
  type: string;
  responsable: string;
  potentiel: string;
  tri: TriOperations;
};

export type OperationListe = {
  ref: string | null;
  titre: string | null;
  ville: string | null;
  secteur?: string | null;
  adresse?: string | null;
  type: string | null;
  statut: string | null;
  potentiel: string | null;
  responsable_id: string | null;
  marge_pct: number | null;
  benefice: number | null;
  echeance: string | null;
  updated_at: string | null;
};

type Params = Record<string, string | string[] | undefined>;

function texte(v: string | string[] | undefined, max = 80): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export function lireFiltres(params: Params): FiltresOperations {
  const tri = texte(params.tri);
  return {
    q: texte(params.q),
    etape: estEtapeOperation(texte(params.etape)) ? texte(params.etape) : "",
    statut: texte(params.statut),
    ville: texte(params.ville),
    type: texte(params.type),
    responsable: texte(params.responsable),
    potentiel: texte(params.potentiel),
    tri: tri in TRIS_OPERATIONS ? (tri as TriOperations) : "recent",
  };
}

/** Paramètres d'URL des filtres actifs (les valeurs vides et le tri par défaut sont omis). */
export function paramsFiltres(f: Partial<FiltresOperations>, extra: Record<string, string> = {}): URLSearchParams {
  const p = new URLSearchParams();
  for (const [cle, valeur] of Object.entries({ ...f, ...extra })) {
    if (valeur && !(cle === "tri" && valeur === "recent")) p.set(cle, valeur);
  }
  return p;
}

/** Sans accents ni majuscules, pour une recherche tolérante (« Menton » = « menton »). */
function normaliser(v: string): string {
  return v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function comparerNombres(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1; // les inconnus en dernier
  if (b === null) return -1;
  return b - a;
}

function comparerTextes(a: string | null, b: string | null, sens: 1 | -1): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return sens * a.localeCompare(b, "fr", { numeric: true });
}

export function filtrerOperations<T extends OperationListe>(ops: readonly T[], f: FiltresOperations, sansStatut = false): T[] {
  const recherche = normaliser(f.q);
  const filtrees = ops.filter(
    (o) =>
      (sansStatut || !f.statut || o.statut === f.statut) &&
      (sansStatut || !f.etape || etapeOperation(o.statut ?? "") === f.etape) &&
      (!f.ville || o.ville === f.ville) &&
      (!f.type || o.type === f.type) &&
      (!f.responsable || (f.responsable === "aucun" ? o.responsable_id === null : o.responsable_id === f.responsable)) &&
      (!f.potentiel || o.potentiel === f.potentiel) &&
      (!recherche ||
        [o.ref, o.titre, o.ville, o.secteur, o.adresse, o.type].some((v) => v && normaliser(v).includes(recherche))),
  );
  const tri: Record<TriOperations, (a: T, b: T) => number> = {
    recent: (a, b) => comparerTextes(a.ref, b.ref, -1),
    marge: (a, b) => comparerNombres(a.marge_pct, b.marge_pct),
    benefice: (a, b) => comparerNombres(a.benefice, b.benefice),
    echeance: (a, b) => comparerTextes(a.echeance, b.echeance, 1),
    maj: (a, b) => comparerTextes(a.updated_at, b.updated_at, -1),
  };
  return filtrees.sort((a, b) => tri[f.tri](a, b) || comparerTextes(a.ref, b.ref, -1));
}

/** Valeurs distinctes non vides, triées à la française (listes des filtres). */
export function valeursDistinctes(valeurs: readonly (string | null)[]): string[] {
  return [...new Set(valeurs.filter((v): v is string => Boolean(v)))].sort((a, b) => a.localeCompare(b, "fr"));
}
