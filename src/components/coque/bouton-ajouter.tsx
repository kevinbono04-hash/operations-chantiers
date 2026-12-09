"use client";

import { Building2, Camera, Images, Phone, Plus, Receipt, StickyNote, TriangleAlert, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SelectNatif } from "@/components/commun/champs";
import { usePhotos } from "@/components/photos/fournisseur-photos";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ACTIONS_RAPIDES, type ActionRapide } from "@/lib/roles";
import { cn } from "@/lib/utils";

const ICONES_ACTIONS: Record<ActionRapide, LucideIcon> = {
  photo: Camera,
  note: StickyNote,
  probleme: TriangleAlert,
  depense: Receipt,
  contact: Phone,
  operation: Building2,
};

// Chaque action rapide arrive avec sa phase de construction (CLAUDE.md §10).
const PHASE: Partial<Record<ActionRapide, string>> = {
  depense: "phase 4 (finances)",
};

/** Actions liées au chantier choisi : elles ouvrent le formulaire sur sa fiche. */
const SUR_CHANTIER: Partial<Record<ActionRapide, string>> = {
  note: "journal",
  probleme: "problemes",
};

export function BoutonAjouter({ actions, variante = "rond" }: { actions: ActionRapide[]; variante?: "rond" | "bouton" }) {
  const [ouvert, setOuvert] = useState(false);
  const router = useRouter();
  const { cibles, cible, choisirCible, prendrePhoto, choisirPhotos } = usePhotos();
  // Après une action, le focus va au formulaire ouvert, pas au bouton « + ».
  const actionLancee = useRef(false);
  if (actions.length === 0) return null;
  const terrain = actions.some((a) => a === "photo" || SUR_CHANTIER[a]);

  function lancer(a: ActionRapide) {
    if (a === "photo") return prendrePhoto();
    const onglet = SUR_CHANTIER[a];
    if (onglet) {
      if (!cible?.chantierRef) return toast.info("Aucun chantier en cours.");
      return router.push(`/chantiers/${cible.chantierRef}?onglet=${onglet}&ajout=1`);
    }
    const lien = ACTIONS_RAPIDES[a].lien;
    if (lien) router.push(lien);
    else toast.info(`${ACTIONS_RAPIDES[a].libelle} : disponible en ${PHASE[a] ?? "phase suivante"}.`);
  }
  // « Photothèque » suit « Photo » : choisir des photos déjà prises (app Photos).
  const tuiles = actions.flatMap((a) => {
    const tuile = { cle: a as string, libelle: ACTIONS_RAPIDES[a].libelle, Icone: ICONES_ACTIONS[a], lancer: () => void lancer(a) };
    return a === "photo" ? [tuile, { cle: "phototheque", libelle: "Photothèque", Icone: Images, lancer: () => choisirPhotos() }] : [tuile];
  });
  return (
    <Sheet open={ouvert} onOpenChange={setOuvert}>
      <SheetTrigger asChild>
        {variante === "rond" ? (
          <button
            type="button"
            aria-label="Ajouter"
            className="flex size-13 -translate-y-3 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/25 ring-4 ring-background transition-transform active:scale-95"
          >
            <Plus className="size-6" aria-hidden="true" />
          </button>
        ) : (
          <Button size="sm" className="gap-1.5">
            <Plus className="size-4" aria-hidden="true" />
            Ajouter
          </Button>
        )}
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="rounded-t-2xl pb-[calc(1rem+env(safe-area-inset-bottom))]"
        onCloseAutoFocus={(e) => {
          if (actionLancee.current) e.preventDefault();
          actionLancee.current = false;
        }}
      >
        <SheetHeader>
          <SheetTitle>Ajouter</SheetTitle>
          <SheetDescription>Une action terrain en deux gestes.</SheetDescription>
        </SheetHeader>
        {terrain && cibles.length > 1 && (
          <label className="flex flex-col gap-1.5 px-4 text-sm font-medium">
            Sur
            <SelectNatif
              aria-label="Chantier concerné"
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
          </label>
        )}
        {terrain && cibles.length === 1 && <p className="px-4 text-sm text-muted-foreground">Sur {cibles[0]!.libelle}</p>}
        <div className={cn("grid gap-2 px-4", tuiles.length > 2 ? "grid-cols-3" : "grid-cols-2")}>
          {tuiles.map(({ cle, libelle, Icone, lancer }) => (
            <button
              key={cle}
              type="button"
              onClick={() => {
                actionLancee.current = true;
                setOuvert(false);
                lancer();
              }}
              className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border bg-card p-3 text-center text-sm font-medium transition-colors hover:bg-accent active:scale-[0.98]"
            >
              <span className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Icone className="size-5" aria-hidden="true" />
              </span>
              {libelle}
            </button>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
