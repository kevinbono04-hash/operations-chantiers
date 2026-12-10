"use client";

import { Building2, HardHat, PaintRoller, Search, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { rechercher, type Resultat } from "@/app/actions/recherche";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import type { EntreeMenu } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { ICONES } from "./icones";

const ICONES_TYPES = {
  Opération: Building2,
  Lead: PaintRoller,
  Chantier: HardHat,
  Contact: UserRound,
} as const;

export function Recherche({ menu, className }: { menu: EntreeMenu[]; className?: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [texte, setTexte] = useState("");
  const [resultats, setResultats] = useState<Resultat[]>([]);
  const [enCours, demarrer] = useTransition();
  const router = useRouter();

  useEffect(() => {
    function raccourci(e: KeyboardEvent) {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOuvert((o) => !o);
      }
    }
    document.addEventListener("keydown", raccourci);
    return () => document.removeEventListener("keydown", raccourci);
  }, []);

  useEffect(() => {
    if (texte.trim().length < 2) return;
    const minuteur = setTimeout(() => {
      demarrer(async () => setResultats(await rechercher(texte)));
    }, 200);
    return () => clearTimeout(minuteur);
  }, [texte]);

  function aller(href: string) {
    setOuvert(false);
    setTexte("");
    setResultats([]);
    router.push(href);
  }

  const groupes = (["Opération", "Lead", "Chantier", "Contact"] as const)
    .map((type) => ({ type, items: resultats.filter((r) => r.type === type) }))
    .filter((g) => g.items.length > 0);
  const aRecherche = texte.trim().length >= 2;

  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        aria-label="Rechercher (Ctrl+K)"
        className={cn(
          "flex h-10 items-center gap-2 rounded-lg border bg-muted/50 px-3 text-sm text-muted-foreground transition-colors hover:bg-muted",
          className,
        )}
      >
        <Search className="size-4" aria-hidden="true" />
        <span className="hidden flex-1 text-left sm:inline">Référence, adresse, contact…</span>
        <kbd className="hidden rounded border bg-background px-1.5 py-0.5 font-mono text-[10px] sm:inline">Ctrl K</kbd>
      </button>
      <CommandDialog
        open={ouvert}
        onOpenChange={setOuvert}
        title="Recherche"
        description="Rechercher une référence, une adresse ou un contact"
      >
        <Command shouldFilter={false}>
        <CommandInput
          placeholder="IM-001, Antibes, Girard…"
          value={texte}
          onValueChange={(v) => {
            setTexte(v);
            if (v.trim().length < 2) setResultats([]);
          }}
        />
        <CommandList>
          <CommandEmpty>{enCours ? "Recherche…" : aRecherche ? "Aucun résultat." : "Tapez au moins 2 caractères."}</CommandEmpty>
          {!aRecherche && (
            <CommandGroup heading="Aller à">
              {menu.flatMap((e) => {
                const Icone = ICONES[e.icone];
                // Chaque onglet d'une section est une destination (« Chantiers › Clients et devis »).
                const destinations =
                  e.onglets && e.onglets.length > 1
                    ? e.onglets.map((o) => ({ href: o.href, libelle: o.href === e.href ? e.libelle : `${e.libelle} › ${o.libelle}` }))
                    : [{ href: e.href, libelle: e.libelle }];
                return destinations.map((d) => (
                  <CommandItem key={d.href} value={d.libelle} onSelect={() => aller(d.href)}>
                    <Icone aria-hidden="true" />
                    {d.libelle}
                  </CommandItem>
                ));
              })}
            </CommandGroup>
          )}
          {groupes.map((g) => {
            const Icone = ICONES_TYPES[g.type];
            return (
              <CommandGroup key={g.type} heading={`${g.type}s`}>
                {g.items.map((r) => (
                  <CommandItem key={r.href + r.titre} value={`${r.titre} ${r.detail}`} onSelect={() => aller(r.href)}>
                    <Icone aria-hidden="true" />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{r.titre}</span>
                      <span className="truncate text-xs text-muted-foreground">{r.detail}</span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            );
          })}
        </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
