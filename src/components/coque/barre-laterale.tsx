"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";
import type { EntreeMenu } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { estActif } from "./actif";
import { ICONES } from "./icones";

export function BarreLaterale({ menu }: { menu: EntreeMenu[] }) {
  const chemin = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground lg:flex">
      <Link href="/" className="flex h-16 items-center px-5" aria-label="Tableau de bord">
        <Logo />
      </Link>
      <nav aria-label="Menu principal" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
        {menu.map((entree) => {
          const Icone = ICONES[entree.icone];
          const actif = estActif(chemin, entree.href);
          return (
            <Link
              key={entree.href}
              href={entree.href}
              aria-current={actif ? "page" : undefined}
              className={cn(
                "flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
                actif
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
              )}
            >
              <Icone className={cn("size-4.5", actif && "text-sidebar-primary")} aria-hidden="true" />
              {entree.libelle}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
