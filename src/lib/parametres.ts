import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** Toutes les règles de gestion (table `parametres`), lues une fois par requête. */
export const lireParametres = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.from("parametres").select("cle, valeur");
  const map = new Map<string, number | null>();
  for (const p of data ?? []) map.set(p.cle, p.valeur === null ? null : Number(p.valeur));
  return {
    valeur(cle: string): number | null {
      return map.get(cle) ?? null;
    },
  };
});
