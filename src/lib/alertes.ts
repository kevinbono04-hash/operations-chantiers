import "server-only";
import { echeancesProches, type Echeance } from "@/lib/calculs/echeances";
import { aujourdhuiParis, date } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

export type Alerte = {
  cle: string;
  regle: string;
  categorie: string;
  depuis: string | null;
  gravite: "haute" | "moyenne";
  titre: string;
  detail: string;
  href: string;
};

const ACTIVES = ["Nouveau", "À chiffrer", "Analysé", "Visité", "Offre faite", "Offre acceptée", "Compromis", "Acheté", "En travaux", "En vente"];

export type EcheanceOperation = Echeance & { ref: string; titre: string | null };

/** « dans 3 j (12/12/2026) », « aujourd'hui », « en retard de 2 j ». */
export function quandEcheance(e: Echeance): string {
  if (e.joursRestants < 0) return `en retard de ${-e.joursRestants} j (${date(e.date)})`;
  if (e.joursRestants === 0) return "aujourd'hui";
  return `dans ${e.joursRestants} j (${date(e.date)})`;
}

/**
 * Dates clés des opérations actives à surveiller (compromis, fin des conditions,
 * acte, échéance de la prochaine action), selon le délai immo_alerte_echeance_jours.
 */
export async function lireEcheancesOperations(supabase: Client): Promise<EcheanceOperation[]> {
  const delai = (await lireParametres()).valeur("immo_alerte_echeance_jours");
  const { data } = await supabase
    .from("operations_vue")
    .select("ref, titre, statut, echeance, prochaine_action, date_compromis, date_fin_conditions, date_acte_achat")
    .in("statut", ACTIVES)
    .is("archived_at", null);
  const aujourdhui = aujourdhuiParis();
  return (data ?? [])
    .flatMap((o) =>
      o.ref && o.statut
        ? echeancesProches({ ...o, statut: o.statut }, aujourdhui, delai).map((e) => ({ ...e, ref: o.ref ?? "", titre: o.titre }))
        : [],
    )
    .sort((a, b) => a.joursRestants - b.joursRestants || a.ref.localeCompare(b.ref, "fr", { numeric: true }));
}

/** Ordre d'affichage : les alertes graves d'abord, puis les plus anciennes. */
export function trierAlertes<T extends { gravite: string; depuis?: string | null; titre: string }>(alertes: T[]): T[] {
  return [...alertes].sort(
    (a, b) =>
      (a.gravite === b.gravite ? 0 : a.gravite === "haute" ? -1 : 1) ||
      (a.depuis ?? "9999").localeCompare(b.depuis ?? "9999") ||
      a.titre.localeCompare(b.titre, "fr", { numeric: true }),
  );
}

/**
 * Alertes de la personne connectée : vue SQL `alertes` (source unique, D-057).
 * La RLS filtre : chacun ne voit que les alertes des objets auxquels il a accès.
 */
export async function lireAlertes(supabase: Client): Promise<Alerte[]> {
  const { data } = await supabase.from("alertes").select("cle, regle, categorie, gravite, titre, detail, href, depuis");
  return trierAlertes(
    (data ?? []).flatMap((a) =>
      a.cle && a.titre && a.href
        ? [{ cle: a.cle, regle: a.regle ?? "", categorie: a.categorie ?? "", gravite: a.gravite === "haute" ? ("haute" as const) : ("moyenne" as const), titre: a.titre, detail: a.detail ?? "", href: a.href, depuis: a.depuis }]
        : [],
    ),
  );
}
