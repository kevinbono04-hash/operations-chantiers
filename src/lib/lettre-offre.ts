// Données de la lettre d'offre d'achat : préparées par le serveur (droits, modèles, opération),
// mises en page en PDF par le navigateur (src/lib/pdf/lettre-offre.tsx, D-044).

export type DonneesLettre = {
  entete: string;
  destinataire: string[];
  lieuDate: string;
  objet: string;
  corps: string;
  reference: string;
};

export type ContactLettre = { type: string | null; societe: string | null; nom: string | null; prenom: string | null };

/** Remplace les variables {nom} d'un modèle ; une variable inconnue reste telle quelle. */
export function remplir(modele: string, variables: Record<string, string>): string {
  return modele.replace(/\{(\w+)\}/g, (tout, cle: string) => variables[cle] ?? tout);
}

function nomComplet(c: ContactLettre): string {
  return [c.prenom, c.nom].filter(Boolean).join(" ");
}

/** Bloc destinataire : une agence transmet au vendeur ; sinon le contact source, ou « le vendeur ». */
export function destinataireLettre(c: ContactLettre | null): string[] {
  if (!c) return ["À l'attention du vendeur"];
  if (c.type === "agence") return [c.societe ?? c.nom ?? "", `À l'attention de ${nomComplet(c)}`, "pour transmission au vendeur"];
  return [nomComplet(c), ...(c.societe ? [c.societe] : [])];
}

/** Nom du vendeur dans le texte : la personne du contact source (vide sinon). */
export function vendeurLettre(c: ContactLettre | null): string {
  return c ? nomComplet(c) : "";
}
