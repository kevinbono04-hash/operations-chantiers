"use client";

import { Building2, Camera, Phone, Plus, Receipt, StickyNote, TriangleAlert, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
  photo: "phase 3 (chantiers)",
  note: "phase 3 (chantiers)",
  probleme: "phase 3 (chantiers)",
  depense: "phase 4 (finances)",
};

export function BoutonAjouter({ actions, variante = "rond" }: { actions: ActionRapide[]; variante?: "rond" | "bouton" }) {
  const [ouvert, setOuvert] = useState(false);
  const router = useRouter();
  if (actions.length === 0) return null;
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
      <SheetContent side="bottom" className="rounded-t-2xl pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <SheetHeader>
          <SheetTitle>Ajouter</SheetTitle>
          <SheetDescription>Une action terrain en deux gestes.</SheetDescription>
        </SheetHeader>
        <div className={cn("grid gap-2 px-4", actions.length > 2 ? "grid-cols-3" : "grid-cols-2")}>
          {actions.map((a) => {
            const Icone = ICONES_ACTIONS[a];
            return (
              <button
                key={a}
                type="button"
                onClick={() => {
                  setOuvert(false);
                  const lien = ACTIONS_RAPIDES[a].lien;
                  if (lien) router.push(lien);
                  else toast.info(`${ACTIONS_RAPIDES[a].libelle} : disponible en ${PHASE[a] ?? "phase suivante"}.`);
                }}
                className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border bg-card p-3 text-center text-sm font-medium transition-colors hover:bg-accent active:scale-[0.98]"
              >
                <span className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icone className="size-5" aria-hidden="true" />
                </span>
                {ACTIONS_RAPIDES[a].libelle}
              </button>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );
}
