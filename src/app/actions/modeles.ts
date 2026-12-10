"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Retour } from "@/app/actions/parametres";
import { lireMontant } from "@/lib/argent";
import { FORMULES_CLUB } from "@/lib/calculs/spv";
import { aujourdhuiParis } from "@/lib/format";
import { exigerRole } from "@/lib/session";
import { estUuid } from "@/lib/societes";

// Écritures des modèles d'opération (phase 7e) : SPV investisseurs et accompagnement Club.
// Direction et développement ; la base revérifie (RLS).

const champ = (fd: FormData, cle: string) => String(fd.get(cle) ?? "").trim();
const nombreOuNull = (fd: FormData, cle: string) => {
  const brut = champ(fd, cle);
  return brut === "" ? null : (lireMontant(brut) ?? Number.NaN);
};
const jourOuNull = z.union([z.iso.date(), z.literal("").transform(() => null)]);
const uuidOuNull = z.union([z.uuid(), z.literal("").transform(() => null)]);
const pct = z.number({ error: "Pourcentage illisible." }).min(0, { error: "Entre 0 et 100 %." }).max(100, { error: "Entre 0 et 100 %." });

function rafraichir() {
  revalidatePath("/immobilier", "layout");
}

// -----------------------------------------------------------------------------
// SPV investisseurs
// -----------------------------------------------------------------------------

export async function enregistrerReglesSpv(_e: Retour | undefined, fd: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const v = z
    .object({ id: z.uuid(), spv_rendement_prioritaire_pct: pct, spv_part_surplus_investisseurs_pct: pct })
    .safeParse({
      id: champ(fd, "operation_id"),
      spv_rendement_prioritaire_pct: nombreOuNull(fd, "spv_rendement_prioritaire_pct") ?? 0,
      spv_part_surplus_investisseurs_pct: nombreOuNull(fd, "spv_part_surplus_investisseurs_pct") ?? 0,
    });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Formulaire incomplet." };
  const { id, ...regles } = v.data;
  const { error, count } = await supabase.from("operations").update(regles, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, message: "Modification refusée." };
  rafraichir();
  return { ok: true, message: "Règles de partage enregistrées." };
}

const SchemaApport = z.object({
  operation_id: z.uuid(),
  contact_id: uuidOuNull,
  montant: z.number({ error: "Montant illisible." }).positive({ error: "Indiquez le montant apporté." }).lt(1e11),
  verse_le: jourOuNull,
});

export async function ajouterApportSpv(_e: Retour | undefined, fd: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const v = SchemaApport.safeParse({
    operation_id: champ(fd, "operation_id"),
    contact_id: champ(fd, "contact_id"),
    montant: nombreOuNull(fd, "montant") ?? 0,
    verse_le: champ(fd, "verse_le"),
  });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Formulaire incomplet." };
  const { error } = await supabase.from("spv_apports").insert(v.data);
  if (error) return { ok: false, message: "Enregistrement refusé." };
  rafraichir();
  return { ok: true, message: "Apport ajouté : la répartition est recalculée." };
}

export async function retirerApportSpv(id: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  if (!estUuid(id)) return { ok: false, message: "Apport introuvable." };
  const { error, count } = await supabase.from("spv_apports").update({ archived_at: new Date().toISOString() }, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, message: "Modification refusée." };
  rafraichir();
  return { ok: true, message: "Apport retiré." };
}

// -----------------------------------------------------------------------------
// Accompagnement Club
// -----------------------------------------------------------------------------

export async function enregistrerAccompagnement(_e: Retour | undefined, fd: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const v = z
    .object({
      operation_id: z.uuid(),
      membre_id: uuidOuNull,
      formule: z.enum(FORMULES_CLUB),
      honoraires: z.number({ error: "Montant illisible." }).min(0).lt(1e11).nullable(),
      pourcentage: pct.nullable(),
      notes: z.string().max(2000).transform((t) => t || null),
    })
    .safeParse({
      operation_id: champ(fd, "operation_id"),
      membre_id: champ(fd, "membre_id"),
      formule: champ(fd, "formule"),
      honoraires: nombreOuNull(fd, "honoraires"),
      pourcentage: nombreOuNull(fd, "pourcentage"),
      notes: champ(fd, "notes"),
    });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Formulaire incomplet." };
  const { error } = await supabase.from("accompagnements_club").upsert(v.data, { onConflict: "operation_id" });
  if (error) return { ok: false, message: "Enregistrement refusé." };
  rafraichir();
  return { ok: true, message: "Accompagnement enregistré." };
}

export async function changerStatutEtape(id: string, statut: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const v = z.enum(["À faire", "En cours", "Faite"]).safeParse(statut);
  if (!estUuid(id) || !v.success) return { ok: false, message: "Statut invalide." };
  const { data, error } = await supabase
    .from("etapes_club")
    .update({ statut: v.data, faite_le: v.data === "Faite" ? aujourdhuiParis() : null })
    .eq("id", id)
    .select("nom")
    .maybeSingle();
  if (error || !data) return { ok: false, message: "Modification refusée." };
  rafraichir();
  return { ok: true, message: `${data.nom} : ${v.data.toLowerCase()}.` };
}
