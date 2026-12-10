// Partenaires (phase 7c) : conformité des sous-traitants et engagements des investisseurs.
// Fonctions pures, testées dans tests/unit/partenaires.test.ts.

export type TonConformite = "bon" | "alerte" | "danger";

const JOUR_MS = 86_400_000;
const jourUtc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const dateFr = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

// -----------------------------------------------------------------------------
// Conformité des sous-traitants : Kbis, RC Pro, décennale, URSSAF
// -----------------------------------------------------------------------------

export const DOCUMENTS_CONFORMITE = [
  { code: "kbis", nom: "Kbis", feminin: false, colonne: "kbis_expire_le" },
  { code: "rc_pro", nom: "RC Pro", feminin: true, colonne: "rc_pro_expire_le" },
  { code: "decennale", nom: "Décennale", feminin: true, colonne: "assurance_expire_le" },
  { code: "urssaf", nom: "URSSAF", feminin: true, colonne: "urssaf_expire_le" },
] as const;

export type CodeDocument = (typeof DOCUMENTS_CONFORMITE)[number]["code"];

export type EtatDocument = { code: CodeDocument; nom: string; expire: string | null; ton: TonConformite; texte: string };

/** Vert si valable, orange s'il expire dans `jours` jours ou moins, rouge s'il est expiré ou manquant. */
export function etatDocument(
  expire: string | null,
  aujourdhui: string,
  jours: number,
  { recu = true, feminin = false }: { recu?: boolean; feminin?: boolean } = {},
): { ton: TonConformite; texte: string } {
  const e = feminin ? "e" : "";
  if (!recu || !expire) return { ton: "danger", texte: `Non reçu${e}` };
  const restant = Math.round((jourUtc(expire) - jourUtc(aujourdhui)) / JOUR_MS);
  if (restant < 0) return { ton: "danger", texte: `Expiré${e} le ${dateFr(expire)}` };
  if (restant <= jours) return { ton: "alerte", texte: `Expire le ${dateFr(expire)}` };
  return { ton: "bon", texte: `Valable jusqu'au ${dateFr(expire)}` };
}

export type DossierSousTraitant = {
  kbis_recu: boolean;
  kbis_expire_le: string | null;
  rc_pro_expire_le: string | null;
  assurance_decennale: boolean;
  assurance_expire_le: string | null;
  urssaf_expire_le: string | null;
};

const RANG: Record<TonConformite, number> = { bon: 0, alerte: 1, danger: 2 };

/** Les 4 documents d'un sous-traitant, et l'état global (le pire des quatre). */
export function conformite(st: DossierSousTraitant, aujourdhui: string, jours: number) {
  const documents: EtatDocument[] = DOCUMENTS_CONFORMITE.map((d) => {
    const expire = st[d.colonne];
    const recu = d.code === "kbis" ? st.kbis_recu : d.code === "decennale" ? st.assurance_decennale : true;
    return { code: d.code, nom: d.nom, expire, ...etatDocument(expire, aujourdhui, jours, { recu, feminin: d.feminin }) };
  });
  const ton = documents.reduce<TonConformite>((pire, d) => (RANG[d.ton] > RANG[pire] ? d.ton : pire), "bon");
  const aJour = documents.filter((d) => d.ton === "bon").length;
  return { documents, ton, aJour, resume: aJour === documents.length ? "Dossier complet" : `${aJour}/${documents.length} à jour` };
}

// -----------------------------------------------------------------------------
// Engagements des investisseurs
// -----------------------------------------------------------------------------

export const NIVEAUX_ENGAGEMENT = ["Intention", "Accord verbal", "Contrat signé"] as const;
export type NiveauEngagement = (typeof NIVEAUX_ENGAGEMENT)[number];

export function estNiveauEngagement(v: string): v is NiveauEngagement {
  return (NIVEAUX_ENGAGEMENT as readonly string[]).includes(v);
}

export type Engagement = { contact_id: string; montant: number; niveau: string };

/** Total signé face au total évoqué (tous niveaux confondus). */
export function totauxEngagements(engagements: Engagement[]) {
  const parNiveau: Record<NiveauEngagement, { montant: number; nombre: number }> = {
    Intention: { montant: 0, nombre: 0 },
    "Accord verbal": { montant: 0, nombre: 0 },
    "Contrat signé": { montant: 0, nombre: 0 },
  };
  for (const e of engagements) {
    if (!estNiveauEngagement(e.niveau)) continue;
    parNiveau[e.niveau].montant += Number(e.montant);
    parNiveau[e.niveau].nombre += 1;
  }
  const evoque = NIVEAUX_ENGAGEMENT.reduce((s, n) => s + parNiveau[n].montant, 0);
  const signe = parNiveau["Contrat signé"].montant;
  return { parNiveau, evoque, signe, partSignee: evoque > 0 ? Math.round((signe / evoque) * 1000) / 10 : 0 };
}

/** Un résumé par investisseur, du plus gros montant signé au plus petit. */
export function parInvestisseur<T extends Engagement>(engagements: T[]) {
  const groupes = new Map<string, { contact_id: string; signe: number; evoque: number; engagements: T[] }>();
  for (const e of engagements) {
    const g = groupes.get(e.contact_id) ?? { contact_id: e.contact_id, signe: 0, evoque: 0, engagements: [] };
    g.evoque += Number(e.montant);
    if (e.niveau === "Contrat signé") g.signe += Number(e.montant);
    g.engagements.push(e);
    groupes.set(e.contact_id, g);
  }
  return [...groupes.values()].sort((a, b) => b.signe - a.signe || b.evoque - a.evoque);
}
