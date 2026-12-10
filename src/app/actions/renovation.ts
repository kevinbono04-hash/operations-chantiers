"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Retour } from "@/app/actions/parametres";
import { lireParametres } from "@/lib/parametres";
import { CONCLUSIONS_VISITE, ETAPES_LEAD, RISQUES, SEGMENTS } from "@/lib/renovation";
import { exigerRole } from "@/lib/session";

// Écritures de la rénovation : leads, visite technique, devis, bibliothèque de prix.
// La base revérifie tout (RLS, cycle de vie du devis, lignes figées après envoi,
// lead signé → chantier créé par private.chantier_depuis_lead).

const COMMERCE = ["direction", "developpement"] as const;
export type RetourRef = Retour & { id?: string; ref?: string };

function messageErreur(error: { code?: string; message: string } | null, defaut = "Enregistrement refusé."): string {
  if (error && ["42501", "23514", "P0001"].includes(error.code ?? "") && /^(Seule|Le |Un |Une |Ajoutez|Devis)/.test(error.message)) {
    return error.message;
  }
  return defaut;
}

function rafraichir() {
  revalidatePath("/", "layout");
}

const montant = z.number().min(0).max(100_000_000).nullable();
const texte = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null)
    .nullable();

// ---------------------------------------------------------------------------
// Leads
// ---------------------------------------------------------------------------

const SchemaLead = z
  .object({
    besoin: z.string().trim().min(3, "Décrivez le besoin en quelques mots.").max(300),
    segment: z.enum(SEGMENTS).nullable(),
    clientId: z.uuid().nullable(),
    adresse: texte(200),
    ville: texte(100),
    budgetMin: montant,
    budgetMax: montant,
    dateVisitePrevue: z.iso.datetime({ offset: true }).nullable(),
    prochaineAction: texte(200),
    echeance: z.iso.date().nullable(),
    responsableId: z.uuid().nullable(),
  })
  .refine((l) => l.budgetMin === null || l.budgetMax === null || l.budgetMax >= l.budgetMin, {
    message: "Le budget maximum doit être supérieur ou égal au minimum.",
  });
export type ChampsLead = z.input<typeof SchemaLead>;

function colonnesLead(l: z.output<typeof SchemaLead>) {
  return {
    besoin: l.besoin,
    segment: l.segment,
    client_id: l.clientId,
    adresse: l.adresse,
    ville: l.ville,
    budget_estime: l.budgetMin,
    budget_estime_max: l.budgetMax,
    date_visite_prevue: l.dateVisitePrevue,
    prochaine_action: l.prochaineAction,
    echeance: l.echeance,
    responsable_id: l.responsableId,
  };
}

export async function creerLead(champs: ChampsLead): Promise<RetourRef> {
  const { supabase } = await exigerRole(COMMERCE);
  const v = SchemaLead.safeParse(champs);
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Saisie incomplète." };
  const etape = v.data.dateVisitePrevue ? "Visite planifiée" : "Nouveau";
  const { data, error } = await supabase
    .from("leads_renovation")
    .insert({ ...colonnesLead(v.data), etape })
    .select("id, ref")
    .single();
  if (error || !data) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, id: data.id, ref: data.ref ?? undefined, message: `Lead ${data.ref} créé.` };
}

export async function modifierLead(id: string, champs: ChampsLead): Promise<Retour> {
  const { supabase } = await exigerRole(COMMERCE);
  const v = SchemaLead.safeParse(champs);
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Saisie incomplète." };
  const { error } = await supabase.from("leads_renovation").update(colonnesLead(v.data)).eq("id", id);
  if (error) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: "Lead enregistré." };
}

const SchemaEstimation = z.object({
  materiaux: montant,
  mainOeuvre: montant,
  sousTraitance: montant,
  autresCouts: montant,
  devisHt: montant,
  probabilite: z.number().int().min(0).max(100).nullable(),
});

/** Estimation à la main (avant le devis détaillé) et probabilité de signature. */
export async function modifierEstimation(id: string, champs: z.input<typeof SchemaEstimation>): Promise<Retour> {
  const { supabase } = await exigerRole(COMMERCE);
  const v = SchemaEstimation.safeParse(champs);
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Saisie incomplète." };
  const e = v.data;
  const { error } = await supabase
    .from("leads_renovation")
    .update({
      materiaux: e.materiaux,
      main_oeuvre: e.mainOeuvre,
      sous_traitance: e.sousTraitance,
      autres_couts: e.autresCouts,
      devis_ht: e.devisHt,
      probabilite: e.probabilite,
    })
    .eq("id", id);
  if (error) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: "Estimation enregistrée." };
}

/** Change l'étape d'un lead ; « Perdu » demande un motif, « Signé » crée le chantier (en base). */
export async function changerEtapeLead(id: string, etape: string, motif?: string | null): Promise<RetourRef> {
  const { supabase } = await exigerRole(COMMERCE);
  if (!(ETAPES_LEAD as readonly string[]).includes(etape)) return { ok: false, message: "Étape inconnue." };
  const motifPerte = motif?.trim() || null;
  if (etape === "Perdu" && !motifPerte) return { ok: false, message: "Indiquez pourquoi le lead est perdu." };
  const { error } = await supabase
    .from("leads_renovation")
    .update({ etape, ...(etape === "Perdu" ? { motif_perte: motifPerte } : {}) })
    .eq("id", id);
  if (error) return { ok: false, message: messageErreur(error) };
  rafraichir();
  if (etape === "Signé") {
    const { data } = await supabase.from("chantiers").select("ref").eq("lead_id", id).is("archived_at", null).maybeSingle();
    if (data?.ref) return { ok: true, ref: data.ref, message: `Lead signé : chantier ${data.ref} créé.` };
  }
  return { ok: true, message: `Étape : ${etape}.` };
}

// ---------------------------------------------------------------------------
// Visite technique
// ---------------------------------------------------------------------------
export async function demarrerVisite(leadId: string): Promise<RetourRef> {
  const { supabase, profil } = await exigerRole(COMMERCE);
  const existante = await supabase.from("visites_techniques").select("id").eq("lead_id", leadId).is("archived_at", null).maybeSingle();
  if (existante.data) return { ok: true, id: existante.data.id, message: "Visite reprise." };
  const { data, error } = await supabase
    .from("visites_techniques")
    .insert({ lead_id: leadId, realisee_par: profil.id })
    .select("id")
    .single();
  if (error || !data) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, id: data.id, message: "Visite commencée." };
}

const SchemaPoint = z.object({
  reponse: texte(1000),
  risque: z.enum(RISQUES).nullable(),
  action: texte(500),
});

/** Enregistrement automatique d'un point de visite (sans rafraîchir toute la page). */
export async function majPointVisite(id: string, champs: z.input<typeof SchemaPoint>): Promise<Retour> {
  const { supabase } = await exigerRole(COMMERCE);
  const v = SchemaPoint.safeParse(champs);
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Saisie incomplète." };
  const { error } = await supabase.from("lignes_visite").update(v.data).eq("id", id);
  if (error) return { ok: false, message: messageErreur(error) };
  return { ok: true, message: "Enregistré." };
}

export async function conclureVisite(id: string, conclusion: string, synthese: string): Promise<Retour> {
  const { supabase } = await exigerRole(COMMERCE);
  if (!(CONCLUSIONS_VISITE as readonly string[]).includes(conclusion)) return { ok: false, message: "Choisissez la suite à donner." };
  const texteSynthese = synthese.trim().slice(0, 3000) || null;
  const { error } = await supabase.from("visites_techniques").update({ conclusion, synthese: texteSynthese }).eq("id", id);
  if (error) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return {
    ok: true,
    message: conclusion === "Refus" ? "Visite conclue : pas de devis." : "Visite conclue : le compte à rebours du devis démarre.",
  };
}

// ---------------------------------------------------------------------------
// Devis et avenants
// ---------------------------------------------------------------------------
export async function creerDevis(leadId: string): Promise<RetourRef> {
  const { supabase } = await exigerRole(COMMERCE);
  const [lead, p] = await Promise.all([
    supabase.from("leads_renovation").select("besoin").eq("id", leadId).maybeSingle(),
    lireParametres(),
  ]);
  if (!lead.data) return { ok: false, message: "Lead introuvable." };
  const acompte = p.valeur("acompte_min") ?? 30;
  const { data, error } = await supabase
    .from("devis")
    .insert({
      lead_id: leadId,
      objet: lead.data.besoin,
      acompte_pct: acompte,
      conditions_paiement: `${acompte} % à la commande, solde à la réception`,
    })
    .select("id, ref")
    .single();
  if (error || !data) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, id: data.id, ref: data.ref ?? undefined, message: `Devis ${data.ref} créé.` };
}

/** Avenant sur un chantier : accepté, il augmente le budget et le montant du devis du chantier. */
export async function creerAvenant(chantierId: string): Promise<RetourRef> {
  const { supabase } = await exigerRole(["direction"]);
  const [chantier, initial] = await Promise.all([
    supabase.from("chantiers").select("lead_id").eq("id", chantierId).maybeSingle(),
    supabase.from("devis").select("tva_taux").eq("chantier_id", chantierId).eq("type", "Devis").eq("statut", "Accepté").maybeSingle(),
  ]);
  if (!chantier.data) return { ok: false, message: "Chantier introuvable." };
  const { count } = await supabase.from("devis").select("*", { count: "exact", head: true }).eq("chantier_id", chantierId).eq("type", "Avenant");
  const { data, error } = await supabase
    .from("devis")
    .insert({
      type: "Avenant",
      chantier_id: chantierId,
      lead_id: chantier.data.lead_id,
      version: (count ?? 0) + 1,
      objet: `Avenant n° ${(count ?? 0) + 1}`,
      acompte_pct: 0,
      conditions_paiement: "Facturé avec la prochaine situation",
      ...(initial.data ? { tva_taux: initial.data.tva_taux } : {}),
    })
    .select("id, ref")
    .single();
  if (error || !data) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, id: data.id, ref: data.ref ?? undefined, message: `Avenant ${data.ref} créé.` };
}

const SchemaLigne = z.object({
  id: z.uuid().nullable(),
  lot: texte(80),
  designation: z.string().trim().min(1, "Chaque ligne a besoin d'une désignation.").max(300),
  quantite: z.number().positive("La quantité doit être positive.").max(1_000_000),
  unite: z.string().trim().min(1).max(20),
  prixUnitaireHt: z.number().min(0).max(10_000_000),
  coutUnitaire: z.number().min(0).max(10_000_000).nullable(),
});
const SchemaDevis = z.object({
  objet: texte(200),
  dateDevis: z.iso.date(),
  tvaTaux: z.number().min(0).max(30),
  acomptePct: z.number().min(0).max(100).nullable(),
  conditionsPaiement: texte(300),
  lignes: z.array(SchemaLigne).max(300),
});
export type ChampsDevis = z.input<typeof SchemaDevis>;
export type LigneDevisSaisie = z.input<typeof SchemaLigne>;

/** Enregistre l'en-tête et toutes les lignes d'un devis en brouillon (les lignes retirées sont archivées). */
export async function enregistrerDevis(id: string, champs: ChampsDevis): Promise<Retour> {
  const { supabase } = await exigerRole(COMMERCE);
  const v = SchemaDevis.safeParse(champs);
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Saisie incomplète." };
  const d = v.data;
  const { data: devis } = await supabase.from("devis").select("statut").eq("id", id).maybeSingle();
  if (!devis) return { ok: false, message: "Devis introuvable." };
  if (devis.statut !== "Brouillon") return { ok: false, message: "Un devis envoyé ne se modifie plus : créez une nouvelle version." };

  const enTete = await supabase
    .from("devis")
    .update({ objet: d.objet, date_devis: d.dateDevis, tva_taux: d.tvaTaux, acompte_pct: d.acomptePct, conditions_paiement: d.conditionsPaiement })
    .eq("id", id);
  if (enTete.error) return { ok: false, message: messageErreur(enTete.error) };

  const { data: existantes } = await supabase.from("lignes_devis").select("id").eq("devis_id", id).is("archived_at", null);
  const gardees = new Set(d.lignes.map((l) => l.id).filter(Boolean));
  const retirees = (existantes ?? []).map((l) => l.id).filter((x) => !gardees.has(x));
  if (retirees.length) {
    const r = await supabase.from("lignes_devis").update({ archived_at: new Date().toISOString() }).in("id", retirees);
    if (r.error) return { ok: false, message: messageErreur(r.error) };
  }
  for (const [i, l] of d.lignes.entries()) {
    const ligne = {
      ordre: i + 1,
      lot: l.lot,
      designation: l.designation,
      quantite: l.quantite,
      unite: l.unite,
      prix_unitaire_ht: l.prixUnitaireHt,
      cout_unitaire: l.coutUnitaire,
    };
    const r = l.id
      ? await supabase.from("lignes_devis").update(ligne).eq("id", l.id).eq("devis_id", id)
      : await supabase.from("lignes_devis").insert({ ...ligne, devis_id: id });
    if (r.error) return { ok: false, message: messageErreur(r.error) };
  }
  rafraichir();
  return { ok: true, message: "Devis enregistré." };
}

/** Envoyé, accepté ou refusé. L'alerte de marge est confirmée à l'écran avant l'envoi. */
export async function changerStatutDevis(id: string, statut: "Envoyé" | "Accepté" | "Refusé"): Promise<RetourRef> {
  const { supabase } = await exigerRole(COMMERCE);
  const { data, error } = await supabase.from("devis").update({ statut }).eq("id", id).select("type, lead_id, chantier_id").single();
  if (error || !data) return { ok: false, message: messageErreur(error) };
  rafraichir();
  if (statut === "Accepté" && data.type === "Devis" && data.lead_id) {
    const { data: ch } = await supabase.from("chantiers").select("ref").eq("lead_id", data.lead_id).is("archived_at", null).maybeSingle();
    if (ch?.ref) return { ok: true, ref: ch.ref, message: `Devis accepté : chantier ${ch.ref} créé.` };
  }
  if (statut === "Accepté" && data.type === "Avenant") return { ok: true, message: "Avenant accepté : budget du chantier mis à jour." };
  return { ok: true, message: statut === "Envoyé" ? "Devis marqué comme envoyé." : `Devis ${statut.toLowerCase()}.` };
}

export async function nouvelleVersionDevis(id: string): Promise<RetourRef> {
  const { supabase } = await exigerRole(COMMERCE);
  const { data, error } = await supabase.rpc("nouvelle_version_devis", { p_devis: id });
  if (error || !data) return { ok: false, message: messageErreur(error) };
  const { data: d } = await supabase.from("devis").select("ref").eq("id", data).single();
  rafraichir();
  return { ok: true, id: data, ref: d?.ref ?? undefined, message: `Nouvelle version ${d?.ref ?? ""} créée.` };
}

// ---------------------------------------------------------------------------
// Bibliothèque de prix
// ---------------------------------------------------------------------------
const SchemaPrix = z.object({
  lot: z.string().trim().min(1, "Indiquez le lot.").max(80),
  designation: z.string().trim().min(2, "Indiquez la désignation.").max(300),
  unite: z.string().trim().min(1).max(20),
  coutUnitaire: z.number().min(0).max(10_000_000).nullable(),
  prixVenteHt: z.number().min(0).max(10_000_000).nullable(),
});
export type ChampsPrix = z.input<typeof SchemaPrix>;

export async function enregistrerPrix(id: string | null, champs: ChampsPrix): Promise<Retour> {
  const { supabase } = await exigerRole(COMMERCE);
  const v = SchemaPrix.safeParse(champs);
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Saisie incomplète." };
  const p = v.data;
  const ligne = { lot: p.lot, designation: p.designation, unite: p.unite, cout_unitaire: p.coutUnitaire, prix_vente_ht: p.prixVenteHt };
  const { error } = id ? await supabase.from("bibliotheque_prix").update(ligne).eq("id", id) : await supabase.from("bibliotheque_prix").insert(ligne);
  if (error) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: id ? "Prix modifié." : "Prix ajouté à la bibliothèque." };
}

export async function archiverPrix(id: string): Promise<Retour> {
  const { supabase } = await exigerRole(COMMERCE);
  const { error } = await supabase.from("bibliotheque_prix").update({ archived_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: "Prix retiré de la bibliothèque." };
}
