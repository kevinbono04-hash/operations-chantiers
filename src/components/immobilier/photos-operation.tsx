"use client";

import { ChevronLeft, ChevronRight, ImagePlus, Star, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { choisirCouverture, retirerPhotoOperation } from "@/app/actions/operations";
import { usePhotos } from "@/components/photos/fournisseur-photos";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { dossierOperation } from "@/lib/photos";
import type { CiblePhoto } from "@/lib/photos-navigateur";
import { cn } from "@/lib/utils";

export type PhotoOperation = { id: string; miniature: string; grande: string; couverture: boolean; legende: string | null };

/**
 * Bandeau de photos en tête de fiche (annonce, visite) : visible sans clic,
 * pour reconnaître le bien d'un coup d'œil. Ajout depuis la photothèque du
 * téléphone, ou par glisser-déposer sur ordinateur.
 */
export function PhotosOperation({
  operationId,
  reference,
  photos,
  modifiable,
}: {
  operationId: string;
  reference: string;
  photos: PhotoOperation[];
  modifiable: boolean;
}) {
  const { choisirPhotos, ajouterFichiers } = usePhotos();
  const [ouverte, setOuverte] = useState<number | null>(null);
  const [survol, setSurvol] = useState(false);
  if (!modifiable && photos.length === 0) return null;

  const cible: CiblePhoto = { dossier: dossierOperation(operationId), objetType: "operation", objetId: operationId, libelle: reference };
  const tuile = "h-28 w-40 shrink-0 overflow-hidden rounded-lg lg:h-32 lg:w-48";

  return (
    <section
      aria-label={`Photos de ${reference}`}
      className={cn("-mx-4 min-w-0 lg:mx-0", survol && "rounded-lg bg-primary/5 outline-2 outline-primary outline-dashed")}
      onDragOver={(e) => {
        if (!modifiable || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setSurvol(true);
      }}
      onDragLeave={() => setSurvol(false)}
      onDrop={(e) => {
        if (!modifiable) return;
        e.preventDefault();
        setSurvol(false);
        void ajouterFichiers(Array.from(e.dataTransfer.files), cible);
      }}
    >
      <ul className="flex snap-x gap-2 overflow-x-auto px-4 pb-1 lg:px-0">
        {photos.map((p, i) => (
          <li key={p.id} className="snap-start">
            <button
              type="button"
              onClick={() => setOuverte(i)}
              className={cn(tuile, "relative block border bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire du bucket privé */}
              <img src={p.miniature} alt={p.legende ?? `Photo ${i + 1} de ${reference}`} loading={i < 4 ? "eager" : "lazy"} className="size-full object-cover" />
              {p.couverture && (
                <span className="absolute top-1.5 left-1.5 flex items-center gap-1 rounded bg-background/90 px-1.5 py-0.5 text-[11px] font-medium">
                  <Star className="size-3 fill-current text-amber-500" aria-hidden="true" /> Couverture
                </span>
              )}
            </button>
          </li>
        ))}
        {modifiable && (
          <li className="snap-start">
            <button
              type="button"
              onClick={() => choisirPhotos(cible)}
              className={cn(
                tuile,
                "flex flex-col items-center justify-center gap-1 border-2 border-dashed px-3 text-center text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
              )}
            >
              <ImagePlus className="size-6" aria-hidden="true" />
              Ajouter des photos
              <span className="text-xs font-normal">{photos.length ? "annonce, visite…" : "de l'annonce ou de la visite"}</span>
              <span className="hidden text-xs font-normal lg:block">ou glissez-les ici</span>
            </button>
          </li>
        )}
      </ul>
      <Visionneuse photos={photos} reference={reference} index={ouverte} onIndex={setOuverte} modifiable={modifiable} />
    </section>
  );
}

function Visionneuse({
  photos,
  reference,
  index,
  onIndex,
  modifiable,
}: {
  photos: PhotoOperation[];
  reference: string;
  index: number | null;
  onIndex: (i: number | null) => void;
  modifiable: boolean;
}) {
  const [enCours, demarrer] = useTransition();
  const [confirmer, setConfirmer] = useState(false);
  const photo = index === null ? undefined : photos[index];
  const aller = (i: number) => {
    setConfirmer(false);
    onIndex((i + photos.length) % photos.length);
  };

  function executer(action: (id: string) => Promise<{ ok: boolean; message: string }>, fermer: boolean) {
    if (!photo) return;
    demarrer(async () => {
      const r = await action(photo.id);
      if (!r.ok) return void toast.error(r.message);
      toast.success(r.message);
      setConfirmer(false);
      if (fermer) onIndex(null);
    });
  }

  return (
    <Dialog
      open={!!photo}
      onOpenChange={(o) => {
        if (!o) {
          setConfirmer(false);
          onIndex(null);
        }
      }}
    >
      <DialogContent className="max-h-[95dvh] gap-3 overflow-y-auto p-3 sm:max-w-3xl sm:p-4">
        <DialogHeader>
          <DialogTitle>
            {reference} · photo {(index ?? 0) + 1} sur {photos.length}
          </DialogTitle>
          <DialogDescription className={photo?.legende ? undefined : "sr-only"}>{photo?.legende ?? "Photo de l'opération"}</DialogDescription>
        </DialogHeader>
        {photo && (
          <div className="relative min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire du bucket privé */}
            <img src={photo.grande} alt={photo.legende ?? `Photo ${(index ?? 0) + 1} de ${reference}`} className="max-h-[65dvh] w-full rounded-md bg-muted object-contain" />
            {photos.length > 1 && (
              <>
                <Button variant="secondary" size="icon" className="absolute top-1/2 left-2 size-11 -translate-y-1/2 rounded-full" aria-label="Photo précédente" onClick={() => aller(index! - 1)}>
                  <ChevronLeft className="size-5" aria-hidden="true" />
                </Button>
                <Button variant="secondary" size="icon" className="absolute top-1/2 right-2 size-11 -translate-y-1/2 rounded-full" aria-label="Photo suivante" onClick={() => aller(index! + 1)}>
                  <ChevronRight className="size-5" aria-hidden="true" />
                </Button>
              </>
            )}
          </div>
        )}
        {modifiable && photo && (
          <div className="flex flex-wrap justify-end gap-2">
            {!photo.couverture && (
              <Button variant="outline" className="h-11 gap-2 lg:h-10" disabled={enCours} onClick={() => executer(choisirCouverture, false)}>
                <Star className="size-4" aria-hidden="true" /> Mettre en couverture
              </Button>
            )}
            {confirmer ? (
              <Button variant="destructive" className="h-11 gap-2 lg:h-10" disabled={enCours} onClick={() => executer(retirerPhotoOperation, true)}>
                <Trash2 className="size-4" aria-hidden="true" /> Confirmer le retrait
              </Button>
            ) : (
              <Button variant="ghost" className="h-11 gap-2 text-destructive lg:h-10" onClick={() => setConfirmer(true)}>
                <Trash2 className="size-4" aria-hidden="true" /> Retirer
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
