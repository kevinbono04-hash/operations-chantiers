import { cn } from "@/lib/utils";

/**
 * Pastille de couleur discrète, à la place d'un triangle d'attention : elle prend la couleur
 * du texte (text-destructive, text-warning…). La boîte garde la taille d'une icône (size-4
 * par défaut) pour l'alignement ; le point lui-même reste petit.
 */
export function Point({ className }: { className?: string; "aria-hidden"?: boolean | "true" | "false" }) {
  return (
    <span aria-hidden="true" className={cn("inline-flex size-4 shrink-0 items-center justify-center", className)}>
      <span className="size-2 rounded-full bg-current" />
    </span>
  );
}
