// Calculs des dépenses, factures et encaissements (CLAUDE.md §4 et §5).
import { arrondi2 } from "@/lib/calculs/devis";

/** Montant de TVA pour un HT et un taux en %. */
export const montantTva = (ht: number, tauxPct: number) => arrondi2((ht * tauxPct) / 100);

/** HT et TVA à partir d'un TTC (ticket de caisse). */
export function depuisTtc(ttc: number, tauxPct: number): { ht: number; tva: number } {
  const ht = arrondi2(ttc / (1 + tauxPct / 100));
  return { ht, tva: arrondi2(ttc - ht) };
}

/** Même règle que la base (private.preparer_depense) : au-dessus du seuil, la direction valide. */
export const validationRequise = (montantHt: number, seuilHt: number | null) => montantHt > (seuilHt ?? 0);

export type StatutFacture = "Brouillon" | "Émise" | "Partiellement payée" | "Payée" | "Annulée";

/** Même règle que la base (private.suivre_encaissements). */
export function statutFacture(ttc: number, encaisse: number, actuel: StatutFacture): StatutFacture {
  if (actuel === "Annulée") return actuel;
  if (encaisse >= ttc && ttc > 0) return "Payée";
  if (encaisse > 0) return "Partiellement payée";
  if (actuel === "Payée" || actuel === "Partiellement payée") return "Émise";
  return actuel;
}

export const resteAEncaisser = (ttc: number, encaisse: number) => Math.max(0, arrondi2(ttc - encaisse));

/** Facture d'acompte tirée d'un devis : le pourcentage d'acompte appliqué au HT, puis la TVA du devis. */
export function factureAcompte(totalHt: number, tvaPct: number, acomptePct: number): { ht: number; ttc: number } {
  const ht = arrondi2((totalHt * acomptePct) / 100);
  return { ht, ttc: arrondi2(ht * (1 + tvaPct / 100)) };
}

/** Échéance dépassée et pas encore payée. */
export function factureEnRetard(echeance: string | null, statut: StatutFacture, aujourdhui: string): boolean {
  return !!echeance && echeance < aujourdhui && (statut === "Émise" || statut === "Partiellement payée");
}
