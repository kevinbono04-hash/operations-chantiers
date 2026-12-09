"use client";

import { useCiblePhoto } from "@/components/photos/fournisseur-photos";

/** Sur la fiche d'un chantier, « + » → « Photo » vise ce chantier. */
export function CiblePhotoPage({ chantierId }: { chantierId: string }) {
  useCiblePhoto(chantierId);
  return null;
}
