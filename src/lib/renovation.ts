import { euros } from "@/lib/format";
import { heureParisVersUtc } from "@/lib/exif";

/** Les 9 étapes d'un lead de rénovation, dans l'ordre du kanban. */
export const ETAPES_LEAD = ["Nouveau", "Qualifié", "Visite planifiée", "Visite faite", "Devis en cours", "Devis envoyé", "Négociation", "Signé", "Perdu"] as const;
export type EtapeLead = (typeof ETAPES_LEAD)[number];

/** Le compte à rebours du devis ne court qu'entre la visite et l'envoi. */
export const ETAPES_COMPTE_A_REBOURS: readonly string[] = ["Visite faite", "Devis en cours"];

export const SEGMENTS = ["Particulier", "Marchand de biens", "Investisseur", "Syndic", "Professionnel"] as const;
export const RISQUES = ["Faible", "Moyen", "Élevé"] as const;
export const CONCLUSIONS_VISITE = ["Devis", "Étude complémentaire", "Refus"] as const;

/** « 20 000 € – 35 000 € », « à partir de 20 000 € », « jusqu'à 35 000 € » ou null. */
export function fourchetteBudget(min: number | null, max: number | null): string | null {
  if (min !== null && max !== null) return min === max ? euros(min) : `${euros(min)} – ${euros(max)}`;
  if (min !== null) return `à partir de ${euros(min)}`;
  if (max !== null) return `jusqu'à ${euros(max)}`;
  return null;
}

/** Instant ISO → valeur d'un champ « datetime-local » à l'heure de Paris (« AAAA-MM-JJTHH:MM »). */
export function versSaisieLocale(iso: string | null): string {
  if (!iso) return "";
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Europe/Paris",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Valeur « AAAA-MM-JJTHH:MM » saisie à l'heure de Paris → instant ISO (UTC), ou null. */
export function depuisSaisieLocale(saisie: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(saisie);
  if (!m) return null;
  const [an, mois, jour, h, mi] = m.slice(1).map(Number) as [number, number, number, number, number];
  return heureParisVersUtc(an, mois, jour, h, mi, 0).toISOString();
}
