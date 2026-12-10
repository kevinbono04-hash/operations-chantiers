"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Retour } from "@/app/actions/parametres";
import { depuisTtc, montantTva } from "@/lib/calculs/finances";
import { exigerRole } from "@/lib/session";

// Écritures des finances. La base revérifie tout : qui propose sur quoi (RLS),
// une seule validation par la direction au-dessus du seuil (private.preparer_depense),
// factures et encaissements réservés à la direction, statut tenu par les encaissements.

const PROPOSANTS = ["direction", "developpement", "execution"] as const;

function messageErreur(error: { code?: string; message: string } | null, defaut = "Enregistrement refusé."): string {
  if (error && ["42501", "23514", "P0001"].includes(error.code ?? "") && /^(Seule|Le |Un |Ajoutez)/.test(error.message)) {
    return error.message;
  }
  return defaut;
}

function rafraichir() {
  revalidatePath("/", "layout");
}

const SchemaDepense = z.object({
  cible: z.enum(["chantier", "operation"]),
  cibleId: z.uuid(),
  libelle: z.string().trim().min(2, "Indiquez ce qui a été acheté.").max(160),
  montant: z.number().positive("Indiquez un montant.").max(10_000_000),
  saisie: z.enum(["HT", "TTC"]),
  tvaPct: z.number().min(0).max(30),
  date: z.iso.date(),
  lotId: z.uuid().nullable(),
  payee: z.boolean(),
});
export type ChampsDepense = z.input<typeof SchemaDepense>;
export type RetourDepense = Retour & { id?: string; enAttente?: boolean };

/** Propose une dépense ; au-dessus du seuil, elle attend la validation de la direction. */
export async function proposerDepense(champs: ChampsDepense): Promise<RetourDepense> {
  const { supabase, profil } = await exigerRole(PROPOSANTS);
  const v = SchemaDepense.safeParse(champs);
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Saisie incomplète." };
  const d = v.data;
  const { ht, tva } = d.saisie === "TTC" ? depuisTtc(d.montant, d.tvaPct) : { ht: d.montant, tva: montantTva(d.montant, d.tvaPct) };
  const { data, error } = await supabase
    .from("depenses")
    .insert({
      chantier_id: d.cible === "chantier" ? d.cibleId : null,
      operation_id: d.cible === "operation" ? d.cibleId : null,
      lot_id: d.cible === "chantier" ? d.lotId : null,
      libelle: d.libelle,
      montant_ht: ht,
      tva,
      date_depense: d.date,
      statut: d.payee ? "Payé" : "Engagé",
      proposee_par: profil.id,
    })
    .select("id, validation_statut")
    .single();
  if (error || !data) return { ok: false, message: messageErreur(error, "Vous ne pouvez pas proposer de dépense sur ce chantier ou cette opération.") };
  rafraichir();
  const enAttente = data.validation_statut === "En attente";
  return {
    ok: true,
    id: data.id,
    enAttente,
    message: enAttente ? "Dépense proposée : elle attend la validation de la direction." : "Dépense enregistrée.",
  };
}

/** La direction valide ou refuse (une seule validation suffit). */
export async function deciderDepense(id: string, decision: "Validée" | "Refusée", motif?: string | null): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const v = z
    .object({ id: z.uuid(), decision: z.enum(["Validée", "Refusée"]), motif: z.string().trim().max(300).nullish() })
    .safeParse({ id, decision, motif });
  if (!v.success) return { ok: false, message: "Décision illisible." };
  const { error, count } = await supabase
    .from("depenses")
    .update({ validation_statut: decision, motif_refus: decision === "Refusée" ? v.data.motif || null : null }, { count: "exact" })
    .eq("id", id)
    .eq("validation_statut", "En attente");
  if (error) return { ok: false, message: messageErreur(error) };
  if (!count) return { ok: false, message: "Cette dépense a déjà été traitée." };
  rafraichir();
  return { ok: true, message: decision === "Validée" ? "Dépense validée." : "Dépense refusée." };
}

/** Passe une dépense engagée à « Payé ». */
export async function marquerPayee(id: string): Promise<Retour> {
  const { supabase } = await exigerRole(PROPOSANTS);
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Dépense inconnue." };
  const { error, count } = await supabase.from("depenses").update({ statut: "Payé" }, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, message: messageErreur(error, "Modification refusée.") };
  rafraichir();
  return { ok: true, message: "Dépense payée." };
}

// -----------------------------------------------------------------------------
// Factures et encaissements (direction)
// -----------------------------------------------------------------------------

const SchemaFacture = z.object({
  chantierId: z.uuid({ message: "Choisissez le chantier." }),
  type: z.enum(["Acompte", "Situation", "Solde"]),
  montantHt: z.number().positive("Indiquez le montant HT.").max(100_000_000),
  tvaPct: z.number().min(0).max(30),
  emiseLe: z.iso.date(),
  echeance: z.iso.date().nullable(),
});
export type ChampsFacture = z.input<typeof SchemaFacture>;

export async function creerFacture(champs: ChampsFacture): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const v = SchemaFacture.safeParse(champs);
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Saisie incomplète." };
  const f = v.data;
  if (f.echeance && f.echeance < f.emiseLe) return { ok: false, message: "L'échéance précède la date d'émission." };
  const { data, error } = await supabase
    .from("factures")
    .insert({
      chantier_id: f.chantierId,
      type: f.type,
      montant_ht: f.montantHt,
      montant_ttc: Math.round(f.montantHt * (1 + f.tvaPct / 100) * 100) / 100,
      emise_le: f.emiseLe,
      echeance: f.echeance,
      statut: "Émise",
    })
    .select("ref")
    .single();
  if (error || !data) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: `Facture ${data.ref} émise.` };
}

const SchemaEncaissement = z.object({
  factureId: z.uuid(),
  montant: z.number().positive("Indiquez le montant encaissé.").max(100_000_000),
  date: z.iso.date(),
  moyen: z.enum(["Virement", "Chèque", "Carte", "Espèces", "Autre"]),
});
export type ChampsEncaissement = z.input<typeof SchemaEncaissement>;

export async function encaisser(champs: ChampsEncaissement): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const v = SchemaEncaissement.safeParse(champs);
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Saisie incomplète." };
  const { error } = await supabase
    .from("encaissements")
    .insert({ facture_id: v.data.factureId, montant: v.data.montant, date_encaissement: v.data.date, moyen: v.data.moyen });
  if (error) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: "Encaissement enregistré." };
}

export async function annulerFacture(id: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Facture inconnue." };
  const { count: payes } = await supabase.from("encaissements").select("*", { count: "exact", head: true }).eq("facture_id", id).is("archived_at", null);
  if (payes) return { ok: false, message: "Une facture déjà encaissée ne s'annule pas : faites un avoir." };
  const { error, count } = await supabase.from("factures").update({ statut: "Annulée" }, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: "Facture annulée." };
}
