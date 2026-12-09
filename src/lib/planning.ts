import { plusJours } from "@/lib/format";

// Planning des chantiers : jours ouvrés (lundi → vendredi) et décalage en
// cascade des tâches dépendantes (décision D-047). Toutes les dates sont au
// format AAAA-MM-JJ, celui des champs date de la base.

/** 0 = dimanche … 6 = samedi. */
function jourSemaine(jourIso: string): number {
  return new Date(`${jourIso}T12:00:00Z`).getUTCDay();
}

export function estJourOuvre(jourIso: string): boolean {
  const j = jourSemaine(jourIso);
  return j !== 0 && j !== 6;
}

/** Le jour lui-même s'il est ouvré, sinon le lundi suivant. */
export function jourOuvreAuPlusTot(jourIso: string): string {
  let j = jourIso;
  while (!estJourOuvre(j)) j = plusJours(j, 1);
  return j;
}

/** Avance (ou recule, si n < 0) de n jours ouvrés. */
export function ajouterJoursOuvres(jourIso: string, n: number): string {
  let j = jourIso;
  const pas = n < 0 ? -1 : 1;
  for (let reste = Math.abs(n); reste > 0; ) {
    j = plusJours(j, pas);
    if (estJourOuvre(j)) reste -= 1;
  }
  return j;
}

/** Nombre de jours ouvrés de debut à fin, bornes comprises (0 si fin < debut). */
export function joursOuvresEntre(debut: string, fin: string): number {
  if (fin < debut) return 0;
  let n = 0;
  for (let j = debut; j <= fin; j = plusJours(j, 1)) if (estJourOuvre(j)) n += 1;
  return n;
}

/** Fin d'une tâche qui commence à `debut` et dure `duree` jours ouvrés (au moins 1). */
export function finPourDuree(debut: string, duree: number): string {
  return ajouterJoursOuvres(jourOuvreAuPlusTot(debut), Math.max(1, duree) - 1);
}

export type TachePlanifiee = {
  id: string;
  debut: string | null;
  fin: string | null;
  depend_de: string | null;
};

export type Changement = { id: string; debut: string; fin: string };

/**
 * Déplace une tâche, puis pousse en cascade celles qui en dépendent.
 *
 * - La tâche déplacée garde sa durée en jours ouvrés, sauf si une nouvelle fin
 *   est donnée (redimensionnement).
 * - Une tâche dépendante commence au plus tôt le jour ouvré qui suit la fin de
 *   celle dont elle dépend. On la pousse si besoin, en gardant sa durée ; on ne
 *   la ramène jamais en arrière (un retard rattrapé ne déplace rien tout seul).
 * - Une boucle de dépendances (A dépend de B qui dépend de A) est ignorée.
 *
 * Renvoie seulement les tâches dont les dates changent.
 */
export function decalerEnCascade(
  taches: TachePlanifiee[],
  id: string,
  nouveauDebut: string,
  nouvelleFin?: string,
): Changement[] {
  const parId = new Map(taches.map((t) => [t.id, { ...t }]));
  const tache = parId.get(id);
  if (!tache) return [];

  const debut = jourOuvreAuPlusTot(nouveauDebut);
  const duree =
    nouvelleFin !== undefined
      ? Math.max(1, joursOuvresEntre(debut, nouvelleFin))
      : tache.debut && tache.fin
        ? Math.max(1, joursOuvresEntre(tache.debut, tache.fin))
        : 1;
  tache.debut = debut;
  tache.fin = finPourDuree(debut, duree);

  const dependantes = new Map<string, TachePlanifiee[]>();
  for (const t of parId.values()) {
    if (!t.depend_de) continue;
    const liste = dependantes.get(t.depend_de) ?? [];
    liste.push(t);
    dependantes.set(t.depend_de, liste);
  }

  const vues = new Set<string>([id]);
  const file = [tache];
  while (file.length) {
    const amont = file.shift()!;
    if (!amont.fin) continue;
    const auPlusTot = ajouterJoursOuvres(amont.fin, 1);
    for (const aval of dependantes.get(amont.id) ?? []) {
      if (vues.has(aval.id)) continue;
      vues.add(aval.id);
      if (aval.debut && aval.debut >= auPlusTot) continue;
      const d = aval.debut && aval.fin ? Math.max(1, joursOuvresEntre(aval.debut, aval.fin)) : 1;
      aval.debut = auPlusTot;
      aval.fin = finPourDuree(auPlusTot, d);
      file.push(aval);
    }
  }

  const avant = new Map(taches.map((t) => [t.id, t]));
  const changements: Changement[] = [];
  for (const t of parId.values()) {
    const origine = avant.get(t.id)!;
    if (t.debut && t.fin && (t.debut !== origine.debut || t.fin !== origine.fin)) {
      changements.push({ id: t.id, debut: t.debut, fin: t.fin });
    }
  }
  return changements;
}

/** Bornes d'affichage d'un planning : du lundi de la 1re tâche au dimanche de la dernière. */
export function bornesPlanning(taches: { debut: string | null; fin: string | null }[]): {
  debut: string;
  fin: string;
} | null {
  const debuts = taches.map((t) => t.debut).filter((d): d is string => !!d);
  const fins = taches.map((t) => t.fin ?? t.debut).filter((d): d is string => !!d);
  if (!debuts.length) return null;
  const min = debuts.reduce((a, b) => (a < b ? a : b));
  const max = fins.reduce((a, b) => (a > b ? a : b));
  const lundi = plusJours(min, -((jourSemaine(min) + 6) % 7));
  const dimanche = plusJours(max, (7 - jourSemaine(max)) % 7);
  return { debut: lundi, fin: dimanche };
}

/** Écart en jours calendaires (b − a). */
export function ecartJours(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
}
