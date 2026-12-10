/** Ce qu'il faut pour imprimer un devis (le calcul des totaux reste dans src/lib/calculs/devis.ts). */
export type DonneesDevisPdf = {
  entete: string;
  mentions: string;
  reference: string;
  type: "Devis" | "Avenant";
  version: number;
  date: string;
  objet: string | null;
  client: string[];
  chantier: string | null;
  conditions: string | null;
  tvaTaux: number;
  acomptePct: number | null;
  lignes: { lot: string | null; designation: string; quantite: number; unite: string; prixUnitaireHt: number }[];
};
