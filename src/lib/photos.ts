// Photos de chantier : calculs purs (testés), sans accès au navigateur.
// La compression elle-même est dans src/lib/photos-navigateur.ts.

/** Côté le plus long de la photo envoyée, et de sa miniature (fusion.md, partie D). */
export const COTE_PHOTO = 1600;
export const COTE_MINIATURE = 400;
export const QUALITE_JPEG = 0.8;

/** Réduit l'image pour que son plus grand côté tienne dans `max`, sans jamais l'agrandir. */
export function dimensionsCibles(largeur: number, hauteur: number, max: number): { largeur: number; hauteur: number } {
  if (largeur <= 0 || hauteur <= 0) return { largeur: 0, hauteur: 0 };
  const echelle = Math.min(1, max / Math.max(largeur, hauteur));
  return {
    largeur: Math.max(1, Math.round(largeur * echelle)),
    hauteur: Math.max(1, Math.round(hauteur * echelle)),
  };
}

/** Dossiers du bucket « photos » (verrouillés par la base, migrations 000013 et 000014). */
export const dossierChantier = (chantierId: string) => `chantiers/${chantierId}`;
export const dossierOperation = (operationId: string) => `operations/${operationId}`;

/** Chemin de rangement d'une photo et de sa miniature dans un dossier. */
export function cheminsPhoto(dossier: string, identifiant: string): { photo: string; miniature: string } {
  const base = `${dossier}/${identifiant}`;
  return { photo: `${base}.jpg`, miniature: `${base}-mini.jpg` };
}

export const ETIQUETTES = ["Avant", "Pendant", "Après"] as const;
export type Etiquette = (typeof ETIQUETTES)[number];

export type PhotoGalerie = {
  id: string;
  lot_id: string | null;
  zone: string | null;
  etiquette: string | null;
  pris_le: string;
};

export type FiltresGalerie = {
  lot?: string | null;
  zone?: string | null;
  etiquette?: string | null;
  jour?: string | null; // AAAA-MM-JJ (heure de Paris)
};

const jourParis = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function filtrerGalerie<T extends PhotoGalerie>(photos: T[], f: FiltresGalerie): T[] {
  return photos.filter(
    (p) =>
      (!f.lot || p.lot_id === f.lot) &&
      (!f.zone || p.zone === f.zone) &&
      (!f.etiquette || p.etiquette === f.etiquette) &&
      (!f.jour || jourParis.format(new Date(p.pris_le)) === f.jour),
  );
}

/**
 * Paires « avant / après » pour le comparateur : même zone (ou, à défaut, même
 * lot). On prend la plus ancienne photo « Avant » et la plus récente « Après ».
 */
export function pairesAvantApres<T extends PhotoGalerie>(photos: T[]): { cle: string; avant: T; apres: T }[] {
  const groupes = new Map<string, { avant?: T; apres?: T }>();
  for (const p of photos) {
    const cle = p.zone?.trim() || (p.lot_id ? `lot:${p.lot_id}` : "");
    if (!cle || (p.etiquette !== "Avant" && p.etiquette !== "Après")) continue;
    const g = groupes.get(cle) ?? {};
    if (p.etiquette === "Avant" && (!g.avant || p.pris_le < g.avant.pris_le)) g.avant = p;
    if (p.etiquette === "Après" && (!g.apres || p.pris_le > g.apres.pris_le)) g.apres = p;
    groupes.set(cle, g);
  }
  return [...groupes.entries()]
    .filter((e): e is [string, { avant: T; apres: T }] => !!e[1].avant && !!e[1].apres)
    .map(([cle, g]) => ({ cle, avant: g.avant, apres: g.apres }));
}
