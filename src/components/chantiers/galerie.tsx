"use client";

import { Camera, Columns2, Images, PenLine, Undo2 } from "lucide-react";
import { useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { modifierPhoto } from "@/app/actions/chantiers";
import { SelectNatif } from "@/components/commun/champs";
import { Pastille } from "@/components/commun/pastille";
import { DetailsPhoto } from "@/components/photos/details-photo";
import { usePhotos } from "@/components/photos/fournisseur-photos";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { dateHeure } from "@/lib/format";
import { ETIQUETTES, filtrerGalerie, pairesAvantApres } from "@/lib/photos";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export type PhotoChantier = {
  id: string;
  lot_id: string | null;
  zone: string | null;
  etiquette: string | null;
  legende: string | null;
  pris_le: string;
  auteur: string | null;
  modifiable: boolean;
  miniature: string;
  originale: string;
  annotee: string | null;
};

const jourParis = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });

export function Galerie({
  chantierId,
  chantierRef,
  photos,
  lots,
  terrain,
}: {
  chantierId: string;
  chantierRef: string;
  photos: PhotoChantier[];
  lots: { id: string; nom: string }[];
  terrain: boolean;
}) {
  const { prendrePhoto, choisirPhotos, cibles } = usePhotos();
  const [filtres, setFiltres] = useState<{ lot: string; zone: string; etiquette: string; jour: string }>({ lot: "", zone: "", etiquette: "", jour: "" });
  const [ouverte, setOuverte] = useState<PhotoChantier | null>(null);
  const [details, setDetails] = useState<PhotoChantier | null>(null);
  const [comparer, setComparer] = useState(false);

  const visibles = useMemo(() => filtrerGalerie(photos, filtres), [photos, filtres]);
  const paires = useMemo(() => pairesAvantApres(photos), [photos]);
  const zones = [...new Set(photos.map((p) => p.zone).filter((z): z is string => !!z))].sort();
  const jours = [...new Set(photos.map((p) => jourParis.format(new Date(p.pris_le))))].sort().reverse();
  const nomLot = new Map(lots.map((l) => [l.id, l.nom]));
  const cible = cibles.find((c) => c.objetId === chantierId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        {terrain && cible && (
          <>
            <Button className="h-11 gap-2" onClick={() => prendrePhoto(cible)}>
              <Camera className="size-4" aria-hidden="true" /> Ajouter une photo
            </Button>
            <Button variant="outline" className="h-11 gap-2" onClick={() => choisirPhotos(cible)}>
              <Images className="size-4" aria-hidden="true" /> Photothèque
            </Button>
          </>
        )}
        {paires.length > 0 && (
          <Button variant="outline" className="h-11 gap-2" aria-pressed={comparer} onClick={() => setComparer((c) => !c)}>
            <Columns2 className="size-4" aria-hidden="true" /> Avant / après
          </Button>
        )}
      </div>

      {comparer && (
        <section aria-label="Comparateur avant / après" className="grid gap-4 md:grid-cols-2">
          {paires.map((p) => (
            <Comparateur key={p.cle} titre={p.cle.startsWith("lot:") ? (nomLot.get(p.cle.slice(4)) ?? "Lot") : p.cle} avant={p.avant} apres={p.apres} />
          ))}
        </section>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Filtres des photos">
        <SelectNatif aria-label="Lot" value={filtres.lot} onChange={(e) => setFiltres({ ...filtres, lot: e.target.value })}>
          <option value="">Tous les lots</option>
          {lots.map((l) => (
            <option key={l.id} value={l.id}>
              {l.nom}
            </option>
          ))}
        </SelectNatif>
        <SelectNatif aria-label="Pièce ou zone" value={filtres.zone} onChange={(e) => setFiltres({ ...filtres, zone: e.target.value })}>
          <option value="">Toutes les zones</option>
          {zones.map((z) => (
            <option key={z}>{z}</option>
          ))}
        </SelectNatif>
        <SelectNatif aria-label="Moment" value={filtres.etiquette} onChange={(e) => setFiltres({ ...filtres, etiquette: e.target.value })}>
          <option value="">Avant, pendant, après</option>
          {ETIQUETTES.map((e) => (
            <option key={e}>{e}</option>
          ))}
        </SelectNatif>
        <SelectNatif aria-label="Jour" value={filtres.jour} onChange={(e) => setFiltres({ ...filtres, jour: e.target.value })}>
          <option value="">Tous les jours</option>
          {jours.map((j) => (
            <option key={j} value={j}>
              {j.split("-").reverse().join("/")}
            </option>
          ))}
        </SelectNatif>
      </div>

      {visibles.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Aucune photo pour ces filtres.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" aria-label={`Photos de ${chantierRef}`}>
          {visibles.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => setOuverte(p)} className="group relative block aspect-[4/3] w-full overflow-hidden rounded-lg bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element -- lien temporaire vers un bucket privé */}
                <img src={p.miniature} alt={p.legende ?? "Photo du chantier"} loading="lazy" className="size-full object-cover transition-transform group-hover:scale-[1.03]" />
                <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/70 to-transparent px-2 pt-5 pb-1 text-[11px] text-white">
                  <span className="truncate">{p.zone ?? (p.lot_id ? nomLot.get(p.lot_id) : "")}</span>
                  {p.etiquette && <span className="rounded bg-white/25 px-1">{p.etiquette}</span>}
                </span>
                {p.annotee && <PenLine className="absolute top-1.5 right-1.5 size-4 text-white drop-shadow" aria-label="Annotée" />}
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!ouverte} onOpenChange={(o) => !o && setOuverte(null)}>
        <DialogContent className="max-h-[95dvh] overflow-y-auto sm:max-w-3xl">
          {ouverte && (
            <Visionneuse
              key={ouverte.id}
              photo={ouverte}
              chantierId={chantierId}
              lot={ouverte.lot_id ? (nomLot.get(ouverte.lot_id) ?? null) : null}
              onDetails={() => {
                setDetails(ouverte);
                setOuverte(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      <DetailsPhoto
        photo={details && { id: details.id, libelle: chantierRef, etiquette: details.etiquette, zone: details.zone, legende: details.legende }}
        onFermer={() => setDetails(null)}
      />
    </div>
  );
}

function Comparateur({ titre, avant, apres }: { titre: string; avant: PhotoChantier; apres: PhotoChantier }) {
  const [position, setPosition] = useState(50);
  return (
    <figure className="space-y-2">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-muted select-none">
        {/* eslint-disable-next-line @next/next/no-img-element -- lien temporaire vers un bucket privé */}
        <img src={apres.annotee ?? apres.originale} alt={`Après : ${titre}`} className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- lien temporaire vers un bucket privé */}
          <img src={avant.annotee ?? avant.originale} alt={`Avant : ${titre}`} className="absolute inset-0 size-full object-cover" />
        </div>
        <div className="absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${position}%` }} aria-hidden="true" />
        <span className="absolute top-2 left-2 rounded bg-black/55 px-1.5 text-xs text-white">Avant</span>
        <span className="absolute top-2 right-2 rounded bg-black/55 px-1.5 text-xs text-white">Après</span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={position}
        onChange={(e) => setPosition(Number(e.target.value))}
        aria-label={`Comparer avant et après : ${titre}`}
        className="h-11 w-full accent-primary"
      />
      <figcaption className="text-sm font-medium">{titre}</figcaption>
    </figure>
  );
}

function Visionneuse({ photo, chantierId, lot, onDetails }: { photo: PhotoChantier; chantierId: string; lot: string | null; onDetails: () => void }) {
  const [voirOriginale, setVoirOriginale] = useState(false);
  const [annoter, setAnnoter] = useState(false);
  const url = photo.annotee && !voirOriginale ? photo.annotee : photo.originale;
  return (
    <>
      <DialogHeader>
        <DialogTitle>{photo.legende ?? "Photo du chantier"}</DialogTitle>
        <DialogDescription>
          {dateHeure(photo.pris_le)} · {photo.auteur ?? "—"}
          {lot && ` · ${lot}`}
          {photo.zone && ` · ${photo.zone}`}
        </DialogDescription>
      </DialogHeader>
      {annoter ? (
        <Annotation photo={photo} chantierId={chantierId} onFin={() => setAnnoter(false)} />
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- lien temporaire vers un bucket privé */}
          <img src={url} alt={photo.legende ?? "Photo du chantier"} className="max-h-[65dvh] w-full rounded-lg object-contain" />
          <div className="flex flex-wrap items-center gap-2">
            {photo.etiquette && <Pastille ton="info">{photo.etiquette}</Pastille>}
            {photo.annotee && (
              <Button variant="outline" className="h-11 lg:h-9" onClick={() => setVoirOriginale((v) => !v)}>
                {voirOriginale ? "Voir l'annotation" : "Voir l'originale"}
              </Button>
            )}
            {photo.modifiable && (
              <>
                <Button variant="outline" className="h-11 gap-1.5 lg:h-9" onClick={() => setAnnoter(true)}>
                  <PenLine className="size-4" aria-hidden="true" /> Annoter
                </Button>
                <Button variant="outline" className="h-11 lg:h-9" onClick={onDetails}>
                  Étiquette et légende
                </Button>
              </>
            )}
            <a href={photo.originale} target="_blank" rel="noreferrer" className="ml-auto text-sm text-primary hover:underline">
              Ouvrir en grand
            </a>
          </div>
        </>
      )}
    </>
  );
}

/** Annotation simple : on trace au doigt en rouge ; l'originale reste intacte. */
function Annotation({ photo, chantierId, onFin }: { photo: PhotoChantier; chantierId: string; onFin: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement | null>(null);
  const traits = useRef<{ x: number; y: number }[][]>([]);
  const enTrait = useRef(false);
  const [pret, setPret] = useState(false);
  const [nbTraits, setNbTraits] = useState(0);
  const [enCours, demarrer] = useTransition();

  function dessiner() {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx || !image.current) return;
    ctx.drawImage(image.current, 0, 0, c.width, c.height);
    ctx.strokeStyle = "#e11d48";
    ctx.lineWidth = Math.max(4, c.width / 200);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const t of traits.current) {
      ctx.beginPath();
      t.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    }
  }

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height };
  }

  function enregistrer() {
    demarrer(async () => {
      const c = canvas.current;
      if (!c) return;
      const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.85));
      if (!blob) return void toast.error("Annotation impossible sur cet appareil.");
      const chemin = `chantiers/${chantierId}/${photo.id}-annotee-${Date.now()}.jpg`;
      const { error } = await createClient().storage.from("photos").upload(chemin, blob, { contentType: "image/jpeg" });
      if (error) return void toast.error("Envoi de l'annotation refusé.");
      const r = await modifierPhoto(photo.id, { annotation_path: chemin });
      if (r.ok) {
        toast.success("Annotation enregistrée.");
        onFin();
      } else toast.error(r.message);
    });
  }

  return (
    <div className="space-y-2">
      {/* eslint-disable-next-line @next/next/no-img-element -- source du dessin, masquée */}
      <img
        src={photo.originale}
        crossOrigin="anonymous"
        alt=""
        className="hidden"
        onLoad={(e) => {
          image.current = e.currentTarget;
          if (canvas.current) {
            canvas.current.width = e.currentTarget.naturalWidth;
            canvas.current.height = e.currentTarget.naturalHeight;
          }
          dessiner();
          setPret(true);
        }}
      />
      <canvas
        ref={canvas}
        aria-label="Zone d'annotation : tracez au doigt ou à la souris"
        className={cn("w-full touch-none rounded-lg bg-muted", !pret && "aspect-[4/3]")}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          enTrait.current = true;
          traits.current.push([point(e)]);
        }}
        onPointerMove={(e) => {
          if (!enTrait.current) return;
          traits.current.at(-1)?.push(point(e));
          dessiner();
        }}
        onPointerUp={() => {
          enTrait.current = false;
          setNbTraits(traits.current.length);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          className="h-11 gap-1.5 lg:h-9"
          disabled={!nbTraits || enCours}
          onClick={() => {
            traits.current.pop();
            setNbTraits(traits.current.length);
            dessiner();
          }}
        >
          <Undo2 className="size-4" aria-hidden="true" /> Annuler le trait
        </Button>
        <Button variant="ghost" className="h-11 lg:h-9" onClick={onFin} disabled={enCours}>
          Fermer
        </Button>
        <Button className="ml-auto h-11 lg:h-9" disabled={!nbTraits || enCours} onClick={enregistrer}>
          {enCours ? "Enregistrement…" : "Enregistrer l'annotation"}
        </Button>
      </div>
    </div>
  );
}
