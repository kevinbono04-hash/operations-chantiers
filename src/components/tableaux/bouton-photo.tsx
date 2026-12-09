"use client";

import { Camera } from "lucide-react";
import { SelectNatif } from "@/components/commun/champs";
import { usePhotos } from "@/components/photos/fournisseur-photos";

/** Le bouton photo géant de l'exécution : un geste, l'appareil photo s'ouvre. */
export function BoutonPhotoGeant() {
  const { cibles, cible, choisirCible, prendrePhoto } = usePhotos();
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => prendrePhoto()}
        className="flex min-h-20 w-full items-center justify-center gap-3 rounded-2xl bg-primary px-6 text-lg font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-transform active:scale-[0.99]"
      >
        <Camera className="size-7" aria-hidden="true" />
        Prendre une photo
      </button>
      {cibles.length > 1 ? (
        <SelectNatif
          aria-label="Chantier de la photo"
          value={cible?.objetId ?? ""}
          onChange={(e) => {
            const c = cibles.find((x) => x.objetId === e.target.value);
            if (c) choisirCible(c);
          }}
        >
          {cibles.map((c) => (
            <option key={c.objetId} value={c.objetId}>
              {c.libelle}
            </option>
          ))}
        </SelectNatif>
      ) : (
        cible && <p className="text-center text-sm text-muted-foreground">{cible.libelle}</p>
      )}
    </div>
  );
}
