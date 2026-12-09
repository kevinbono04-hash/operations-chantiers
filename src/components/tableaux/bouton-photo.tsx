"use client";

import { Camera } from "lucide-react";
import { toast } from "sonner";

/** Le bouton photo géant de l'exécution (l'envoi des photos arrive en phase 3). */
export function BoutonPhotoGeant() {
  return (
    <button
      type="button"
      onClick={() => toast.info("Photo : disponible en phase 3 (chantiers), avec compression et envoi hors ligne.")}
      className="flex min-h-20 w-full items-center justify-center gap-3 rounded-2xl bg-primary px-6 text-lg font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-transform active:scale-[0.99]"
    >
      <Camera className="size-7" aria-hidden="true" />
      Prendre une photo
    </button>
  );
}
