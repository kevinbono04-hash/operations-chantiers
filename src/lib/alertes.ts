import "server-only";
import { lireParametres } from "@/lib/parametres";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

export type Alerte = {
  cle: string;
  gravite: "haute" | "moyenne";
  titre: string;
  detail: string;
  href: string;
};

const ACTIVES = ["Nouveau", "À chiffrer", "Analysé", "Visité", "Offre faite", "Offre acceptée", "Compromis", "Acheté", "En travaux", "En vente"];

function arrondi(n: number) {
  return Math.round(n * 10) / 10;
}

/**
 * Points d'attention du tableau de bord de la direction, à partir des règles
 * de la table `parametres`. Version simple de la phase 1 : la vue SQL `alertes`
 * de la phase 5 la remplacera (toutes les règles, notifications).
 */
export async function lireAlertes(supabase: Client): Promise<Alerte[]> {
  const parametres = await lireParametres();
  const margeMin = parametres.valeur("immo_marge_min");
  const joursAssurance = parametres.valeur("assurance_alerte_jours") ?? 30;
  const limiteAssurance = new Date(Date.now() + joursAssurance * 86_400_000).toISOString().slice(0, 10);

  const [ops, chantiers, assurances, depenses, problemes] = await Promise.all([
    supabase.from("operations_vue").select("ref, titre, ville, marge_pct, statut").in("statut", ACTIVES).is("archived_at", null),
    supabase.from("chantiers_vue").select("ref, nom, jours_retard, reste_budget, statut").neq("statut", "Terminé").is("archived_at", null),
    supabase
      .from("sous_traitants")
      .select("ref, assurance_expire_le, contacts(societe)")
      .eq("assurance_decennale", true)
      .lte("assurance_expire_le", limiteAssurance)
      .neq("statut", "À éviter")
      .is("archived_at", null),
    supabase.from("depenses").select("id", { count: "exact", head: true }).eq("validation_statut", "En attente").is("archived_at", null),
    supabase.from("problemes").select("titre, chantier_id, chantiers_vue(ref)").eq("gravite", "Bloquante").neq("statut", "Résolu").is("archived_at", null),
  ]);

  const alertes: Alerte[] = [];
  if (margeMin !== null) {
    for (const o of ops.data ?? []) {
      if (o.marge_pct !== null && o.marge_pct < margeMin) {
        alertes.push({
          cle: `marge-${o.ref}`,
          gravite: "haute",
          titre: `${o.ref} : marge de ${arrondi(o.marge_pct).toLocaleString("fr-FR")} %`,
          detail: `Sous le minimum de ${margeMin} % · ${o.titre ?? ""}, ${o.ville ?? ""}`,
          href: `/immobilier?q=${o.ref}`,
        });
      }
    }
  }
  for (const c of chantiers.data ?? []) {
    if ((c.jours_retard ?? 0) > 0) {
      alertes.push({
        cle: `retard-${c.ref}`,
        gravite: (c.jours_retard ?? 0) > 7 ? "haute" : "moyenne",
        titre: `${c.ref} : ${c.jours_retard} jours de retard estimés`,
        detail: c.nom,
        href: `/chantiers?q=${c.ref}`,
      });
    }
    if (c.reste_budget !== null && c.reste_budget < 0) {
      alertes.push({
        cle: `budget-${c.ref}`,
        gravite: "haute",
        titre: `${c.ref} : budget dépassé`,
        detail: `${Math.abs(c.reste_budget).toLocaleString("fr-FR")} € au-delà du budget · ${c.nom}`,
        href: `/chantiers?q=${c.ref}`,
      });
    }
  }
  for (const p of problemes.data ?? []) {
    const ref = p.chantiers_vue?.ref ?? "Chantier";
    alertes.push({
      cle: `probleme-${p.chantier_id}-${p.titre}`,
      gravite: "haute",
      titre: `${ref} : problème bloquant`,
      detail: p.titre,
      href: `/chantiers?q=${ref}`,
    });
  }
  for (const s of assurances.data ?? []) {
    alertes.push({
      cle: `assurance-${s.ref}`,
      gravite: "moyenne",
      titre: `${s.contacts?.societe ?? s.ref} : assurance décennale à renouveler`,
      detail: `Expire le ${new Date(`${s.assurance_expire_le}T12:00:00Z`).toLocaleDateString("fr-FR")}`,
      href: "/sous-traitants",
    });
  }
  const nbDepenses = depenses.count ?? 0;
  if (nbDepenses > 0) {
    alertes.push({
      cle: "depenses",
      gravite: "moyenne",
      titre: nbDepenses > 1 ? `${nbDepenses} dépenses à valider` : "1 dépense à valider",
      detail: "Au-dessus du seuil de validation",
      href: "/finances",
    });
  }
  return alertes.sort((a, b) => (a.gravite === b.gravite ? 0 : a.gravite === "haute" ? -1 : 1));
}
