"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Retour } from "@/app/actions/parametres";
import { lireMontant } from "@/lib/argent";
import { nomContact } from "@/lib/contacts";
import { NIVEAUX_ENGAGEMENT } from "@/lib/partenaires";
import { exigerRole } from "@/lib/session";
import { estUuid } from "@/lib/societes";

// Écritures de la rubrique Partenaires (phase 7c) : engagements des investisseurs
// (direction et développement) et conformité des sous-traitants (direction).

const champ = (fd: FormData, cle: string) => String(fd.get(cle) ?? "").trim();
const jourOuNull = z.union([z.iso.date(), z.literal("").transform(() => null)]);
const uuidOuNull = z.union([z.uuid(), z.literal("").transform(() => null)]);
const texteOuNull = (max: number) => z.string().max(max).transform((v) => v || null);

function rafraichir() {
  revalidatePath("/contacts", "layout");
  revalidatePath("/sous-traitants");
  revalidatePath("/finances", "layout");
  revalidatePath("/immobilier", "layout");
  revalidatePath("/");
}

// -----------------------------------------------------------------------------
// Engagements des investisseurs
// -----------------------------------------------------------------------------

const SchemaEngagement = z.object({
  contact_id: z.uuid({ error: "Choisissez l'investisseur." }),
  societe_id: uuidOuNull,
  operation_id: uuidOuNull,
  montant: z.number({ error: "Montant illisible." }).positive({ error: "Indiquez le montant évoqué." }).lt(1e11),
  taux_annuel_pct: z.number({ error: "Taux illisible." }).min(0).max(100).nullable(),
  niveau: z.enum(NIVEAUX_ENGAGEMENT),
  prochaine_etape: texteOuNull(140),
  prochaine_date: jourOuNull,
  notes: texteOuNull(2000),
});

export async function enregistrerEngagement(_e: Retour | undefined, fd: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const nombre = (cle: string) => {
    const brut = champ(fd, cle);
    return brut === "" ? null : (lireMontant(brut) ?? Number.NaN);
  };
  const v = SchemaEngagement.safeParse({
    contact_id: champ(fd, "contact_id"),
    societe_id: champ(fd, "societe_id"),
    operation_id: champ(fd, "operation_id"),
    montant: nombre("montant") ?? 0,
    taux_annuel_pct: nombre("taux_annuel_pct"),
    niveau: champ(fd, "niveau") || "Intention",
    prochaine_etape: champ(fd, "prochaine_etape"),
    prochaine_date: champ(fd, "prochaine_date"),
    notes: champ(fd, "notes"),
  });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Formulaire incomplet." };
  const donnees = { ...v.data };
  // La société suit l'opération (la base le fait aussi à la création).
  if (donnees.operation_id && !donnees.societe_id) {
    const { data: op } = await supabase.from("operations").select("societe_id").eq("id", donnees.operation_id).maybeSingle();
    donnees.societe_id = op?.societe_id ?? null;
  }
  const id = champ(fd, "id");
  const { data, error } = estUuid(id)
    ? await supabase.from("engagements_investisseurs").update(donnees).eq("id", id).select("id").maybeSingle()
    : await supabase.from("engagements_investisseurs").insert(donnees).select("id").maybeSingle();
  if (error || !data) return { ok: false, message: "Enregistrement refusé." };
  const suite = donnees.niveau === "Contrat signé" ? await creerFinancementSigne(data.id) : "";
  rafraichir();
  return { ok: true, message: (estUuid(id) ? "Engagement mis à jour." : "Engagement ajouté.") + suite };
}

export async function changerNiveauEngagement(id: string, niveau: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const v = z.enum(NIVEAUX_ENGAGEMENT).safeParse(niveau);
  if (!estUuid(id) || !v.success) return { ok: false, message: "Niveau invalide." };
  const { error, count } = await supabase.from("engagements_investisseurs").update({ niveau: v.data }, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, message: "Modification refusée." };
  const suite = v.data === "Contrat signé" ? await creerFinancementSigne(id) : "";
  rafraichir();
  return { ok: true, message: `Engagement : ${v.data.toLowerCase()}.${suite}` };
}

/**
 * Un contrat signé sur une opération devient un financement « Signé » dans l'onglet
 * Financement de la fiche (une seule fois : le lien est gardé sur l'engagement).
 */
async function creerFinancementSigne(id: string): Promise<string> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const { data: e } = await supabase
    .from("engagements_investisseurs")
    .select("id, contact_id, operation_id, montant, taux_annuel_pct, financement_id, notes, contacts(societe, prenom, nom), operations(ref)")
    .eq("id", id)
    .maybeSingle();
  if (!e?.operation_id || e.financement_id) return "";
  const nom = e.contacts ? (e.contacts.societe ?? nomContact(e.contacts)) : "l'investisseur";
  const { data: f, error } = await supabase
    .from("financements")
    .insert({
      operation_id: e.operation_id,
      contact_id: e.contact_id,
      type: "Prêt investisseur",
      libelle: `Engagement de ${nom}`.slice(0, 140),
      montant: e.montant,
      taux_annuel_pct: e.taux_annuel_pct,
      statut: "Signé",
      notes: e.notes,
    })
    .select("id")
    .single();
  if (error || !f) return " Le financement n'a pas pu être créé : ajoutez-le dans l'onglet Financement.";
  await supabase.from("engagements_investisseurs").update({ financement_id: f.id }).eq("id", id);
  return ` Financement ajouté à ${e.operations?.ref ?? "l'opération"}.`;
}

// -----------------------------------------------------------------------------
// Conformité des sous-traitants (direction)
// -----------------------------------------------------------------------------

const SchemaConformite = z.object({
  kbis_recu: z.boolean(),
  kbis_expire_le: jourOuNull,
  rc_pro_expire_le: jourOuNull,
  assurance_decennale: z.boolean(),
  assurance_expire_le: jourOuNull,
  urssaf_expire_le: jourOuNull,
});

export async function enregistrerConformite(_e: Retour | undefined, fd: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const id = champ(fd, "id");
  const v = SchemaConformite.safeParse({
    kbis_recu: fd.get("kbis_recu") === "on",
    kbis_expire_le: champ(fd, "kbis_expire_le"),
    rc_pro_expire_le: champ(fd, "rc_pro_expire_le"),
    assurance_decennale: fd.get("assurance_decennale") === "on",
    assurance_expire_le: champ(fd, "assurance_expire_le"),
    urssaf_expire_le: champ(fd, "urssaf_expire_le"),
  });
  if (!estUuid(id) || !v.success) return { ok: false, message: v.error?.issues[0]?.message ?? "Formulaire incomplet." };
  const { error, count } = await supabase.from("sous_traitants").update(v.data, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, message: "Modification refusée." };
  rafraichir();
  return { ok: true, message: "Conformité mise à jour." };
}
