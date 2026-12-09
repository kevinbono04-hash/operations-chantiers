"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Retour } from "@/app/actions/parametres";
import { nomContact, STATUTS_AGENCE, TYPES_CONTACT, TYPES_ECHANGE, trouverDoublon } from "@/lib/contacts";
import { exigerRole } from "@/lib/session";

// Contacts, agences et échanges (CLAUDE.md §4 « Contacts et CRM »). La RLS limite
// l'exécution aux fournisseurs ; les échanges sont réservés à la direction et au développement.


const texte = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((v) => (v ? v : null));
const lire = (f: FormData, cle: string) => {
  const v = f.get(cle);
  return typeof v === "string" ? v : null;
};

function rafraichir() {
  revalidatePath("/contacts", "layout");
  revalidatePath("/immobilier", "layout");
  revalidatePath("/");
}

const SchemaEchange = z.object({
  contact_id: z.uuid({ error: "Choisissez le contact." }),
  type: z.enum(TYPES_ECHANGE, { error: "Choisissez le type d'échange." }),
  resume: texte(2000),
  resultat: texte(300),
  objet_type: z.enum(["operation", "lead", "chantier", "agence", "devis"]).nullable(),
  objet_id: z.uuid().nullable(),
  prochaine_date: z.iso.date().nullable(),
  prochaine_action: texte(200),
});

/**
 * Note un échange (appel, email, WhatsApp, visite, rendez-vous). Pour une agence, la
 * fiche est mise à jour par la base et une relance est planifiée à la date choisie.
 */
export async function noterEchange(_etat: Retour | undefined, formData: FormData): Promise<Retour> {
  const { supabase, profil } = await exigerRole(["direction", "developpement"]);
  const vide = (v: string | null) => (v ? v : null);
  const champs = SchemaEchange.safeParse({
    contact_id: lire(formData, "contact_id"),
    type: lire(formData, "type"),
    resume: lire(formData, "resume"),
    resultat: lire(formData, "resultat"),
    objet_type: vide(lire(formData, "objet_type")),
    objet_id: vide(lire(formData, "objet_id")),
    prochaine_date: vide(lire(formData, "prochaine_date")),
    prochaine_action: lire(formData, "prochaine_action"),
  });
  if (!champs.success) return { ok: false, message: champs.error.issues[0]?.message ?? "Formulaire incomplet." };
  const c = champs.data;
  if (!c.resume && !c.resultat) return { ok: false, message: "Résumez l'échange en quelques mots." };

  const { error } = await supabase.from("interactions").insert({
    contact_id: c.contact_id,
    type: c.type,
    resume: c.resume,
    resultat: c.resultat,
    objet_type: c.objet_type,
    objet_id: c.objet_id,
  });
  if (error) return { ok: false, message: "L'échange n'a pas pu être enregistré." };

  if (c.prochaine_date) {
    const { data: agence } = await supabase.from("agences").select("id").eq("contact_id", c.contact_id).is("archived_at", null).maybeSingle();
    if (agence) {
      await supabase
        .from("agences")
        .update({ prochaine_date: c.prochaine_date, prochaine_action: c.prochaine_action ?? "Relancer l'agence" })
        .eq("id", agence.id);
      await supabase.from("relances").insert({
        objet_type: "agence",
        objet_id: agence.id,
        date_prevue: c.prochaine_date,
        modele: "Relance agence J+3",
        texte: c.prochaine_action,
        responsable_id: profil.id,
      });
    }
  }
  rafraichir();
  return { ok: true, message: c.prochaine_date ? "Échange noté, relance planifiée." : "Échange noté." };
}

const SchemaContact = z.object({
  type: z.enum(TYPES_CONTACT, { error: "Choisissez le type de contact." }),
  societe: texte(120),
  nom: z.string().trim().min(1, { error: "Indiquez le nom." }).max(120),
  prenom: texte(80),
  telephone: texte(40),
  email: z
    .string()
    .trim()
    .max(160)
    .nullable()
    .transform((v) => (v ? v.toLowerCase() : null))
    .refine((v) => v === null || z.email().safeParse(v).success, { error: "Adresse email invalide." }),
  ville: texte(80),
  notes: texte(4000),
});

export type RetourCreation = Retour & { doublon?: { id: string; nom: string } };

/**
 * Crée un contact ; une agence reçoit aussi sa fiche « agence » (statut, relances).
 * Fiche unique : si le téléphone ou l'email existe déjà, on propose d'ouvrir la fiche
 * existante (la création reste possible en cochant « créer quand même »).
 */
export async function creerContact(_etat: RetourCreation | undefined, formData: FormData): Promise<RetourCreation> {
  const { supabase, profil } = await exigerRole(["direction", "developpement", "execution"]);
  const champs = SchemaContact.safeParse(Object.fromEntries(["type", "societe", "nom", "prenom", "telephone", "email", "ville", "notes"].map((k) => [k, lire(formData, k)])));
  if (!champs.success) return { ok: false, message: champs.error.issues[0]?.message ?? "Formulaire incomplet." };
  if (profil.role === "execution" && champs.data.type !== "fournisseur") {
    return { ok: false, message: "L'exécution peut créer des fournisseurs uniquement." };
  }
  if (lire(formData, "forcer") !== "1") {
    const { data: existants } = await supabase.from("contacts").select("id, nom, prenom, telephone, email").is("archived_at", null);
    const doublon = trouverDoublon(existants ?? [], champs.data);
    if (doublon) {
      return {
        ok: false,
        message: `Ce contact existe déjà : ${nomContact(doublon)}. Ouvrez sa fiche plutôt que d'en créer une seconde.`,
        doublon: { id: doublon.id, nom: nomContact(doublon) },
      };
    }
  }
  const { data, error } = await supabase.from("contacts").insert(champs.data).select("id").single();
  if (error || !data) return { ok: false, message: "Le contact n'a pas pu être créé." };
  if (champs.data.type === "agence") {
    await supabase.from("agences").insert({ contact_id: data.id, ville: champs.data.ville, reseau: lire(formData, "reseau") || null, origine: "Saisie manuelle" });
  }
  rafraichir();
  redirect(`/contacts/${data.id}`);
}

const SchemaModifContact = SchemaContact.partial().strict();

export async function modifierContact(id: string, champs: z.input<typeof SchemaModifContact>): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const valide = SchemaModifContact.safeParse(champs);
  if (!z.uuid().safeParse(id).success || !valide.success) return { ok: false, message: valide.error?.issues[0]?.message ?? "Valeur invalide." };
  const { error, count } = await supabase.from("contacts").update(valide.data, { count: "exact" }).eq("id", id);
  if (error || count === 0) return { ok: false, message: "Enregistrement refusé." };
  rafraichir();
  return { ok: true, message: "Contact enregistré." };
}

const SchemaAgence = z
  .object({
    statut: z.enum(STATUTS_AGENCE),
    reseau: texte(80),
    origine: texte(120),
    resultat: texte(300),
    nb_biens_transmis: z.number().int().nonnegative().max(10_000),
    prochaine_action: texte(200),
    prochaine_date: z.iso.date().nullable(),
  })
  .partial()
  .strict();

export async function modifierAgence(id: string, champs: z.input<typeof SchemaAgence>): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const valide = SchemaAgence.safeParse(champs);
  if (!z.uuid().safeParse(id).success || !valide.success) return { ok: false, message: "Valeur invalide." };
  const { error, count } = await supabase.from("agences").update(valide.data, { count: "exact" }).eq("id", id);
  if (error || count === 0) return { ok: false, message: "Enregistrement refusé." };
  rafraichir();
  return { ok: true, message: "Agence enregistrée." };
}

/** RGPD : efface les données personnelles du contact (réservé à la direction, contrôlé en base). */
export async function anonymiserContact(id: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Contact inconnu." };
  const { error } = await supabase.rpc("anonymiser_contact", { p_contact: id });
  if (error) return { ok: false, message: error.code === "42501" ? error.message : "L'anonymisation a échoué." };
  rafraichir();
  return { ok: true, message: "Contact anonymisé : ses données personnelles sont effacées." };
}
