"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { modifierPhoto } from "@/app/actions/chantiers";
import { CLASSE_CHAMP, Champ } from "@/components/commun/champs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ETIQUETTES, type Etiquette } from "@/lib/photos";
import { cn } from "@/lib/utils";

/** Après l'envoi : étiquette Avant / Pendant / Après, pièce et légende (facultatif). */
export function DetailsPhoto({
  photo,
  onFermer,
}: {
  photo: { id: string; libelle: string; etiquette?: string | null; zone?: string | null; legende?: string | null } | null;
  onFermer: () => void;
}) {
  return (
    <Sheet open={!!photo} onOpenChange={(o) => !o && onFermer()}>
      <SheetContent side="bottom" className="rounded-t-2xl pb-[calc(1rem+env(safe-area-inset-bottom))] lg:mx-auto lg:max-w-lg">
        {photo && <FormulaireDetails key={photo.id} photo={photo} onFermer={onFermer} />}
      </SheetContent>
    </Sheet>
  );
}

function FormulaireDetails({
  photo,
  onFermer,
}: {
  photo: { id: string; libelle: string; etiquette?: string | null; zone?: string | null; legende?: string | null };
  onFermer: () => void;
}) {
  const [etiquette, setEtiquette] = useState<Etiquette | null>((photo.etiquette as Etiquette) ?? null);
  const [zone, setZone] = useState(photo.zone ?? "");
  const [legende, setLegende] = useState(photo.legende ?? "");
  const [enCours, demarrer] = useTransition();

  return (
    <>
      <SheetHeader>
        <SheetTitle>Détails de la photo</SheetTitle>
        <SheetDescription>{photo.libelle}</SheetDescription>
      </SheetHeader>
      <form
        className="grid gap-4 px-4"
        onSubmit={(e) => {
          e.preventDefault();
          demarrer(async () => {
            const r = await modifierPhoto(photo.id, { etiquette, zone: zone || null, legende: legende || null });
            if (r.ok) {
              toast.success(r.message);
              onFermer();
            } else toast.error(r.message);
          });
        }}
      >
        <fieldset className="grid gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Moment</legend>
          <div className="grid grid-cols-3 gap-2">
            {ETIQUETTES.map((e) => (
              <button
                key={e}
                type="button"
                aria-pressed={etiquette === e}
                onClick={() => setEtiquette(etiquette === e ? null : e)}
                className={cn(
                  "min-h-11 rounded-lg border text-sm font-medium",
                  etiquette === e ? "border-primary bg-primary text-primary-foreground" : "bg-card",
                )}
              >
                {e}
              </button>
            ))}
          </div>
        </fieldset>
        <Champ libelle="Pièce ou zone" htmlFor="photo-zone">
          <Input id="photo-zone" className={CLASSE_CHAMP} value={zone} maxLength={80} onChange={(e) => setZone(e.target.value)} placeholder="Salle de bain, cuisine…" />
        </Champ>
        <Champ libelle="Légende" htmlFor="photo-legende">
          <Input id="photo-legende" className={CLASSE_CHAMP} value={legende} maxLength={300} onChange={(e) => setLegende(e.target.value)} />
        </Champ>
        <Button type="submit" className="h-11" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </form>
    </>
  );
}
