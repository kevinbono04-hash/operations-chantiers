import { Search } from "lucide-react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Champ de filtre simple (formulaire GET : fonctionne même sans JavaScript). */
export function Filtre({
  q,
  placeholder,
  action,
  extra,
}: {
  q: string;
  placeholder: string;
  action: string;
  extra?: Record<string, string | undefined>;
}) {
  return (
    <form action={action} className="relative w-full sm:max-w-xs" role="search">
      {Object.entries(extra ?? {}).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <Input name="q" defaultValue={q} placeholder={placeholder} aria-label={placeholder} className="h-10 pl-9" />
    </form>
  );
}

/** Rangée de filtres par statut, sous forme de liens. */
export function FiltresStatut({
  base,
  options,
  actif,
  q,
  extra,
}: {
  base: string;
  options: { valeur: string; libelle: string; nombre?: number }[];
  actif: string;
  q?: string;
  /** Paramètres conservés dans chaque lien (ex. : la vue choisie). */
  extra?: Record<string, string>;
}) {
  return (
    <nav aria-label="Filtrer par statut" className="relative -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
      {options.map((o) => {
        const params = new URLSearchParams(extra);
        if (o.valeur) params.set("statut", o.valeur);
        if (q) params.set("q", q);
        const href = params.size ? `${base}?${params}` : base;
        const estActif = actif === o.valeur;
        return (
          <Link
            key={o.valeur || "tous"}
            href={href}
            aria-current={estActif ? "page" : undefined}
            className={cn(
              "flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors",
              estActif ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
            )}
          >
            {o.libelle}
            {o.nombre !== undefined && <span className="chiffres opacity-70">{o.nombre}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function texteParam(valeur: string | string[] | undefined): string {
  return typeof valeur === "string" ? valeur.trim().slice(0, 80) : "";
}
