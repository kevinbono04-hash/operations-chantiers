"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ActionRapide, EntreeMenu } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { estActif } from "./actif";
import { BoutonAjouter } from "./bouton-ajouter";
import { ICONES } from "./icones";

function Onglet({ entree, chemin }: { entree: EntreeMenu; chemin: string }) {
  const Icone = ICONES[entree.icone];
  const actif = estActif(chemin, entree.href);
  return (
    <Link
      href={entree.href}
      aria-current={actif ? "page" : undefined}
      className={cn(
        "flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium",
        actif ? "text-primary" : "text-muted-foreground",
      )}
    >
      <Icone className="size-5.5" aria-hidden="true" />
      {entree.libelle}
    </Link>
  );
}

export function BarreOnglets({
  onglets,
  actions,
}: {
  onglets: readonly [EntreeMenu, EntreeMenu, EntreeMenu, EntreeMenu];
  actions: ActionRapide[];
}) {
  const chemin = usePathname();
  const [a, b, c, d] = onglets;
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:hidden"
    >
      <div className="mx-auto flex max-w-lg items-stretch px-1">
        <Onglet entree={a} chemin={chemin} />
        <Onglet entree={b} chemin={chemin} />
        <div className="flex flex-1 items-center justify-center">
          <BoutonAjouter actions={actions} />
        </div>
        <Onglet entree={c} chemin={chemin} />
        <Onglet entree={d} chemin={chemin} />
      </div>
    </nav>
  );
}
