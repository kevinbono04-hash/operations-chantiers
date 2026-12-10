// Tableau de bord de la direction : les chiffres propres à chaque société, selon son activité
// (marchand de biens, rénovation, Club). Rien n'est additionné d'une société à l'autre.
import { consommationBudgetPct } from "@/lib/calculs/chantier";
import { euros, pourcent } from "@/lib/format";

export const STATUTS_ENGAGES = ["Compromis", "Acheté", "En travaux", "En vente"];

export type ChiffreSociete = { libelle: string; valeur: string; detail?: string; href?: string; ton?: "bon" | "alerte" | "danger" };

type Operation = { statut: string | null; benefice: number | null; capital_necessaire: number | null };
type Chantier = { statut: string | null; budget: number | null; depense_ht: number | null; engage_ht: number | null; jours_retard: number | null; reste_a_encaisser: number | null };
type Lead = { etape: string | null; devis_ht: number | null; marge_ponderee: number | null };

const somme = (valeurs: (number | null | undefined)[]) => valeurs.reduce<number>((s, v) => s + (v ?? 0), 0);

function chantiersEnCours(chantiers: Chantier[]): ChiffreSociete {
  const enCours = chantiers.filter((c) => c.statut === "En cours");
  const retard = enCours.filter((c) => (c.jours_retard ?? 0) > 0).length;
  const consomme = consommationBudgetPct(somme(enCours.map((c) => c.budget)), somme(enCours.map((c) => c.depense_ht)), somme(enCours.map((c) => c.engage_ht)));
  return {
    libelle: "Chantiers en cours",
    valeur: String(enCours.length),
    detail: [retard ? `${retard} en retard` : null, consomme !== null ? `${pourcent(consomme, 0)} du budget` : null].filter(Boolean).join(" · ") || undefined,
    href: "/chantiers",
    ton: retard > 0 || (consomme ?? 0) > 100 ? "alerte" : undefined,
  };
}

export function chiffresSociete(
  activite: string,
  { operations, chantiers, leads, remunerationsClub }: { operations: Operation[]; chantiers: Chantier[]; leads: Lead[]; remunerationsClub: number[] },
): ChiffreSociete[] {
  const marge = somme(operations.map((o) => o.benefice));
  if (activite === "Rénovation") {
    const envoyes = leads.filter((l) => l.etape === "Devis envoyé" || l.etape === "Négociation");
    const ouverts = leads.filter((l) => l.etape !== "Signé" && l.etape !== "Perdu");
    return [
      { libelle: "Devis en attente", valeur: euros(somme(envoyes.map((l) => l.devis_ht))), detail: `${envoyes.length} devis envoyé${envoyes.length > 1 ? "s" : ""}`, href: "/renovation" },
      { libelle: "Marge pondérée", valeur: euros(somme(ouverts.map((l) => l.marge_ponderee))), detail: "Selon la probabilité de signature" },
      chantiersEnCours(chantiers),
      { libelle: "Reste à encaisser", valeur: euros(somme(chantiers.map((c) => c.reste_a_encaisser))), detail: "Factures émises non payées", href: "/finances" },
    ];
  }
  if (activite === "Club") {
    return [
      { libelle: "Membres accompagnés", valeur: String(remunerationsClub.length), href: "/immobilier" },
      { libelle: "Rémunération prévue", valeur: euros(somme(remunerationsClub)), detail: "Honoraires ou part de marge", ton: "bon" },
      { libelle: "Marge des projets", valeur: euros(marge), detail: "Projets des membres, hors TVA" },
    ];
  }
  const engagees = operations.filter((o) => STATUTS_ENGAGES.includes(o.statut ?? ""));
  const chiffres: ChiffreSociete[] = [
    { libelle: "Opérations actives", valeur: String(operations.length), detail: `${engagees.length} engagée${engagees.length > 1 ? "s" : ""}`, href: "/immobilier" },
    { libelle: "Marge potentielle", valeur: euros(marge), detail: "Bénéfice prévu, hors TVA", ton: marge > 0 ? "bon" : marge < 0 ? "danger" : undefined },
    { libelle: "Capital engagé", valeur: euros(somme(engagees.map((o) => o.capital_necessaire))), detail: "Du compromis à la vente" },
  ];
  if (chantiers.some((c) => c.statut === "En cours")) chiffres.push(chantiersEnCours(chantiers));
  return chiffres;
}
