"use client";

import { AlertTriangle, Bell, CircleCheck } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type AlerteCloche = { cle: string; gravite: string; titre: string; detail: string | null; href: string; depuis: string | null };

// Tables dont un changement peut faire apparaître ou disparaître une alerte (CLAUDE.md §6.7 et §6.8).
const TABLES_ECOUTEES = ["depenses", "problemes", "taches", "relances", "journal_activite"] as const;

/**
 * Cloche des notifications : une alerte (vue SQL `alertes`) que la personne n'a pas
 * encore vue est une notification. Ouvrir la cloche les marque comme vues.
 */
export function Cloche({ profilId }: { profilId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [alertes, setAlertes] = useState<AlerteCloche[]>([]);
  const [vues, setVues] = useState<Set<string>>(new Set());
  const [ouvert, setOuvert] = useState(false);

  const charger = useCallback(async () => {
    const [a, v] = await Promise.all([
      supabase.from("alertes").select("cle, gravite, titre, detail, href, depuis"),
      supabase.from("alertes_vues").select("cle"),
    ]);
    const liste = (a.data ?? []).flatMap((x) => (x.cle && x.titre && x.href ? [{ ...x, cle: x.cle, titre: x.titre, href: x.href, gravite: x.gravite ?? "moyenne" }] : []));
    liste.sort((x, y) => (x.gravite === y.gravite ? 0 : x.gravite === "haute" ? -1 : 1));
    setAlertes(liste);
    setVues(new Set((v.data ?? []).map((x) => x.cle)));
  }, [supabase]);

  useEffect(() => {
    // Premier chargement juste après l'affichage (hors du rendu de l'effet).
    let minuteur: ReturnType<typeof setTimeout> | undefined = setTimeout(() => void charger(), 0);
    const recharger = () => {
      clearTimeout(minuteur);
      minuteur = setTimeout(() => void charger(), 800);
    };
    const canal = supabase.channel(`cloche-${profilId}`);
    for (const table of TABLES_ECOUTEES) canal.on("postgres_changes", { event: "*", schema: "public", table }, recharger);
    canal.subscribe();
    // Les dates (échéances, relances) avancent même sans changement : nouveau calcul toutes les 5 minutes.
    const intervalle = setInterval(() => void charger(), 300_000);
    return () => {
      clearTimeout(minuteur);
      clearInterval(intervalle);
      void supabase.removeChannel(canal);
    };
  }, [supabase, profilId, charger]);

  const nouvelles = alertes.filter((a) => !vues.has(a.cle));

  async function ouvrir(etat: boolean) {
    setOuvert(etat);
    if (etat && nouvelles.length > 0) {
      const cles = nouvelles.map((a) => a.cle);
      setVues((v) => new Set([...v, ...cles]));
      await supabase.from("alertes_vues").upsert(cles.map((cle) => ({ cle, profil_id: profilId })), { onConflict: "profil_id,cle", ignoreDuplicates: true });
    }
  }

  return (
    <Popover open={ouvert} onOpenChange={(e) => void ouvrir(e)}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative size-10 shrink-0"
          aria-label={nouvelles.length > 0 ? `Notifications : ${nouvelles.length} nouvelles` : "Notifications"}
          data-testid="cloche"
        >
          <Bell className="size-5" aria-hidden="true" />
          {nouvelles.length > 0 && (
            <span
              className="chiffres absolute top-1 right-1 grid min-w-4.5 place-items-center rounded-full bg-destructive px-1 text-[10px] leading-4.5 font-semibold text-white"
              data-testid="cloche-compteur"
            >
              {nouvelles.length > 99 ? "99+" : nouvelles.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="font-semibold">Alertes</p>
          <span className="chiffres text-xs text-muted-foreground">{alertes.length}</span>
        </div>
        {alertes.length === 0 ? (
          <p className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
            <CircleCheck className="size-4 text-success" aria-hidden="true" /> Toutes les règles sont respectées.
          </p>
        ) : (
          <ul className="max-h-[60vh] divide-y overflow-y-auto">
            {alertes.slice(0, 12).map((a) => (
              <li key={a.cle}>
                <Link href={a.href} onClick={() => setOuvert(false)} className="flex gap-3 px-4 py-2.5 text-sm hover:bg-muted/60">
                  <AlertTriangle className={cn("mt-0.5 size-4 shrink-0", a.gravite === "haute" ? "text-destructive" : "text-warning")} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{a.titre}</span>
                    <span className="block truncate text-xs text-muted-foreground">{a.detail}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="border-t p-2">
          <Button asChild variant="ghost" className="h-10 w-full">
            <Link href="/alertes" onClick={() => setOuvert(false)}>
              Toutes les alertes
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
