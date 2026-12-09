"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const CHOIX = [
  { valeur: "light", libelle: "Clair", Icone: Sun },
  { valeur: "dark", libelle: "Sombre", Icone: Moon },
  { valeur: "system", libelle: "Auto", Icone: Monitor },
] as const;

const abonnementVide = () => () => {};

/** Sélecteur clair / sombre / automatique. */
export function ChoixTheme({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  // Le thème n'est connu qu'une fois dans le navigateur.
  const monte = useSyncExternalStore(abonnementVide, () => true, () => false);
  return (
    <div role="radiogroup" aria-label="Thème" className={cn("inline-flex rounded-lg border bg-muted p-0.5", className)}>
      {CHOIX.map(({ valeur, libelle, Icone }) => {
        const actif = monte && theme === valeur;
        return (
          <button
            key={valeur}
            type="button"
            role="radio"
            aria-checked={actif}
            onClick={() => setTheme(valeur)}
            className={cn(
              "flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors",
              actif ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icone className="size-3.5" aria-hidden="true" />
            {libelle}
          </button>
        );
      })}
    </div>
  );
}
