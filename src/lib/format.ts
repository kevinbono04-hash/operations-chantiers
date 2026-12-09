// Formats d'affichage (CLAUDE.md §7.7) : 1 234 567 €, 09/12/2026, 17,6 %.
// Espace insécable fine (U+202F) comme séparateur de milliers, comme l'usage français.

const FUSEAU = "Europe/Paris";

const formateurEuros = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

const formateurEurosCentimes = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formateurNombre = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

const formateurDate = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: FUSEAU,
});

const formateurDateHeure = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: FUSEAU,
});

const TIRET = "—";

function enNombre(valeur: number | string | null | undefined): number | null {
  if (valeur === null || valeur === undefined || valeur === "") return null;
  const n = typeof valeur === "number" ? valeur : Number(valeur);
  return Number.isFinite(n) ? n : null;
}

/** 1234567 → « 1 234 567 € » ; valeur absente → « — ». */
export function euros(valeur: number | string | null | undefined, centimes = false): string {
  const n = enNombre(valeur);
  if (n === null) return TIRET;
  return (centimes ? formateurEurosCentimes : formateurEuros).format(n);
}

/** 17.575 → « 17,6 % ». */
export function pourcent(valeur: number | string | null | undefined, decimales = 1): string {
  const n = enNombre(valeur);
  if (n === null) return TIRET;
  return `${new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(n)} %`;
}

export function nombre(valeur: number | string | null | undefined): string {
  const n = enNombre(valeur);
  return n === null ? TIRET : formateurNombre.format(n);
}

function enDate(valeur: string | Date | null | undefined): Date | null {
  if (!valeur) return null;
  if (valeur instanceof Date) return valeur;
  // Une date seule (AAAA-MM-JJ) est lue à midi UTC pour ne jamais changer de jour.
  const d = /^\d{4}-\d{2}-\d{2}$/.test(valeur) ? new Date(`${valeur}T12:00:00Z`) : new Date(valeur);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** « 09/12/2026 » */
export function date(valeur: string | Date | null | undefined): string {
  const d = enDate(valeur);
  return d ? formateurDate.format(d) : TIRET;
}

/** « 09/12/2026 14:30 » */
export function dateHeure(valeur: string | Date | null | undefined): string {
  const d = enDate(valeur);
  return d ? formateurDateHeure.format(d).replace(",", "") : TIRET;
}

/** « il y a 2 h », « hier », « il y a 3 jours »… */
export function ilYA(valeur: string | Date | null | undefined, maintenant: Date = new Date()): string {
  const d = enDate(valeur);
  if (!d) return TIRET;
  const minutes = Math.round((maintenant.getTime() - d.getTime()) / 60000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const heures = Math.round(minutes / 60);
  if (heures < 24) return `il y a ${heures} h`;
  const jours = Math.round(heures / 24);
  if (jours === 1) return "hier";
  if (jours < 30) return `il y a ${jours} jours`;
  return date(d);
}

/** Initiales pour les avatars : « Claire Morel » → « CM ». */
export function initiales(nom: string | null | undefined): string {
  if (!nom) return "?";
  return nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((m) => m[0]?.toUpperCase() ?? "")
    .join("");
}

const formateurJourIso = new Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU, year: "numeric", month: "2-digit", day: "2-digit" });

/** Date du jour à Paris, au format AAAA-MM-JJ (celui des champs date de la base). */
export function aujourdhuiParis(maintenant: Date = new Date()): string {
  return formateurJourIso.format(maintenant);
}

/** « 2026-12-09 » + 3 jours → « 2026-12-12 ». */
export function plusJours(jourIso: string, jours: number): string {
  const d = new Date(`${jourIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + jours);
  return d.toISOString().slice(0, 10);
}
