"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { SITE_URL } from "@/lib/env";
import { ROLES } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { exigerRole } from "@/lib/session";

export type Retour = { ok: boolean; message: string };

const SchemaValeur = z.object({
  cle: z.string().min(1).max(60),
  valeur: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v.replace(",", "."))))
    .refine((v) => v === null || (Number.isFinite(v) && v >= 0), { error: "Saisissez un nombre positif ou laissez vide." }),
});

/** Modifie une règle de gestion. La RLS refuse de toute façon les non-membres de la direction. */
export async function modifierParametre(cle: string, valeur: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const champs = SchemaValeur.safeParse({ cle, valeur });
  if (!champs.success) return { ok: false, message: champs.error.issues[0]?.message ?? "Valeur invalide." };
  const { error, count } = await supabase
    .from("parametres")
    .update({ valeur: champs.data.valeur }, { count: "exact" })
    .eq("cle", champs.data.cle);
  if (error || count === 0) return { ok: false, message: "Enregistrement refusé." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Règle enregistrée." };
}

const SchemaInvitation = z.object({
  email: z.email({ error: "Adresse email invalide." }).trim().toLowerCase(),
  nom: z.string().trim().min(2, { error: "Indiquez le nom." }).max(80),
  role: z.enum(ROLES),
});

/**
 * Invite un membre de l'équipe par email. Seule la direction peut le faire :
 * vérifié ici avant d'utiliser la clé secrète, puis le rôle est écrit côté serveur.
 */
export async function inviterUtilisateur(_etat: Retour | undefined, formData: FormData): Promise<Retour> {
  await exigerRole(["direction"]);
  const champs = SchemaInvitation.safeParse({
    email: formData.get("email"),
    nom: formData.get("nom"),
    role: formData.get("role"),
  });
  if (!champs.success) return { ok: false, message: champs.error.issues[0]?.message ?? "Formulaire incomplet." };
  const { email, nom, role } = champs.data;

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { nom },
    redirectTo: `${SITE_URL}/auth/nouveau-mot-de-passe`,
  });
  if (error || !data.user) {
    return {
      ok: false,
      message:
        error?.code === "email_exists" ? "Un compte existe déjà pour cette adresse." : "L'invitation n'a pas pu être envoyée.",
    };
  }
  await admin.auth.admin.updateUserById(data.user.id, { app_metadata: { role } });
  await admin.from("profiles").update({ role, nom }).eq("id", data.user.id);
  revalidatePath("/parametres");
  return { ok: true, message: `Invitation envoyée à ${email}.` };
}

const SchemaMembre = z.object({
  id: z.uuid(),
  role: z.enum(ROLES),
  actif: z.boolean(),
});

/** Change le rôle ou l'état d'un compte (RLS + garde « proteger_profil » côté base). */
export async function modifierMembre(id: string, role: string, actif: boolean): Promise<Retour> {
  const { supabase, profil } = await exigerRole(["direction"]);
  const champs = SchemaMembre.safeParse({ id, role, actif });
  if (!champs.success) return { ok: false, message: "Valeur invalide." };
  if (champs.data.id === profil.id && (champs.data.role !== "direction" || !champs.data.actif)) {
    return { ok: false, message: "Vous ne pouvez pas retirer vos propres droits de direction." };
  }
  const { error } = await supabase
    .from("profiles")
    .update({ role: champs.data.role, actif: champs.data.actif })
    .eq("id", champs.data.id);
  if (error) return { ok: false, message: "Modification refusée." };
  revalidatePath("/parametres");
  return { ok: true, message: "Compte mis à jour." };
}

const SchemaVille = z.object({
  nom: z.string().trim().min(2, { error: "Indiquez le nom de la ville." }).max(80),
  secteur: z.string().trim().min(2, { error: "Indiquez le secteur." }).max(80),
});

export async function ajouterVille(_etat: Retour | undefined, formData: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const champs = SchemaVille.safeParse({ nom: formData.get("nom"), secteur: formData.get("secteur") });
  if (!champs.success) return { ok: false, message: champs.error.issues[0]?.message ?? "Formulaire incomplet." };
  const { error } = await supabase.from("villes").insert({ ...champs.data, ordre: 1000 });
  if (error) return { ok: false, message: error.code === "23505" ? "Cette ville existe déjà." : "Ajout refusé." };
  revalidatePath("/parametres");
  return { ok: true, message: `${champs.data.nom} ajoutée.` };
}

const SchemaLotType = z.object({ nom: z.string().trim().min(2, { error: "Indiquez le nom du lot." }).max(80) });

/** Lots créés d'office sur chaque nouveau chantier (table lots_types). */
export async function ajouterLotType(_etat: Retour | undefined, formData: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const champs = SchemaLotType.safeParse({ nom: formData.get("nom") });
  if (!champs.success) return { ok: false, message: champs.error.issues[0]?.message ?? "Formulaire incomplet." };
  const { data: dernier } = await supabase.from("lots_types").select("ordre").is("archived_at", null).order("ordre", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from("lots_types").insert({ nom: champs.data.nom, ordre: (dernier?.ordre ?? 0) + 10 });
  if (error) return { ok: false, message: error.code === "23505" ? "Ce lot existe déjà." : "Ajout refusé." };
  revalidatePath("/parametres");
  return { ok: true, message: `Lot « ${champs.data.nom} » ajouté.` };
}

/** Retire un lot type (archivé : les chantiers existants gardent leurs lots). */
export async function retirerLotType(id: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Lot invalide." };
  const { error, count } = await supabase.from("lots_types").update({ archived_at: new Date().toISOString() }, { count: "exact" }).eq("id", id);
  if (error || count === 0) return { ok: false, message: "Retrait refusé." };
  revalidatePath("/parametres");
  return { ok: true, message: "Lot retiré de la liste." };
}

const SchemaModele = z.object({
  id: z.uuid(),
  texte: z.string().trim().min(1, { error: "Le modèle ne peut pas être vide." }).max(8000),
});

/** Modifie le texte d'un modèle (lettre d'offre, en-tête, relances). Direction seulement (RLS). */
export async function modifierModele(id: string, texte: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const champs = SchemaModele.safeParse({ id, texte });
  if (!champs.success) return { ok: false, message: champs.error.issues[0]?.message ?? "Texte invalide." };
  const { error, count } = await supabase.from("modeles_messages").update({ texte: champs.data.texte }, { count: "exact" }).eq("id", champs.data.id);
  if (error || count === 0) return { ok: false, message: "Enregistrement refusé." };
  revalidatePath("/parametres");
  return { ok: true, message: "Modèle enregistré." };
}
