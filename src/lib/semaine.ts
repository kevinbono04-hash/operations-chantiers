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
  rdv: "Rendez-vous",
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

export type ElementAgenda = {
  date: string;
  type: TypeAgenda;
  titre: string;
  href?: string;
  detail?: string | null;
  /** Heure à Paris (« 09:30 ») pour un rendez-vous à heure fixe. */
  heure?: string | null;
  /** Identifiant du rendez-vous, pour le retirer de l'agenda. */
  id?: string;
};
export type JourAgenda = { date: string; libelle: string; elements: ElementAgenda[] };

/** Libellé court d'un jour : « Aujourd'hui », « Demain », puis « lundi 14/12 ». */
export function libelleJour(jourIso: string, aujourdhui: string): string {
  if (jourIso === aujourdhui) return "Aujourd'hui";
  if (jourIso === plusJours(aujourdhui, 1)) return "Demain";
  return `${JOURS[jourSemaine(jourIso)]} ${jourIso.slice(8, 10)}/${jourIso.slice(5, 7)}`;
}

/** Les 7 jours à venir (aujourd'hui compris), même vides, chacun avec ses éléments dans l'ordre des types. */
export function agendaSemaine(elements: ElementAgenda[], aujourdhui: string, nombre = 7): JourAgenda[] {
  return Array.from({ length: nombre }, (_, i) => {
    const jour = plusJours(aujourdhui, i);
    return { date: jour, libelle: libelleJour(jour, aujourdhui), elements: elementsDuJour(elements, jour) };
  });
}

const ORDRE_TYPES = Object.keys(TYPES_AGENDA);

/** Les éléments d'un jour : d'abord ceux à heure fixe (dans l'ordre des heures), puis par type. */
export function elementsDuJour(elements: ElementAgenda[], jour: string): ElementAgenda[] {
  return elements
    .filter((e) => e.date.slice(0, 10) === jour)
    .sort(
      (a, b) =>
        (a.heure ? 0 : 1) - (b.heure ? 0 : 1) ||
        (a.heure ?? "").localeCompare(b.heure ?? "") ||
        ORDRE_TYPES.indexOf(a.type) - ORDRE_TYPES.indexOf(b.type) ||
        a.titre.localeCompare(b.titre, "fr"),
    );
}

// -----------------------------------------------------------------------------
// Agenda à la semaine et au mois (phase 7f)
// -----------------------------------------------------------------------------

export type VueAgenda = "semaine" | "mois";
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** Dernier jour du mois d'une date AAAA-MM-JJ. */
function finDuMois(jourIso: string): string {
  const d = new Date(`${jourIso.slice(0, 7)}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return d.toISOString().slice(0, 10);
}

/** Même jour du mois voisin (ramené au dernier jour si besoin : 31/01 + 1 mois → 28/02). */
function moisVoisin(jourIso: string, sens: 1 | -1): string {
  const premier = new Date(`${jourIso.slice(0, 7)}-01T12:00:00Z`);
  premier.setUTCMonth(premier.getUTCMonth() + sens);
  const iso = premier.toISOString().slice(0, 10);
  const jour = Math.min(Number(jourIso.slice(8, 10)), Number(finDuMois(iso).slice(8, 10)));
  return `${iso.slice(0, 8)}${String(jour).padStart(2, "0")}`;
}

/**
 * La période affichée : une semaine du lundi au dimanche, ou un mois en semaines complètes
 * (la grille commence le lundi et finit le dimanche). `jours` liste chaque case de la grille.
 */
export function periodeAgenda(vue: VueAgenda, ancre: string) {
  if (vue === "semaine") {
    const debut = lundiDe(ancre);
    const fin = plusJours(debut, 6);
    const memeMois = debut.slice(5, 7) === fin.slice(5, 7);
    const titre = `Semaine du ${Number(debut.slice(8, 10))}${memeMois ? "" : ` ${MOIS[Number(debut.slice(5, 7)) - 1]}`} au ${Number(fin.slice(8, 10))} ${MOIS[Number(fin.slice(5, 7)) - 1]} ${fin.slice(0, 4)}`;
    return { debut, fin, jours: Array.from({ length: 7 }, (_, i) => plusJours(debut, i)), titre, precedent: plusJours(ancre, -7), suivant: plusJours(ancre, 7) };
  }
  const premier = `${ancre.slice(0, 7)}-01`;
  const dernier = finDuMois(ancre);
  const debut = lundiDe(premier);
  const fin = plusJours(lundiDe(dernier), 6);
  const nombre = Math.round((Date.parse(`${fin}T12:00:00Z`) - Date.parse(`${debut}T12:00:00Z`)) / 86_400_000) + 1;
  const nom = MOIS[Number(ancre.slice(5, 7)) - 1];
  return {
    debut,
    fin,
    jours: Array.from({ length: nombre }, (_, i) => plusJours(debut, i)),
    titre: `${nom.charAt(0).toUpperCase()}${nom.slice(1)} ${ancre.slice(0, 4)}`,
    precedent: moisVoisin(ancre, -1),
    suivant: moisVoisin(ancre, 1),
  };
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

export const TYPES_RENDEZ_VOUS = ["Réunion", "Rendez-vous", "Visite", "Appel"] as const;

/** « 2026-12-10 » + « 09:30 » à Paris → instant ISO avec le décalage du jour (+01:00 l'hiver, +02:00 l'été). */
export function instantParis(jour: string, heure: string): string {
  const approx = new Date(`${jour}T${heure}:00Z`);
  const nom =
    new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", timeZoneName: "shortOffset" }).formatToParts(approx).find((p) => p.type === "timeZoneName")
      ?.value ?? "GMT+1";
  const m = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(nom);
  const decalage = m ? `${m[1]}${m[2].padStart(2, "0")}:${m[3] ?? "00"}` : "+00:00";
  return `${jour}T${heure}:00${decalage}`;
}
