import "server-only";
import { interetsFinancement, prevuReel } from "@/lib/calculs/tresorerie";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

/** Contacts qui peuvent financer : banques, investisseurs, apporteurs, notaires et autres. */
export async function listeFinanceurs(supabase: Client): Promise<{ id: string; nom: string }[]> {
  const { data } = await supabase
    .from("contacts")
    .select("id, societe, prenom, nom, type")
    .in("type", ["banque", "investisseur", "autre", "apporteur", "notaire", "client"])
    .is("archived_at", null)
    .order("societe", { nullsFirst: false })
    .order("nom");
  return (data ?? []).map((c) => ({
    id: c.id,
    nom: [c.societe, [c.prenom, c.nom].filter(Boolean).join(" ")].filter(Boolean).join(" · "),
  }));
}

type OperationPrevuReel = {
  id: string | null;
  prix_achat_retenu: number | null;
  frais_notaire_retenus: number | null;
  travaux: number | null;
  financement_retenu: number | null;
  portage: number | null;
  revente_nette: number | null;
  prix_achat_reel: number | null;
  frais_notaire_reels: number | null;
  revente_reelle: number | null;
  frais_vente_reels: number | null;
};

/**
 * Prévu, réel et écart d'une opération (D-078). Le réel des travaux vient des dépenses
 * du chantier, celui des autres frais des dépenses de l'opération, celui du financement
 * des intérêts des prêts du registre.
 */
export async function lirePrevuReel(supabase: Client, op: OperationPrevuReel) {
  const id = op.id ?? "";
  const [financements, chantiers, depenses] = await Promise.all([
    supabase
      .from("financements")
      .select("id, societe_id, operation_id, contact_id, type, libelle, montant, taux_annuel_pct, date_debut, echeance, ordre_remboursement, statut, rembourse_le, notes, contacts(societe, prenom, nom)")
      .eq("operation_id", id)
      .is("archived_at", null)
      .order("ordre_remboursement", { nullsFirst: false })
      .order("montant", { ascending: false }),
    supabase.from("chantiers_vue").select("depense_ht, engage_ht").eq("operation_id", id).is("archived_at", null),
    supabase.from("depenses").select("montant_ht").eq("operation_id", id).neq("validation_statut", "Refusée").is("archived_at", null),
  ]);
  const somme = (valeurs: number[]) => (valeurs.length ? valeurs.reduce((s, v) => s + v, 0) : null);
  const lignes = financements.data ?? [];
  const interets = new Map(
    lignes.filter((f) => f.type !== "Apport").map((f) => [f.id, interetsFinancement(f.montant, f.taux_annuel_pct, f.date_debut, f.echeance)]),
  );
  const valeurs = [...interets.values()];
  const financementReel = valeurs.length && valeurs.every((i) => i !== null) ? somme(valeurs as number[]) : null;
  const resultat = prevuReel({
    prevu: {
      achat: op.prix_achat_retenu,
      notaire: op.frais_notaire_retenus,
      travaux: op.travaux,
      financement: op.financement_retenu,
      portage: op.portage,
      reventeNette: op.revente_nette,
    },
    reel: {
      achat: op.prix_achat_reel,
      notaire: op.frais_notaire_reels,
      travaux: somme((chantiers.data ?? []).map((c) => (c.depense_ht ?? 0) + (c.engage_ht ?? 0))),
      autresFrais: somme((depenses.data ?? []).map((d) => d.montant_ht)),
      financement: financementReel,
      reventeNette: op.revente_reelle === null ? null : op.revente_reelle - (op.frais_vente_reels ?? 0),
    },
  });
  return { ...resultat, financements: lignes, interets };
}
