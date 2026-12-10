// Échéancier de facturation type (phase 7f, D-093) : il découpe le devis HT d'un chantier
// en factures préparées (brouillons), datées selon les étapes du chantier.
import { plusJours } from "@/lib/format";
import { arrondi2 } from "@/lib/calculs/devis";

export const MOMENTS_ECHEANCE = ["Signature", "Démarrage", "Mi-chantier", "Réception"] as const;
export type MomentEcheance = (typeof MOMENTS_ECHEANCE)[number];
export type TypeFacture = "Acompte" | "Situation" | "Solde";

export type TrancheType = { libelle: string; moment: MomentEcheance; type_facture: TypeFacture; pct: number };
export type FacturePreparee = { libelle: string; type: TypeFacture; pct: number; montantHt: number; montantTtc: number; date: string };

/** Nombre de jours entre deux dates AAAA-MM-JJ. */
const ecartJours = (de: string, a: string) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);

/** Date prévue d'une tranche ; jamais dans le passé (une tranche en retard se prépare pour aujourd'hui). */
export function dateEcheance(moment: MomentEcheance, aujourdhui: string, debut: string | null, fin: string | null): string {
  let d = aujourdhui;
  if (moment === "Démarrage") d = debut ?? aujourdhui;
  else if (moment === "Réception") d = fin ?? debut ?? aujourdhui;
  else if (moment === "Mi-chantier") d = debut && fin ? plusJours(debut, Math.floor(ecartJours(debut, fin) / 2)) : (debut ?? aujourdhui);
  return d < aujourdhui ? aujourdhui : d;
}

/**
 * Factures préparées à partir de l'échéancier type. La dernière tranche prend le reste :
 * la somme des factures retombe exactement sur le devis HT. Si les pourcentages ne font pas
 * 100 %, ils sont ramenés à 100 % (même proportion).
 */
export function preparerEcheancier(
  tranches: TrancheType[],
  { montantHt, tvaPct, aujourdhui, debut, fin }: { montantHt: number; tvaPct: number; aujourdhui: string; debut: string | null; fin: string | null },
): FacturePreparee[] {
  const total = tranches.reduce((s, t) => s + t.pct, 0);
  if (montantHt <= 0 || total <= 0) return [];
  let reste = arrondi2(montantHt);
  return tranches.map((t, i) => {
    const ht = i === tranches.length - 1 ? reste : arrondi2((montantHt * t.pct) / total);
    reste = arrondi2(reste - ht);
    return {
      libelle: t.libelle,
      type: t.type_facture,
      pct: arrondi2((t.pct / total) * 100),
      montantHt: ht,
      montantTtc: arrondi2(ht * (1 + tvaPct / 100)),
      date: dateEcheance(t.moment, aujourdhui, debut, fin),
    };
  });
}
