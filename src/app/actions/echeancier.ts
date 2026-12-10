"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Retour } from "@/app/actions/parametres";
import { MOMENTS_ECHEANCE, preparerEcheancier } from "@/lib/calculs/echeancier";
import { aujourdhuiParis } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { exigerRole } from "@/lib/session";
import { estUuid } from "@/lib/societes";

// Échéancier de facturation type (phase 7f, D-093) : préparer les factures d'un chantier
// signé en brouillon, puis les émettre une à une. Réservé à la direction (RLS des factures).

/** TVA du devis accepté du chantier (ou de son lead), sinon le taux des paramètres. */
async function tvaDuChantier(supabase: Awaited<ReturnType<typeof exigerRole>>["supabase"], chantierId: string, leadId: string | null) {
  let requete = supabase.from("devis").select("tva_taux").eq("statut", "Accepté").is("archived_at", null);
  requete = leadId ? requete.or(`chantier_id.eq.${chantierId},lead_id.eq.${leadId}`) : requete.eq("chantier_id", chantierId);
  const { data } = await requete.order("version", { ascending: false }).limit(1).maybeSingle();
  return data?.tva_taux ?? (await lireParametres()).valeur("tva_taux") ?? 20;
}

export async function preparerFacturesChantier(chantierId: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  if (!estUuid(chantierId)) return { ok: false, message: "Chantier introuvable." };
  const [{ data: ch }, { count }, { data: tranches }] = await Promise.all([
    supabase.from("chantiers").select("ref, devis_ht, date_debut, date_fin_prevue, lead_id").eq("id", chantierId).maybeSingle(),
    supabase.from("factures").select("id", { count: "exact", head: true }).eq("chantier_id", chantierId).is("archived_at", null),
    supabase.from("echeancier_type").select("libelle, moment, type_facture, pct").is("archived_at", null).order("ordre"),
  ]);
  if (!ch) return { ok: false, message: "Chantier introuvable." };
  if (!ch.devis_ht || ch.devis_ht <= 0) return { ok: false, message: "Indiquez d'abord le devis HT du chantier." };
  if ((count ?? 0) > 0) return { ok: false, message: "Ce chantier a déjà des factures : l'échéancier sert à préparer les premières." };
  const tva = await tvaDuChantier(supabase, chantierId, ch.lead_id);
  const factures = preparerEcheancier(
    (tranches ?? []).filter((t) => (MOMENTS_ECHEANCE as readonly string[]).includes(t.moment)) as Parameters<typeof preparerEcheancier>[0],
    { montantHt: ch.devis_ht, tvaPct: tva, aujourdhui: aujourdhuiParis(), debut: ch.date_debut, fin: ch.date_fin_prevue },
  );
  if (factures.length === 0) return { ok: false, message: "L'échéancier type est vide (Paramètres)." };
  const { error } = await supabase.from("factures").insert(
    factures.map((f) => ({
      chantier_id: chantierId,
      type: f.type,
      libelle: f.libelle,
      montant_ht: f.montantHt,
      montant_ttc: f.montantTtc,
      emise_le: f.date,
      echeance: f.date,
      statut: "Brouillon",
    })),
  );
  if (error) return { ok: false, message: "Préparation refusée." };
  revalidatePath("/", "layout");
  return { ok: true, message: `${factures.length} factures préparées en brouillon pour ${ch.ref}.` };
}

export async function emettreFacture(id: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  if (!estUuid(id)) return { ok: false, message: "Facture introuvable." };
  const jour = aujourdhuiParis();
  const { data, error } = await supabase
    .from("factures")
    .update({ statut: "Émise", emise_le: jour, echeance: jour })
    .eq("id", id)
    .eq("statut", "Brouillon")
    .select("ref")
    .maybeSingle();
  if (error || !data) return { ok: false, message: "Émission refusée." };
  revalidatePath("/", "layout");
  return { ok: true, message: `Facture ${data.ref} émise, payable à réception.` };
}

const SchemaTranches = z
  .array(z.object({ id: z.uuid(), libelle: z.string().trim().min(1, "Nommez chaque tranche.").max(80), pct: z.number().positive("Chaque tranche doit être positive.").max(100) }))
  .min(1);

export async function enregistrerEcheancierType(tranches: z.input<typeof SchemaTranches>): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const v = SchemaTranches.safeParse(tranches);
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Saisie incomplète." };
  const total = Math.round(v.data.reduce((s, t) => s + t.pct, 0) * 100) / 100;
  if (total !== 100) return { ok: false, message: `Les tranches font ${String(total).replace(".", ",")} % : il faut 100 %.` };
  for (const t of v.data) {
    const { error } = await supabase.from("echeancier_type").update({ libelle: t.libelle, pct: t.pct }).eq("id", t.id);
    if (error) return { ok: false, message: "Enregistrement refusé." };
  }
  revalidatePath("/parametres");
  return { ok: true, message: "Échéancier type enregistré." };
}
