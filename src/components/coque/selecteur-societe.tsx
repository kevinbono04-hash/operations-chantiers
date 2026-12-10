"use client";

import { Check, ChevronsUpDown, Layers } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { choisirSociete } from "@/app/actions/societes";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { classesCouleur, nomCourt, type Societe } from "@/lib/societes";
import { cn } from "@/lib/utils";

/** Point de couleur d'une société (toujours accompagné de son nom). */
export function PointSociete({ couleur, className }: { couleur: string | null | undefined; className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block size-2.5 shrink-0 rounded-full", classesCouleur(couleur).point, className)} />;
}

/**
 * « Toutes les sociétés ▾ » : filtre toute l'application sur une société du groupe.
 * Le choix est gardé dans un cookie et relu par chaque page côté serveur.
 */
export function SelecteurSociete({ societes, activeId }: { societes: Societe[]; activeId: string | null }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [affichee, setAffichee] = useOptimistic(activeId);
  const active = societes.find((s) => s.id === affichee) ?? null;

  const choisir = (id: string) =>
    demarrer(async () => {
      setAffichee(id || null);
      const r = await choisirSociete(id);
      if (!r.ok) toast.error(r.message);
      router.refresh();
    });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex h-10 min-w-0 items-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
          enCours && "opacity-70",
        )}
        aria-label={`Changer la société affichée (actuellement : ${active ? active.nom : "toutes les sociétés"})`}
        data-testid="selecteur-societe"
      >
        {active ? (
          <PointSociete couleur={active.couleur} />
        ) : (
          <Layers className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
        <span className="max-w-28 truncate sm:max-w-40">{active ? nomCourt(active) : "Toutes les sociétés"}</span>
        <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Afficher</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => choisir("")} className="min-h-11 gap-2.5">
          <Layers className="size-4 text-muted-foreground" aria-hidden="true" />
          <span className="flex-1">Toutes les sociétés</span>
          {!active && <Check className="size-4 text-primary" aria-hidden="true" />}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {societes.map((s) => (
          <DropdownMenuItem key={s.id} onSelect={() => choisir(s.id)} className="min-h-11 gap-2.5">
            <PointSociete couleur={s.couleur} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate">{s.nom}</span>
              <span className="text-xs text-muted-foreground">
                {s.activite}
                {s.statut === "À créer" ? " · à créer" : ""}
              </span>
            </span>
            {active?.id === s.id && <Check className="size-4 text-primary" aria-hidden="true" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Pastille « société » des cartes et des tableaux. */
export function PastilleSociete({ societe, className }: { societe: Pick<Societe, "nom" | "nom_court" | "couleur"> | null | undefined; className?: string }) {
  if (!societe) return null;
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        classesCouleur(societe.couleur).fond,
        className,
      )}
      title={societe.nom}
    >
      <PointSociete couleur={societe.couleur} className="size-1.5" />
      <span className="truncate">{nomCourt(societe)}</span>
    </span>
  );
}
