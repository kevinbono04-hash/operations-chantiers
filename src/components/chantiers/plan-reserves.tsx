"use client";

import { Map as IconePlan, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePhotos } from "@/components/photos/fournisseur-photos";
import { Button } from "@/components/ui/button";
import { dossierChantier } from "@/lib/photos";
import { cn } from "@/lib/utils";

export type Repere = {
  id: string;
  numero: number;
  titre: string;
  x: number;
  y: number;
  resolu: boolean;
  grave: boolean;
};

function Epingle({ r }: { r: Pick<Repere, "numero" | "x" | "y" | "resolu" | "grave"> }) {
  return (
    <span
      aria-hidden="true"
      style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%` }}
      className={cn(
        "chiffres absolute flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-xs font-bold text-white shadow-md",
        r.resolu ? "bg-success" : r.grave ? "bg-destructive" : "bg-warning",
      )}
    >
      {r.numero}
    </span>
  );
}

/** Plan du chantier avec les réserves pointées dessus (repère facultatif). */
export function PlanReserves({
  chantierId,
  plan,
  reperes,
  peutModifier,
}: {
  chantierId: string;
  plan: string | null;
  reperes: Repere[];
  peutModifier: boolean;
}) {
  const { choisirPhotos } = usePhotos();
  const envoyerPlan = () =>
    choisirPhotos({
      dossier: dossierChantier(chantierId),
      objetType: "chantier",
      objetId: chantierId,
      libelle: "Plan du chantier",
      typeMedia: "plan",
    });

  if (!plan) {
    return peutModifier ? (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
        <span>Ajoutez le plan pour pointer les réserves dessus.</span>
        <Button variant="outline" className="h-11 gap-2 lg:h-9" onClick={envoyerPlan}>
          <IconePlan className="size-4" aria-hidden="true" /> Ajouter le plan
        </Button>
      </div>
    ) : null;
  }
  return (
    <figure className="space-y-2 rounded-xl border bg-card p-3">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire du bucket privé */}
        <img src={plan} alt="Plan du chantier" className="w-full rounded-lg bg-muted" />
        {reperes.map((r) => (
          <Epingle key={r.id} r={r} />
        ))}
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{reperes.length === 0 ? "Aucune réserve pointée." : reperes.map((r) => `${r.numero}. ${r.titre}`).join(" · ")}</span>
        {peutModifier && (
          <Button variant="ghost" size="sm" className="h-9" onClick={envoyerPlan}>
            Remplacer le plan
          </Button>
        )}
      </figcaption>
    </figure>
  );
}

/** Choix du repère sur le plan, dans le formulaire de signalement. */
export function ChoixRepere({ plan }: { plan: { id: string; url: string } }) {
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  const cadre = useRef<HTMLFieldSetElement>(null);
  // Formulaire vidé après l'envoi : le repère s'efface aussi.
  useEffect(() => {
    const formulaire = cadre.current?.form;
    if (!formulaire) return;
    const effacer = () => setPoint(null);
    formulaire.addEventListener("reset", effacer);
    return () => formulaire.removeEventListener("reset", effacer);
  }, []);
  const arrondi = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 10000) / 10000;
  return (
    <fieldset ref={cadre} className="space-y-1.5">
      <legend className="text-sm font-medium">Repère sur le plan (facultatif)</legend>
      <p className="text-xs text-muted-foreground">Touchez le plan à l&apos;endroit du problème.</p>
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire du bucket privé */}
        <img
          src={plan.url}
          alt="Plan du chantier : touchez pour placer le repère"
          data-testid="plan-repere"
          className="w-full cursor-crosshair rounded-lg bg-muted"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setPoint({
              x: arrondi((e.clientX - r.left) / r.width),
              y: arrondi((e.clientY - r.top) / r.height),
            });
          }}
        />
        {point && (
          <Epingle
            r={{
              numero: 0,
              x: point.x,
              y: point.y,
              resolu: false,
              grave: true,
            }}
          />
        )}
      </div>
      {point && (
        <>
          <input type="hidden" name="plan_media_id" value={plan.id} />
          <input type="hidden" name="plan_x" value={point.x} />
          <input type="hidden" name="plan_y" value={point.y} />
          <Button type="button" variant="ghost" size="sm" className="h-9 gap-1" onClick={() => setPoint(null)}>
            <X className="size-3.5" aria-hidden="true" /> Effacer le repère
          </Button>
        </>
      )}
    </fieldset>
  );
}
