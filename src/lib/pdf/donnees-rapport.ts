/** Rapport hebdomadaire d'un chantier (fusion.md, phase 5) : ce qui est imprimé, rien d'autre. */
export type DonneesRapportChantier = {
  entete: string;
  ref: string;
  nom: string;
  adresse: string | null;
  statut: string | null;
  debut: string;
  fin: string;
  dateDebut: string | null;
  dateFinPrevue: string | null;
  responsable: string | null;
  avancementReel: number | null;
  avancementPrevu: number | null;
  joursRetard: number | null;
  lots: { nom: string; avancement: number | null }[];
  tachesTerminees: string[];
  tachesEnCours: { titre: string; statut: string; avancement: number | null }[];
  tachesAVenir: { titre: string; debut: string | null }[];
  problemesOuverts: { titre: string; gravite: string | null; zone: string | null }[];
  problemesResolus: string[];
  notes: { date: string; texte: string }[];
  /** Absent pour qui ne voit pas les coûts ; jamais de prix de vente ni de marge. */
  budget: { budget: number | null; depense: number | null; engage: number | null; reste: number | null } | null;
  photos: { url: string; legende: string | null; date: string | null }[];
};
