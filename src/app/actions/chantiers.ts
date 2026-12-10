"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Retour } from "@/app/actions/parametres";
import { GRAVITES, METEOS, PRIORITES, STATUTS_CHANTIER, STATUTS_PROBLEME, STATUTS_TACHE } from "@/lib/chantiers";
import { ETIQUETTES } from "@/lib/photos";
import { exigerRole } from "@/lib/session";

// Écritures du module Chantiers. La base revérifie tout : RLS par chantier,
// garde « le terrain ne change que statut, avancement et checklist », règle
// d'acompte, chemins des photos (migration 000013).

const TERRAIN = ["direction", "execution"] as const;
const TOUS_TERRAIN = ["direction", "execution", "sous_traitant"] as const;

export type RetourStatut = Retour & { acompte?: boolean };

function messageErreur(error: { code?: string; message: string } | null, defaut = "Enregistrement refusé."): string {
  if (error && ["42501", "P0001"].includes(error.code ?? "") && /^(Seul|Vous pouvez|Acompte|Fichier)/.test(error.message)) {
    return error.message;
  }
  return defaut;
}

function rafraichir() {
  revalidatePath("/chantiers", "layout");
  revalidatePath("/taches");
  revalidatePath("/");
}

const texte = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((v) => (v ? v : null));
const jour = z.iso.date().nullable();
const montant = z.number().nonnegative().max(1e10).nullable();

function champ(formData: FormData, nom: string): string | null {
  const v = formData.get(nom);
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function nombreChamp(formData: FormData, nom: string): number | null {
  const v = champ(formData, nom);
  if (v === null) return null;
  const n = Number(v.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
}

// -----------------------------------------------------------------------------
// Chantier
// -----------------------------------------------------------------------------

const SchemaNouveauChantier = z.object({
  nom: z.string().trim().min(2, "Donnez un nom au chantier.").max(140),
  adresse: texte(200),
  ville: texte(80),
  budget: montant,
  date_debut: jour,
  date_fin_prevue: jour,
  responsable_id: z.uuid().nullable(),
  lots_types: z.boolean(),
});

export async function creerChantier(_etat: Retour | undefined, formData: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const valide = SchemaNouveauChantier.safeParse({
    nom: champ(formData, "nom") ?? "",
    adresse: champ(formData, "adresse"),
    ville: champ(formData, "ville"),
    budget: nombreChamp(formData, "budget"),
    date_debut: champ(formData, "date_debut"),
    date_fin_prevue: champ(formData, "date_fin_prevue"),
    responsable_id: champ(formData, "responsable_id"),
    lots_types: formData.get("lots_types") === "on",
  });
  if (!valide.success) return { ok: false, message: valide.error.issues[0]?.message ?? "Saisie invalide." };
  const d = valide.data;
  if (d.date_debut && d.date_fin_prevue && d.date_fin_prevue < d.date_debut) {
    return { ok: false, message: "La fin prévue doit suivre le début." };
  }
  const { data: id, error } = await supabase.rpc("creer_chantier", {
    p_nom: d.nom,
    p_adresse: d.adresse ?? undefined,
    p_ville: d.ville ?? undefined,
    p_budget: d.budget ?? undefined,
    p_date_debut: d.date_debut ?? undefined,
    p_date_fin_prevue: d.date_fin_prevue ?? undefined,
    p_responsable: d.responsable_id ?? undefined,
    p_lots_types: d.lots_types,
  });
  if (error || !id) return { ok: false, message: messageErreur(error, "Création refusée.") };
  const { data: ch } = await supabase.from("chantiers").select("ref").eq("id", id).single();
  rafraichir();
  redirect(`/chantiers/${ch?.ref ?? ""}`);
}

const SchemaChantier = z
  .object({
    nom: z.string().trim().min(2).max(140),
    adresse: texte(200),
    ville: texte(80),
    budget: montant,
    devis_ht: montant,
    date_debut: jour,
    date_fin_prevue: jour,
    date_fin_reelle: jour,
    responsable_id: z.uuid().nullable(),
    equipe: z.array(z.uuid()).max(30),
  })
  .partial()
  .strict();

export async function modifierChantier(id: string, champs: z.input<typeof SchemaChantier>): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const valide = SchemaChantier.safeParse(champs);
  if (!z.uuid().safeParse(id).success || !valide.success) return { ok: false, message: "Valeur invalide." };
  const { error, count } = await supabase.from("chantiers").update(valide.data, { count: "exact" }).eq("id", id);
  if (error || count === 0) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: "Chantier enregistré." };
}

/** Changement de statut ; `forcer` lève la règle d'acompte (direction seulement). */
export async function changerStatutChantier(id: string, statut: string, forcer = false): Promise<RetourStatut> {
  const { supabase } = await exigerRole(["direction"]);
  const valide = z.object({ id: z.uuid(), statut: z.enum(STATUTS_CHANTIER) }).safeParse({ id, statut });
  if (!valide.success) return { ok: false, message: "Statut invalide." };
  const maj: { statut: string; demarrage_force?: boolean; date_fin_reelle?: string } = { statut: valide.data.statut };
  if (forcer) maj.demarrage_force = true;
  const { error, count } = await supabase.from("chantiers").update(maj, { count: "exact" }).eq("id", id);
  if (error?.hint === "acompte_insuffisant") return { ok: false, message: error.message, acompte: true };
  if (error || count === 0) return { ok: false, message: messageErreur(error, "Changement de statut refusé.") };
  rafraichir();
  return { ok: true, message: `Statut : ${valide.data.statut}.` };
}

// -----------------------------------------------------------------------------
// Lots
// -----------------------------------------------------------------------------

export async function ajouterLot(chantierId: string, nom: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const valide = z.object({ chantierId: z.uuid(), nom: z.string().trim().min(2).max(80) }).safeParse({ chantierId, nom });
  if (!valide.success) return { ok: false, message: "Nom de lot invalide." };
  const { count: n } = await supabase.from("lots").select("*", { count: "exact", head: true }).eq("chantier_id", chantierId);
  const { error } = await supabase.from("lots").insert({ chantier_id: chantierId, nom: valide.data.nom, ordre: (n ?? 0) + 1 });
  if (error) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: "Lot ajouté." };
}

// -----------------------------------------------------------------------------
// Tâches
// -----------------------------------------------------------------------------

const SchemaChecklist = z.array(z.object({ texte: z.string().trim().min(1).max(200), fait: z.boolean() })).max(40);

const SchemaTache = z
  .object({
    titre: z.string().trim().min(2, "Donnez un titre à la tâche.").max(140),
    description: texte(2000),
    lot_id: z.uuid().nullable(),
    zone: texte(80),
    assigne_profil_id: z.uuid().nullable(),
    assigne_sous_traitant_id: z.uuid().nullable(),
    debut: jour,
    fin: jour,
    depend_de: z.uuid().nullable(),
    priorite: z.enum(PRIORITES),
    statut: z.enum(STATUTS_TACHE),
    checklist: SchemaChecklist,
  })
  .partial()
  .strict();

/** Création (sans id) ou modification complète d'une tâche : direction. */
export async function enregistrerTache(
  chantierId: string,
  champs: z.input<typeof SchemaTache>,
  id?: string,
): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const valide = SchemaTache.safeParse(champs);
  if (!z.uuid().safeParse(chantierId).success || (id && !z.uuid().safeParse(id).success)) {
    return { ok: false, message: "Tâche invalide." };
  }
  if (!valide.success) return { ok: false, message: valide.error.issues[0]?.message ?? "Saisie invalide." };
  const d = valide.data;
  if (d.debut && d.fin && d.fin < d.debut) return { ok: false, message: "La fin doit suivre le début." };
  if (id && d.depend_de === id) return { ok: false, message: "Une tâche ne peut pas dépendre d'elle-même." };

  if (id) {
    const { error, count } = await supabase.from("taches").update(d, { count: "exact" }).eq("id", id).eq("chantier_id", chantierId);
    if (error || count === 0) return { ok: false, message: messageErreur(error) };
  } else {
    if (!d.titre) return { ok: false, message: "Donnez un titre à la tâche." };
    const { count: n } = await supabase.from("taches").select("*", { count: "exact", head: true }).eq("chantier_id", chantierId);
    const { error } = await supabase.from("taches").insert({ ...d, titre: d.titre, chantier_id: chantierId, ordre: (n ?? 0) + 1 });
    if (error) return { ok: false, message: messageErreur(error, "Création refusée.") };
  }
  rafraichir();
  return { ok: true, message: id ? "Tâche enregistrée." : "Tâche créée." };
}

const SchemaTerrain = z
  .object({
    statut: z.enum(STATUTS_TACHE),
    avancement: z.number().int().min(0).max(100),
    checklist: SchemaChecklist,
  })
  .partial()
  .strict();

/** Ce que le terrain peut changer : statut, avancement, cases de la checklist. */
export async function majTache(id: string, champs: z.input<typeof SchemaTerrain>): Promise<Retour> {
  const { supabase } = await exigerRole(TOUS_TERRAIN);
  const valide = SchemaTerrain.safeParse(champs);
  if (!z.uuid().safeParse(id).success || !valide.success) return { ok: false, message: "Valeur invalide." };
  const { error, count } = await supabase.from("taches").update(valide.data, { count: "exact" }).eq("id", id);
  if (error || count === 0) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: valide.data.statut ? `Tâche : ${valide.data.statut}.` : "Tâche mise à jour." };
}

const SchemaChangements = z
  .array(z.object({ id: z.uuid(), debut: z.iso.date(), fin: z.iso.date() }).refine((c) => c.fin >= c.debut))
  .min(1)
  .max(500);

/** Applique un décalage du planning (calculé par src/lib/planning.ts), tout ou rien. */
export async function replanifier(changements: { id: string; debut: string; fin: string }[]): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const valide = SchemaChangements.safeParse(changements);
  if (!valide.success) return { ok: false, message: "Planning invalide." };
  const { error } = await supabase.rpc("replanifier_taches", { p_changements: valide.data });
  if (error) return { ok: false, message: messageErreur(error, "Replanification refusée.") };
  rafraichir();
  const n = valide.data.length;
  return { ok: true, message: n > 1 ? `${n} tâches replanifiées (décalage en cascade).` : "Tâche replanifiée." };
}

// -----------------------------------------------------------------------------
// Journal, problèmes
// -----------------------------------------------------------------------------

const SchemaNote = z.object({
  chantier_id: z.uuid(),
  texte: z.string().trim().min(2, "Écrivez la note.").max(4000),
  meteo: z.enum(METEOS).nullable(),
  presents: texte(300),
});

export async function ajouterNote(_etat: Retour | undefined, formData: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(TERRAIN);
  const valide = SchemaNote.safeParse({
    chantier_id: champ(formData, "chantier_id"),
    texte: champ(formData, "texte") ?? "",
    meteo: champ(formData, "meteo"),
    presents: champ(formData, "presents"),
  });
  if (!valide.success) return { ok: false, message: valide.error.issues[0]?.message ?? "Saisie invalide." };
  const { error } = await supabase.from("journal_chantier").insert(valide.data);
  if (error) return { ok: false, message: messageErreur(error, "Note refusée.") };
  rafraichir();
  return { ok: true, message: "Note ajoutée au journal." };
}

const SchemaProbleme = z.object({
  chantier_id: z.uuid(),
  titre: z.string().trim().min(2, "Décrivez le problème en quelques mots.").max(140),
  description: texte(2000),
  gravite: z.enum(GRAVITES),
  zone: texte(80),
  tache_id: z.uuid().nullable(),
  est_reserve: z.boolean(),
  plan_media_id: z.uuid().nullable(),
  plan_x: z.number().min(0).max(1).nullable(),
  plan_y: z.number().min(0).max(1).nullable(),
});

export async function signalerProbleme(_etat: Retour | undefined, formData: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(TERRAIN);
  const valide = SchemaProbleme.safeParse({
    chantier_id: champ(formData, "chantier_id"),
    titre: champ(formData, "titre") ?? "",
    description: champ(formData, "description"),
    gravite: champ(formData, "gravite") ?? "Moyenne",
    zone: champ(formData, "zone"),
    tache_id: champ(formData, "tache_id"),
    est_reserve: formData.get("est_reserve") === "on",
    plan_media_id: champ(formData, "plan_media_id"),
    plan_x: champ(formData, "plan_x") === null ? null : Number(champ(formData, "plan_x")),
    plan_y: champ(formData, "plan_y") === null ? null : Number(champ(formData, "plan_y")),
  });
  if (!valide.success) return { ok: false, message: valide.error.issues[0]?.message ?? "Saisie invalide." };
  const { error } = await supabase.from("problemes").insert(valide.data);
  if (error) return { ok: false, message: messageErreur(error, "Signalement refusé.") };
  rafraichir();
  return { ok: true, message: valide.data.est_reserve ? "Réserve enregistrée." : "Problème signalé." };
}

export async function changerStatutProbleme(id: string, statut: string): Promise<Retour> {
  const { supabase } = await exigerRole(TERRAIN);
  const valide = z.object({ id: z.uuid(), statut: z.enum(STATUTS_PROBLEME) }).safeParse({ id, statut });
  if (!valide.success) return { ok: false, message: "Statut invalide." };
  const resolu_le = valide.data.statut === "Résolu" ? new Date().toISOString() : null;
  const { error, count } = await supabase
    .from("problemes")
    .update({ statut: valide.data.statut, resolu_le }, { count: "exact" })
    .eq("id", id);
  if (error || count === 0) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: valide.data.statut === "Résolu" ? "Problème résolu." : `Problème : ${valide.data.statut}.` };
}

// -----------------------------------------------------------------------------
// Photos (l'envoi du fichier se fait depuis le téléphone, directement vers le
// stockage ; ici, seulement les informations de la photo)
// -----------------------------------------------------------------------------

const SchemaPhoto = z
  .object({
    legende: texte(300),
    etiquette: z.enum(ETIQUETTES).nullable(),
    zone: texte(80),
    lot_id: z.uuid().nullable(),
    // Version annotée : un nouveau fichier dans le dossier du chantier (vérifié en base).
    annotation_path: z.string().regex(/^chantiers\/[0-9a-f-]{36}\/[\w.-]+\.jpg$/),
  })
  .partial()
  .strict();

export async function modifierPhoto(id: string, champs: z.input<typeof SchemaPhoto>): Promise<Retour> {
  const { supabase } = await exigerRole(TOUS_TERRAIN);
  const valide = SchemaPhoto.safeParse(champs);
  if (!z.uuid().safeParse(id).success || !valide.success) return { ok: false, message: "Valeur invalide." };
  const { error, count } = await supabase.from("medias").update(valide.data, { count: "exact" }).eq("id", id);
  if (error || count === 0) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: "Photo mise à jour." };
}
