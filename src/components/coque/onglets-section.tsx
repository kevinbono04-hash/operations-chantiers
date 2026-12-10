"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { EntreeMenu } from "@/lib/roles";
import { cn } from "@/lib/utils";

/**
 * Onglets d'une section du menu (ex. Chantiers : Chantiers · Clients et devis · Tâches).
 * Affichés en haut des pages de la section, jamais sur une fiche détaillée.
 */
export function OngletsSection({ menu }: { menu: EntreeMenu[] }) {
  const chemin = usePathname();
  const entree = menu.find((e) => (e.onglets?.length ?? 0) > 1 && e.onglets?.some((o) => o.href === chemin));
  if (!entree?.onglets) return null;
  return (
    <nav aria-label={`Onglets de la section ${entree.libelle}`} className="-mx-4 mb-5 overflow-x-auto px-4 lg:mx-0 lg:px-0">
      <ul className="flex w-max gap-1 rounded-xl border bg-card p-1 shadow-xs">
        {entree.onglets.map((o) => {
          const actif = o.href === chemin;
          return (
            <li key={o.href}>
              <Link
                href={o.href}
                aria-current={actif ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-colors",
                  actif ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {o.libelle}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
