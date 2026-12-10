"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigerProfil, exigerRole } from "@/lib/session";
import { ACTIVITES_SOCIETE, COOKIE_SOCIETE, COULEURS_SOCIETE, estUuid, STATUTS_SOCIETE } from "@/lib/societes";

export type Retour = { ok: boolean; message: string };

/** Sélecteur du haut de l'écran : garde la société choisie (vide : toutes les sociétés). */
export async function choisirSociete(id: string): Promise<Retour> {
  await exigerProfil();
  const magasin = await cookies();
  if (estUuid(id)) {
    magasin.set(COOKIE_SOCIETE, id, { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 60 * 24 * 365 });
  } else {
    magasin.delete(COOKIE_SOCIETE);
  }
  revalidatePath("/", "layout");
  return { ok: true, message: estUuid(id) ? "Société choisie." : "Toutes les sociétés." };
}

const texte = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

const SchemaSociete = z.object({
  nom: z.string().trim().min(2, { error: "Indiquez le nom de la société." }).max(120),
  nom_court: texte(30),
  activite: z.enum(ACTIVITES_SOCIETE),
  couleur: z.enum(COULEURS_SOCIETE),
  statut: z.enum(STATUTS_SOCIETE),
  forme_juridique: texte(60),
  associes: texte(300),
  siret: texte(30),
  rcs: texte(80),
  capital_social: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v.replace(/\s/g, "").replace(",", "."))))
    .refine((v) => v === null || (Number.isFinite(v) && v >= 0), { error: "Capital : un nombre positif." }),
  tva_intracom: texte(30),
  adresse: texte(300),
  regime_tva: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.enum(["marge", "prix_total", "aucune"]).nullable()),
  assurance_decennale: texte(200),
  conditions_paiement: texte(300),
  notes: texte(2000),
});

function lire(formData: FormData) {
  const champ = (cle: string) => String(formData.get(cle) ?? "");
  return SchemaSociete.safeParse(Object.fromEntries(Object.keys(SchemaSociete.shape).map((c) => [c, champ(c)])));
}

/** Crée ou modifie une société (direction). Les mentions servent aux en-têtes des PDF. */
export async function enregistrerSociete(_etat: Retour | undefined, formData: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const champs = lire(formData);
  if (!champs.success) return { ok: false, message: champs.error.issues[0]?.message ?? "Formulaire incomplet." };
  const id = String(formData.get("id") ?? "");
  const requete = estUuid(id)
    ? supabase.from("societes").update(champs.data).eq("id", id)
    : supabase.from("societes").insert({ ...champs.data, ordre: 100 });
  const { error } = await requete;
  if (error) {
    return { ok: false, message: error.code === "23505" ? "Une société porte déjà ce nom." : "Enregistrement refusé." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: estUuid(id) ? "Société mise à jour." : "Société ajoutée." };
}

/** Rattache une opération, un chantier, une dépense ou une facture à une autre société. */
export async function changerSociete(
  table: "operations" | "chantiers" | "depenses" | "factures",
  id: string,
  societeId: string,
): Promise<Retour> {
  const { supabase } = await exigerProfil();
  if (!estUuid(id) || !(societeId === "" || estUuid(societeId))) return { ok: false, message: "Choix invalide." };
  const { error, count } = await supabase
    .from(table)
    .update({ societe_id: societeId || null }, { count: "exact" })
    .eq("id", id);
  if (error || count === 0) return { ok: false, message: "Modification refusée." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Société mise à jour." };
}
