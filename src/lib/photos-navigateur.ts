"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { datePriseDeVue } from "@/lib/exif";
import { cheminsPhoto, COTE_MINIATURE, COTE_PHOTO, dimensionsCibles, dossierChantier, QUALITE_JPEG } from "@/lib/photos";

// Photos prises sur le téléphone : compression dans le navigateur, puis file
// d'attente dans le téléphone (IndexedDB) tant que l'envoi n'a pas réussi.
// Une photo n'est retirée de la file qu'une fois enregistrée en base : sans
// réseau, elle attend et part toute seule au retour de la connexion (D-048).

export type CiblePhoto = {
  /** Dossier du bucket : chantiers/<id> ou operations/<id>. */
  dossier: string;
  objetType: "chantier" | "tache" | "operation" | "depense" | "point_visite";
  objetId: string;
  libelle: string;
  /** Pour les raccourcis Note et Problème (cibles de chantier seulement). */
  chantierRef?: string;
  /** « plan » pour le plan du chantier (réserves pointées dessus) ; « photo » par défaut. */
  typeMedia?: "photo" | "plan";
};

export type EnvoiPhoto = CiblePhoto & {
  id: string;
  photo: Blob;
  miniature: Blob;
  prisLe: string;
  erreur?: string;
  /** Envois mis en file avant la version 14 : pas de dossier, seulement le chantier. */
  chantierId?: string;
};

// -----------------------------------------------------------------------------
// Compression
// -----------------------------------------------------------------------------

async function chargerImage(fichier: Blob): Promise<{ source: CanvasImageSource; largeur: number; hauteur: number; liberer: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const b = await createImageBitmap(fichier, { imageOrientation: "from-image" });
      return { source: b, largeur: b.width, hauteur: b.height, liberer: () => b.close() };
    } catch {
      // Format non pris en charge par createImageBitmap : on passe par <img>.
    }
  }
  const url = URL.createObjectURL(fichier);
  const img = new Image();
  img.src = url;
  await img.decode();
  return { source: img, largeur: img.naturalWidth, hauteur: img.naturalHeight, liberer: () => URL.revokeObjectURL(url) };
}

function versJpeg(source: CanvasImageSource, largeur: number, hauteur: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = largeur;
  canvas.height = hauteur;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Dessin impossible sur cet appareil."));
  ctx.drawImage(source, 0, 0, largeur, hauteur);
  return new Promise((ok, ko) =>
    canvas.toBlob((b) => (b ? ok(b) : ko(new Error("Compression impossible."))), "image/jpeg", QUALITE_JPEG),
  );
}

/** Photo réduite à 1600 px de côté et miniature de 400 px, en JPEG. */
export async function compresserPhoto(fichier: Blob): Promise<{ photo: Blob; miniature: Blob }> {
  const image = await chargerImage(fichier);
  try {
    const grande = dimensionsCibles(image.largeur, image.hauteur, COTE_PHOTO);
    const petite = dimensionsCibles(image.largeur, image.hauteur, COTE_MINIATURE);
    const [photo, miniature] = await Promise.all([
      versJpeg(image.source, grande.largeur, grande.hauteur),
      versJpeg(image.source, petite.largeur, petite.hauteur),
    ]);
    return { photo, miniature };
  } finally {
    image.liberer();
  }
}

/** Date de prise de vue (EXIF) si le fichier la porte, sinon maintenant. */
export async function datePhoto(fichier: Blob): Promise<string> {
  try {
    return datePriseDeVue(await fichier.slice(0, 256 * 1024).arrayBuffer()) ?? new Date().toISOString();
  } catch {
    return new Date().toISOString();
  }
}

// -----------------------------------------------------------------------------
// File d'attente (IndexedDB)
// -----------------------------------------------------------------------------

const BASE = "operations-chantiers-photos";
const MAGASIN = "envois";

function ouvrir(): Promise<IDBDatabase> {
  return new Promise((ok, ko) => {
    const req = indexedDB.open(BASE, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(MAGASIN, { keyPath: "id" });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => ko(req.error);
  });
}

async function transaction<T>(mode: IDBTransactionMode, action: (m: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const base = await ouvrir();
  try {
    return await new Promise<T>((ok, ko) => {
      const req = action(base.transaction(MAGASIN, mode).objectStore(MAGASIN));
      req.onsuccess = () => ok(req.result);
      req.onerror = () => ko(req.error);
    });
  } finally {
    base.close();
  }
}

export const fileAttente = {
  ajouter: (e: EnvoiPhoto) => transaction("readwrite", (m) => m.put(e)),
  lister: () => transaction<EnvoiPhoto[]>("readonly", (m) => m.getAll() as IDBRequest<EnvoiPhoto[]>),
  retirer: (id: string) => transaction("readwrite", (m) => m.delete(id)),
};

// -----------------------------------------------------------------------------
// Envoi
// -----------------------------------------------------------------------------

export type ResultatEnvoi = { etat: "envoyee" } | { etat: "hors-ligne" } | { etat: "refusee"; message: string };

type ErreurStockage = { message: string; statusCode?: string; status?: number } | null;

function dejaPresent(e: ErreurStockage): boolean {
  return !!e && (e.statusCode === "409" || e.status === 409 || /already exists/i.test(e.message));
}

function horsLigne(e: { message: string } | null): boolean {
  return (typeof navigator !== "undefined" && !navigator.onLine) || (!!e && /fetch|network|load failed/i.test(e.message));
}

/**
 * Envoie une photo de la file. Rejouable sans doublon : les fichiers déjà
 * présents et la ligne déjà créée (même identifiant) comptent comme réussis.
 */
export async function envoyerPhoto(supabase: SupabaseClient<Database>, e: EnvoiPhoto): Promise<ResultatEnvoi> {
  const chemins = cheminsPhoto(e.dossier ?? dossierChantier(e.chantierId ?? ""), e.id);
  for (const [chemin, contenu] of [
    [chemins.photo, e.photo],
    [chemins.miniature, e.miniature],
  ] as const) {
    const { error } = await supabase.storage.from("photos").upload(chemin, contenu, { contentType: "image/jpeg" });
    if (error && !dejaPresent(error as ErreurStockage)) {
      return horsLigne(error) ? { etat: "hors-ligne" } : { etat: "refusee", message: "Envoi du fichier refusé." };
    }
  }
  const { error } = await supabase.from("medias").insert({
    id: e.id,
    bucket_path: chemins.photo,
    miniature_path: chemins.miniature,
    objet_type: e.objetType,
    objet_id: e.objetId,
    pris_le: e.prisLe,
    type: e.typeMedia ?? "photo",
  });
  if (error && error.code !== "23505") {
    return horsLigne(error) ? { etat: "hors-ligne" } : { etat: "refusee", message: "Enregistrement de la photo refusé." };
  }
  return { etat: "envoyee" };
}
