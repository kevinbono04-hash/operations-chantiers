"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Retour } from "@/app/actions/parametres";
import { lireMontant, STATUTS_FINANCEMENT, TYPES_FINANCEMENT } from "@/lib/argent";
import { exigerRole } from "@/lib/session";
import { estUuid } from "@/lib/societes";

// Écritures de la rubrique Argent (phase 7b). La trésorerie est réservée à la direction ;
// le développement prépare le financement des opérations (la base revérifie : RLS).

function rafraichir() {
  revalidatePath("/finances", "layout");
  revalidatePath("/immobilier", "layout");
  revalidatePath("/");
}

const champ = (fd: FormData, cle: string) => String(fd.get(cle) ?? "").trim();
const texteOuNull = (v: string, max: number) => (v === "" ? null : v.slice(0, max));
/** Montant au format français ; illisible → NaN (refusé par le schéma). */
const montantFr = (v: string) => lireMontant(v) ?? Number.NaN;
const jourOuNull = z.union([z.iso.date(), z.literal("").transform(() => null)]);
const uuidOuNull = z.union([z.uuid(), z.literal("").transform(() => null)]);

// -----------------------------------------------------------------------------
// Comptes et soldes
// -----------------------------------------------------------------------------

const SchemaCompte = z.object({
  societe_id: z.uuid({ error: "Choisissez la société." }),
  nom: z.string().min(1, { error: "Nommez le compte." }).max(80),
  banque: z.string().max(80).transform((v) => v || null),
  fin_iban: z
    .string()
    .transform((v) => v.replace(/\s/g, "").toUpperCase().slice(-4))
    .refine((v) => v === "" || /^[0-9A-Z]{1,4}$/.test(v), { error: "Fin d'IBAN : 4 caractères au plus." })
    .transform((v) => v || null),
});

export async function ajouterCompte(_e: Retour | undefined, fd: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const v = SchemaCompte.safeParse({ societe_id: champ(fd, "societe_id"), nom: champ(fd, "nom"), banque: champ(fd, "banque"), fin_iban: champ(fd, "fin_iban") });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Formulaire incomplet." };
  const { error } = await supabase.from("comptes_bancaires").insert({ ...v.data, ordre: 100 });
  if (error) return { ok: false, message: "Ajout refusé." };
  rafraichir();
  return { ok: true, message: "Compte ajouté. Saisissez son solde." };
}

const SchemaSolde = z.object({
  compte_id: z.uuid(),
  montant: z.number({ error: "Indiquez le solde." }).refine((n) => Number.isFinite(n) && Math.abs(n) < 1e12, { error: "Solde illisible." }),
  date_solde: z.iso.date({ error: "Date illisible." }),
  note: z.string().max(300).transform((v) => v || null),
});

/** Nouveau solde daté d'un compte : on garde l'historique (le plus récent fait foi). */
export async function enregistrerSolde(_e: Retour | undefined, fd: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const brut = champ(fd, "montant");
  const v = SchemaSolde.safeParse({
    compte_id: champ(fd, "compte_id"),
    montant: brut === "" ? undefined : montantFr(brut),
    date_solde: champ(fd, "date_solde"),
    note: champ(fd, "note"),
  });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Formulaire incomplet." };
  const { error } = await supabase.from("soldes_bancaires").insert(v.data);
  if (error) return { ok: false, message: "Solde refusé." };
  rafraichir();
  return { ok: true, message: "Solde enregistré." };
}

// -----------------------------------------------------------------------------
// Mouvements prévus
// -----------------------------------------------------------------------------

const SchemaMouvement = z.object({
  societe_id: z.uuid({ error: "Choisissez la société." }),
  sens: z.enum(["Entrée", "Sortie"]),
  libelle: z.string().min(1, { error: "Décrivez le mouvement." }).max(140),
  montant: z.number({ error: "Indiquez le montant." }).positive({ error: "Montant : un nombre positif." }).max(1e11),
  date_prevue: z.iso.date({ error: "Indiquez la date prévue." }),
});

export async function ajouterMouvement(_e: Retour | undefined, fd: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const brut = champ(fd, "montant");
  const v = SchemaMouvement.safeParse({
    societe_id: champ(fd, "societe_id"),
    sens: champ(fd, "sens"),
    libelle: champ(fd, "libelle"),
    montant: brut === "" ? undefined : montantFr(brut),
    date_prevue: champ(fd, "date_prevue"),
  });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Formulaire incomplet." };
  const { error } = await supabase.from("mouvements_prevus").insert(v.data);
  if (error) return { ok: false, message: "Ajout refusé." };
  rafraichir();
  return { ok: true, message: `${v.data.sens} prévue ajoutée.` };
}

/** Un mouvement saisi est fait (il sort de la projection) ou annulé (archivé). */
export async function terminerMouvement(id: string, mode: "realise" | "annule"): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  if (!estUuid(id)) return { ok: false, message: "Mouvement inconnu." };
  const maj = mode === "realise" ? { realise: true } : { archived_at: new Date().toISOString() };
  const { error, count } = await supabase.from("mouvements_prevus").update(maj, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, message: "Modification refusée." };
  rafraichir();
  return { ok: true, message: mode === "realise" ? "Mouvement noté comme fait." : "Mouvement retiré." };
}

// -----------------------------------------------------------------------------
// Financements
// -----------------------------------------------------------------------------

const SchemaFinancement = z
  .object({
    societe_id: uuidOuNull,
    operation_id: uuidOuNull,
    contact_id: uuidOuNull,
    type: z.enum(TYPES_FINANCEMENT, { error: "Choisissez le type de financement." }),
    libelle: z.string().max(140),
    montant: z.number({ error: "Indiquez le montant." }).nonnegative({ error: "Montant : un nombre positif." }).max(1e11),
    taux_annuel_pct: z.number().min(0).max(100, { error: "Taux : entre 0 et 100 %." }).nullable(),
    date_debut: jourOuNull,
    echeance: jourOuNull,
    ordre_remboursement: z.number().int().min(1).max(20).nullable(),
    statut: z.enum(STATUTS_FINANCEMENT),
    notes: z.string().max(2000).transform((v) => v || null),
  })
  .refine((f) => f.societe_id || f.operation_id, { error: "Choisissez la société ou l'opération financée." })
  .refine((f) => !f.date_debut || !f.echeance || f.echeance >= f.date_debut, { error: "L'échéance précède le début." });

/** Crée ou modifie une ligne du registre des financements. */
export async function enregistrerFinancement(_e: Retour | undefined, fd: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const nombre = (cle: string) => {
    const brut = champ(fd, cle);
    return brut === "" ? null : montantFr(brut);
  };
  const type = champ(fd, "type");
  const v = SchemaFinancement.safeParse({
    societe_id: champ(fd, "societe_id"),
    operation_id: champ(fd, "operation_id"),
    contact_id: champ(fd, "contact_id"),
    type,
    libelle: champ(fd, "libelle") || type,
    montant: nombre("montant") ?? undefined,
    taux_annuel_pct: nombre("taux_annuel_pct"),
    date_debut: champ(fd, "date_debut"),
    echeance: champ(fd, "echeance"),
    ordre_remboursement: nombre("ordre_remboursement"),
    statut: champ(fd, "statut") || "À vérifier",
    notes: champ(fd, "notes"),
  });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Formulaire incomplet." };
  const id = champ(fd, "id");
  const donnees = { ...v.data, libelle: texteOuNull(v.data.libelle, 140) ?? v.data.type };
  const { error } = estUuid(id)
    ? await supabase.from("financements").update(donnees).eq("id", id)
    : await supabase.from("financements").insert(donnees);
  if (error) return { ok: false, message: "Enregistrement refusé." };
  rafraichir();
  return { ok: true, message: estUuid(id) ? "Financement mis à jour." : "Financement ajouté." };
}

export async function changerStatutFinancement(id: string, statut: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const v = z.enum(STATUTS_FINANCEMENT).safeParse(statut);
  if (!estUuid(id) || !v.success) return { ok: false, message: "Statut invalide." };
  const { error, count } = await supabase.from("financements").update({ statut: v.data }, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, message: "Modification refusée." };
  rafraichir();
  return { ok: true, message: `Financement : ${v.data.toLowerCase()}.` };
}

/** Remboursé (date du jour par défaut) : la ligne sort de la projection de trésorerie. */
export async function rembourserFinancement(id: string, le: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const jour = z.iso.date().safeParse(le);
  if (!estUuid(id) || !jour.success) return { ok: false, message: "Date invalide." };
  const { error, count } = await supabase.from("financements").update({ rembourse_le: jour.data }, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, message: "Modification refusée." };
  rafraichir();
  return { ok: true, message: "Financement noté comme remboursé." };
}

// -----------------------------------------------------------------------------
// Réel d'une opération (prévu / réel / écart, D-078)
// -----------------------------------------------------------------------------

const montantPositif = z.number().nonnegative({ error: "Montants : des nombres positifs." }).max(1e11).nullable();
const SchemaReel = z.object({
  id: z.uuid(),
  prix_achat_reel: montantPositif,
  frais_notaire_reels: montantPositif,
  revente_reelle: montantPositif,
  frais_vente_reels: montantPositif,
});

export async function enregistrerReel(_e: Retour | undefined, fd: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const nombre = (cle: string) => {
    const brut = champ(fd, cle);
    return brut === "" ? null : montantFr(brut);
  };
  const v = SchemaReel.safeParse({
    id: champ(fd, "id"),
    prix_achat_reel: nombre("prix_achat_reel"),
    frais_notaire_reels: nombre("frais_notaire_reels"),
    revente_reelle: nombre("revente_reelle"),
    frais_vente_reels: nombre("frais_vente_reels"),
  });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Montant illisible." };
  const { id, ...reel } = v.data;
  const { error, count } = await supabase.from("operations").update(reel, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, message: "Enregistrement refusé." };
  rafraichir();
  return { ok: true, message: "Réel enregistré : l'écart est recalculé." };
}
