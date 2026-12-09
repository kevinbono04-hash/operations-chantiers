"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SelectNatif } from "@/components/commun/champs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { paramsFiltres, TRIS_OPERATIONS, type FiltresOperations } from "@/lib/liste-operations";
import { POTENTIELS } from "@/lib/operations";
import { cn } from "@/lib/utils";

/** Recherche + listes déroulantes. Chaque changement met l'adresse à jour (partageable, exportable). */
export function FiltresListe({
  filtres,
  vue,
  villes,
  types,
  responsables,
  avant,
}: {
  /** Élément affiché à gauche de la recherche (bascule tableau / kanban). */
  avant?: React.ReactNode;
  filtres: FiltresOperations;
  vue: "tableau" | "kanban";
  villes: string[];
  types: string[];
  responsables: { id: string; nom: string }[];
}) {
  const router = useRouter();
  const chemin = usePathname();
  const [q, setQ] = useState(filtres.q);
  const [enCours, demarrer] = useTransition();
  const extra: Record<string, string> = vue === "kanban" ? { vue } : {};

  const aller = (maj: Partial<FiltresOperations>) =>
    demarrer(() => {
      const p = paramsFiltres({ ...filtres, ...maj }, extra);
      router.replace(p.size ? `${chemin}?${p}` : chemin, { scroll: false });
    });

  const actifs = [filtres.q, filtres.ville, filtres.type, filtres.responsable, filtres.potentiel].filter(Boolean).length;
  const listes: {
    cle: keyof FiltresOperations;
    libelle: string;
    options: { valeur: string; libelle: string }[];
  }[] = [
    {
      cle: "ville",
      libelle: "Toutes les villes",
      options: villes.map((v) => ({ valeur: v, libelle: v })),
    },
    {
      cle: "type",
      libelle: "Tous les types",
      options: types.map((v) => ({ valeur: v, libelle: v })),
    },
    {
      cle: "responsable",
      libelle: "Tous les responsables",
      options: [...responsables.map((r) => ({ valeur: r.id, libelle: r.nom })), { valeur: "aucun", libelle: "Sans responsable" }],
    },
    {
      cle: "potentiel",
      libelle: "Tous les potentiels",
      options: POTENTIELS.map((v) => ({
        valeur: v,
        libelle: `Potentiel ${v.toLowerCase()}`,
      })),
    },
  ];

  return (
    <div className={cn("grid gap-2 transition-opacity", enCours && "opacity-70")} aria-busy={enCours}>
      <div className="flex flex-wrap items-center gap-2">
        {avant}
        <form
          role="search"
          className="relative min-w-60 flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            aller({ q: q.trim() });
          }}
        >
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onBlur={() => q.trim() !== filtres.q && aller({ q: q.trim() })}
            placeholder="Réf., titre, ville, adresse…"
            aria-label="Rechercher une opération"
            className="h-11 pl-9 text-base lg:h-10 lg:text-sm"
          />
        </form>
      </div>
      <div className="relative -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
        {listes.map((l) => (
          <SelectNatif
            key={l.cle}
            aria-label={l.libelle}
            value={filtres[l.cle]}
            onChange={(e) => aller({ [l.cle]: e.target.value })}
            className={cn("shrink-0", filtres[l.cle] && "[&_select]:border-primary [&_select]:bg-primary/5")}
          >
            <option value="">{l.libelle}</option>
            {l.options.map((o) => (
              <option key={o.valeur} value={o.valeur}>
                {o.libelle}
              </option>
            ))}
          </SelectNatif>
        ))}
        <SelectNatif
          aria-label="Trier"
          value={filtres.tri}
          onChange={(e) => aller({ tri: e.target.value as FiltresOperations["tri"] })}
          className="shrink-0"
        >
          {Object.entries(TRIS_OPERATIONS).map(([valeur, libelle]) => (
            <option key={valeur} value={valeur}>
              Tri : {libelle.toLowerCase()}
            </option>
          ))}
        </SelectNatif>
        {actifs > 0 && (
          <Button
            variant="ghost"
            className="h-11 shrink-0 gap-1.5 lg:h-10"
            onClick={() => {
              setQ("");
              aller({
                q: "",
                ville: "",
                type: "",
                responsable: "",
                potentiel: "",
              });
            }}
          >
            <X className="size-4" aria-hidden="true" />
            Effacer ({actifs})
          </Button>
        )}
      </div>
    </div>
  );
}
