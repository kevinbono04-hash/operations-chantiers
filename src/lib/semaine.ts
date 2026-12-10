// Ma semaine et Équipe (phase 7d) : agenda des 7 jours, revue de la semaine, charge de travail.
// Fonctions pures, testées dans tests/unit/semaine.test.ts.

import { plusJours } from "@/lib/format";

export const IMPACTS_DECISION = ["Faible", "Moyen", "Fort"] as const;
export const STATUTS_DECISION = ["Ouverte", "Décidée", "Abandonnée"] as const;
export const LETTRES_RACI = { R: "Réalise", A: "Arbitre", C: "Consulté" } as const;

const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const jourSemaine = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();

/** Le lundi de la semaine d'un jour (« 2026-12-10 », un jeudi → « 2026-12-07 »). */
export function lundiDe(jourIso: string): string {
  return plusJours(jourIso, -((jourSemaine(jourIso) + 6) % 7));
}

// -----------------------------------------------------------------------------
// Agenda des 7 jours
// -----------------------------------------------------------------------------

export const TYPES_AGENDA = {
  visite: "Visite",
  relance: "Relance",
  tache: "Fin de tâche",
  echeance: "Échéance",
  decision: "Décision",
  investisseur: "Investisseur",
  facture: "Facture",
  acte: "Acte",
  vente: "Vente",
  chantier: "Fin de chantier",
} as const;
export type TypeAgenda = keyof typeof TYPES_AGENDA;

export type ElementAgenda = { date: string; type: TypeAgenda; titre: string; href?: string; detail?: string | null };
export type JourAgenda = { date: string; libelle: string; elements: ElementAgenda[] };

/** Libellé court d'un jour : « Aujourd'hui », « Demain », puis « lundi 14/12 ». */
export function libelleJour(jourIso: string, aujourdhui: string): string {
  if (jourIso === aujourdhui) return "Aujourd'hui";
  if (jourIso === plusJours(aujourdhui, 1)) return "Demain";
  return `${JOURS[jourSemaine(jourIso)]} ${jourIso.slice(8, 10)}/${jourIso.slice(5, 7)}`;
}

/** Les 7 jours à venir (aujourd'hui compris), même vides, chacun avec ses éléments dans l'ordre des types. */
export function agendaSemaine(elements: ElementAgenda[], aujourdhui: string, nombre = 7): JourAgenda[] {
  const ordre = Object.keys(TYPES_AGENDA);
  return Array.from({ length: nombre }, (_, i) => {
    const jour = plusJours(aujourdhui, i);
    return {
      date: jour,
      libelle: libelleJour(jour, aujourdhui),
      elements: elements
        .filter((e) => e.date.slice(0, 10) === jour)
        .sort((a, b) => ordre.indexOf(a.type) - ordre.indexOf(b.type) || a.titre.localeCompare(b.titre, "fr")),
    };
  });
}

// -----------------------------------------------------------------------------
// Revue de la semaine
// -----------------------------------------------------------------------------

export function progressionRevue(points: { id: string }[], coches: { point_id: string; fait: boolean }[]) {
  const faits = points.filter((p) => coches.some((c) => c.point_id === p.id && c.fait)).length;
  const total = points.length;
  return { faits, total, pct: total ? Math.round((faits / total) * 100) : 0, texte: `${faits} sur ${total}` };
}

// -----------------------------------------------------------------------------
// Charge de travail
// -----------------------------------------------------------------------------

export const TYPES_CHARGE = ["taches", "operations", "leads", "relances", "decisions"] as const;
export type TypeCharge = (typeof TYPES_CHARGE)[number];
export type ElementCharge = { profil_id: string | null; type: TypeCharge; echeance: string | null };

export type ChargePersonne = { profil_id: string; total: number; enRetard: number; parType: Record<TypeCharge, number>; niveau: "Légère" | "Normale" | "Chargée" };

/**
 * Ce que chacun a sur les bras : tâches ouvertes, opérations et leads suivis, relances
 * à faire, décisions à trancher. « Chargée » à partir de `seuil` dossiers ou de 3 retards.
 */
export function chargeParPersonne(elements: ElementCharge[], profils: string[], aujourdhui: string, seuil = 15): ChargePersonne[] {
  return profils.map((profil_id) => {
    const siens = elements.filter((e) => e.profil_id === profil_id);
    const parType = Object.fromEntries(TYPES_CHARGE.map((t) => [t, siens.filter((e) => e.type === t).length])) as Record<TypeCharge, number>;
    const enRetard = siens.filter((e) => e.echeance !== null && e.echeance < aujourdhui).length;
    const total = siens.length;
    const niveau = total >= seuil || enRetard >= 3 ? "Chargée" : total >= Math.ceil(seuil / 3) ? "Normale" : "Légère";
    return { profil_id, total, enRetard, parType, niveau };
  });
}
