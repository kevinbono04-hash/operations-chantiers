"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Retour } from "@/app/actions/parametres";
import { scenariosParDefaut } from "@/lib/calculs/scenarios";
import { MODELES_OPERATION, type ModeleOperation, SOURCES_OPERATION, STATUTS_OPERATION, STATUTS_VERIFICATION, TYPES_OPERATION } from "@/lib/operations";
import { lirePrevuReel } from "@/lib/argent-serveur";
import { aujourdhuiParis } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { exigerRole } from "@/lib/session";

// Écritures du module Immobilier. Direction et développement seulement ; la base
// revérifie tout (RLS, garde « décisions d'achat réservées à la direction »).

const ROLES_IMMO = ["direction", "developpement"] as const;

/** Message clair pour la personne : celui de la garde en base, sinon un refus générique. */
function messageErreur(error: { code?: string; message: string } | null, defaut = "Enregistrement refusé."): string {
  if (error?.code === "42501" && /^(Seule|Une nouvelle)/.test(error.message)) return error.message;
  return defaut;
}

function rafraichir() {
  revalidatePath("/immobilier", "layout");
  revalidatePath("/");
}

const montant = z.number().nonnegative().max(1e10).nullable();
const pourcentage = z.number().nonnegative().max(100).nullable();
const texte = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((v) => (v ? v : null));
const jour = z.iso.date().nullable();

// Liste blanche des champs modifiables d'une opération (jamais le statut ni la décision ici).
const SchemaOperation = z
  .object({
    titre: texte(140),
    adresse: texte(200),
    ville: texte(80),
    type: z.enum(TYPES_OPERATION).nullable(),
    source: texte(60),
    contact_source_id: z.uuid().nullable(),
    lien_annonce: z.url({ protocol: /^https?$/ }).max(500).nullable(),
    prix_demande: montant,
    offre_cible: montant,
    surface_m2: z.number().positive().max(100_000).nullable(),
    frais_notaire: montant,
    frais_notaire_pct: pourcentage,
    travaux: montant,
    financement: montant,
    financement_calcule: z.boolean(),
    montant_emprunte: montant,
    taux_credit_annuel: z.number().nonnegative().max(50).nullable(),
    frais_financement: montant,
    portage: montant,
    revente_fai: montant,
    frais_vente: montant,
    frais_vente_pct: pourcentage,
    duree_mois: z.number().nonnegative().max(120).nullable(),
    apport: montant,
    mode_revente: z.enum(["global", "lots"]),
    regime_tva: z.enum(["marge", "prix_total"]),
    documents_complets: z.boolean(),
    potentiel: z.enum(["Fort", "Moyen", "Faible"]).nullable(),
    prochaine_action: texte(200),
    responsable_id: z.uuid().nullable(),
    echeance: jour,
    notes: texte(4000),
    date_offre: jour,
    date_compromis: jour,
    date_fin_conditions: jour,
    date_acte_achat: jour,
    date_mise_en_vente: jour,
    date_vente: jour,
  })
  .partial()
  .strict();

export type ChampsOperation = z.input<typeof SchemaOperation>;

/** Enregistre une partie des champs d'une opération (calculateur, informations, dates clés). */
export async function modifierOperation(id: string, champs: ChampsOperation): Promise<Retour> {
  const { supabase } = await exigerRole(ROLES_IMMO);
  const valide = SchemaOperation.safeParse(champs);
  if (!z.uuid().safeParse(id).success || !valide.success) {
    return { ok: false, message: valide.error?.issues[0]?.message ?? "Valeurs invalides." };
  }
  const { error, count } = await supabase.from("operations").update(valide.data, { count: "exact" }).eq("id", id);
  if (error || count === 0) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: "Opération enregistrée." };
}

const SchemaCreation = z.object({
  ville: z.string().trim().min(1, { error: "Choisissez la ville." }).max(80),
  type: z.enum(TYPES_OPERATION, { error: "Choisissez le type de bien." }),
  prix_demande: z.coerce
    .number({ error: "Indiquez le prix demandé." })
    .positive({ error: "Indiquez le prix demandé." })
    .max(1e10),
  surface_m2: z.coerce.number({ error: "Indiquez la surface." }).positive({ error: "Indiquez la surface." }).max(100_000),
  source: z.enum(SOURCES_OPERATION, { error: "Choisissez la source." }),
  titre: texte(140),
  societe_id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
  modele: z.enum(MODELES_OPERATION.map((m) => m.valeur) as [ModeleOperation, ...ModeleOperation[]]),
});

const nombreFr = (v: FormDataEntryValue | null) =>
  typeof v === "string" ? v.replace(/\s| /g, "").replace(",", ".") : v;

/** Création en 5 champs (docs/fusion.md) : le reste se complète ensuite, sans blocage. */
export async function creerOperation(_etat: Retour | undefined, formData: FormData): Promise<Retour> {
  const { supabase, profil } = await exigerRole(ROLES_IMMO);
  const champs = SchemaCreation.safeParse({
    ville: formData.get("ville"),
    type: formData.get("type"),
    prix_demande: nombreFr(formData.get("prix_demande")),
    surface_m2: nombreFr(formData.get("surface_m2")),
    source: formData.get("source"),
    titre: formData.get("titre") ?? null,
    societe_id: String(formData.get("societe_id") ?? ""),
    modele: String(formData.get("modele") || "Achat-revente"),
  });
  if (!champs.success) return { ok: false, message: champs.error.issues[0]?.message ?? "Formulaire incomplet." };
  const c = champs.data;
  // Ville libre (D-071) : une ville inconnue rejoint la liste, secteur « Autre ».
  const { data: villes } = await supabase.from("villes").select("nom, secteur").is("archived_at", null);
  const ville = (villes ?? []).find((v) => v.nom.toLocaleLowerCase("fr") === c.ville.toLocaleLowerCase("fr"));
  if (ville) c.ville = ville.nom;
  else await supabase.from("villes").insert({ nom: c.ville, secteur: "Autre", ordre: 900 });
  const { data, error } = await supabase
    .from("operations")
    .insert({
      ...c,
      titre: c.titre ?? `${c.type} de ${new Intl.NumberFormat("fr-FR").format(c.surface_m2)} m²`,
      secteur: ville?.secteur ?? null,
      responsable_id: profil.id,
    })
    .select("ref")
    .single();
  if (error || !data?.ref) return { ok: false, message: messageErreur(error, "La création a échoué.") };
  rafraichir();
  redirect(`/immobilier/${data.ref}?nouvelle=1`);
}

const SchemaStatut = z.object({
  id: z.uuid(),
  statut: z.enum(STATUTS_OPERATION),
  motif: texte(300).optional(),
});

/** Changement de statut (kanban ou fiche). Les dates clés se remplissent en base. */
/**
 * Clôture (D-078) : au passage en « Vendu », le bénéfice et la marge réels sont figés.
 * Ils ne bougent plus ensuite, même si une dépense arrive en retard.
 */
async function figerResultat(supabase: Awaited<ReturnType<typeof exigerRole>>["supabase"], id: string) {
  const { data: op } = await supabase.from("operations_vue").select("*").eq("id", id).maybeSingle();
  if (!op || op.cloture_le) return;
  const r = await lirePrevuReel(supabase, op);
  await supabase
    .from("operations")
    .update({ cloture_benefice: r.beneficeReel, cloture_marge_pct: r.margeReelPct, cloture_le: aujourdhuiParis() })
    .eq("id", id);
}

export async function changerStatut(id: string, statut: string, motif?: string | null): Promise<Retour> {
  const { supabase } = await exigerRole(ROLES_IMMO);
  const valide = SchemaStatut.safeParse({ id, statut, motif: motif ?? null });
  if (!valide.success) return { ok: false, message: "Statut invalide." };
  const maj: { statut: string; motif?: string | null } = { statut: valide.data.statut };
  if (valide.data.statut === "Abandonné" && valide.data.motif) maj.motif = valide.data.motif;
  const { error, count } = await supabase.from("operations").update(maj, { count: "exact" }).eq("id", valide.data.id);
  if (error || count === 0) return { ok: false, message: messageErreur(error, "Changement de statut refusé.") };
  if (valide.data.statut === "Vendu") await figerResultat(supabase, valide.data.id);
  rafraichir();
  return { ok: true, message: `Statut : ${valide.data.statut}.` };
}

const SchemaDecision = z.object({ id: z.uuid(), decision: texte(300) });

/** Décision d'achat : réservée à la direction (D-017, garde en base). */
export async function enregistrerDecision(id: string, decision: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const valide = SchemaDecision.safeParse({ id, decision });
  if (!valide.success) return { ok: false, message: "Décision invalide." };
  const { error } = await supabase.from("operations").update({ decision: valide.data.decision }).eq("id", id);
  if (error) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: "Décision enregistrée." };
}

// -----------------------------------------------------------------------------
// Vérifications avant achat
// -----------------------------------------------------------------------------
const SchemaVerification = z
  .object({ statut: z.enum(STATUTS_VERIFICATION), notes: texte(1000), responsable_id: z.uuid().nullable() })
  .partial()
  .strict();

export async function modifierVerification(id: string, champs: z.input<typeof SchemaVerification>): Promise<Retour> {
  const { supabase } = await exigerRole(ROLES_IMMO);
  const valide = SchemaVerification.safeParse(champs);
  if (!z.uuid().safeParse(id).success || !valide.success) return { ok: false, message: "Valeur invalide." };
  const { error, count } = await supabase.from("verifications").update(valide.data, { count: "exact" }).eq("id", id);
  if (error || count === 0) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: "Vérification enregistrée." };
}

// -----------------------------------------------------------------------------
// Scénarios Prudent / Cible / Optimiste
// -----------------------------------------------------------------------------

/** Crée (ou recalcule) les trois scénarios à partir de l'opération et des écarts de Paramètres. */
export async function creerScenarios(operationId: string): Promise<Retour> {
  const { supabase } = await exigerRole(ROLES_IMMO);
  if (!z.uuid().safeParse(operationId).success) return { ok: false, message: "Opération inconnue." };
  const [{ data: op }, { data: lots }, p] = await Promise.all([
    supabase.from("operations").select("*").eq("id", operationId).single(),
    supabase.from("lots_revente").select("prix_vente_fai, frais_vente").eq("operation_id", operationId).is("archived_at", null),
    lireParametres(),
  ]);
  if (!op) return { ok: false, message: "Opération introuvable." };
  const v = (cle: string) => p.valeur(cle) ?? 0;
  const scenarios = scenariosParDefaut(
    {
      prixDemande: op.prix_demande,
      offreCible: op.offre_cible,
      fraisNotaire: op.frais_notaire,
      fraisNotairePct: op.frais_notaire_pct,
      travaux: op.travaux,
      financement: op.financement,
      financementCalcule: op.financement_calcule,
      montantEmprunte: op.montant_emprunte,
      tauxCreditAnnuel: op.taux_credit_annuel,
      fraisFinancement: op.frais_financement,
      dureeMois: op.duree_mois,
      portage: op.portage,
      modeRevente: op.mode_revente === "lots" ? "lots" : "global",
      reventeFai: op.revente_fai,
      fraisVente: op.frais_vente,
      fraisVentePct: op.frais_vente_pct,
      lots: (lots ?? []).map((l) => ({ prixVenteFai: l.prix_vente_fai, fraisVente: l.frais_vente })),
    },
    {
      prudentBaisseRevente: v("scenario_prudent_baisse_revente_pct"),
      prudentHausseTravaux: v("scenario_prudent_hausse_travaux_pct"),
      prudentDureeSupMois: v("scenario_prudent_duree_sup_mois"),
      optimisteHausseRevente: v("scenario_optimiste_hausse_revente_pct"),
      optimisteBaisseTravaux: v("scenario_optimiste_baisse_travaux_pct"),
    },
  );
  const lignes = Object.entries(scenarios).map(([nom, s]) => ({
    operation_id: operationId,
    nom,
    prix_achat: s.prixAchat,
    frais_notaire: s.fraisNotaire,
    travaux: s.travaux,
    financement: s.financement,
    portage: s.portage,
    revente_fai: s.reventeFai,
    frais_vente: s.fraisVente,
    duree_mois: s.dureeMois,
    archived_at: null,
  }));
  const { error } = await supabase.from("scenarios").upsert(lignes, { onConflict: "operation_id,nom" });
  if (error) return { ok: false, message: messageErreur(error, "Les scénarios n'ont pas pu être créés.") };
  rafraichir();
  return { ok: true, message: "Scénarios calculés à partir de l'opération." };
}

const SchemaScenario = z
  .object({
    prix_achat: montant,
    frais_notaire: montant,
    travaux: montant,
    financement: montant,
    portage: montant,
    revente_fai: montant,
    frais_vente: montant,
    duree_mois: z.number().nonnegative().max(120).nullable(),
  })
  .partial()
  .strict();

export async function modifierScenario(id: string, champs: z.input<typeof SchemaScenario>): Promise<Retour> {
  const { supabase } = await exigerRole(ROLES_IMMO);
  const valide = SchemaScenario.safeParse(champs);
  if (!z.uuid().safeParse(id).success || !valide.success) return { ok: false, message: "Valeur invalide." };
  const { error, count } = await supabase.from("scenarios").update(valide.data, { count: "exact" }).eq("id", id);
  if (error || count === 0) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: "Scénario enregistré." };
}

/** Reporte un scénario sur l'opération (en mode lots, la revente reste celle des lots). */
export async function appliquerScenario(id: string): Promise<Retour> {
  const { supabase } = await exigerRole(ROLES_IMMO);
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Scénario inconnu." };
  const { data: s } = await supabase.from("scenarios").select("*, operations(mode_revente, financement_calcule)").eq("id", id).single();
  if (!s?.operations) return { ok: false, message: "Scénario introuvable." };
  const lots = s.operations.mode_revente === "lots";
  const { error } = await supabase
    .from("operations")
    .update({
      offre_cible: s.prix_achat,
      frais_notaire: s.frais_notaire,
      travaux: s.travaux,
      portage: s.portage,
      duree_mois: s.duree_mois,
      ...(s.operations.financement_calcule ? {} : { financement: s.financement }),
      ...(lots ? {} : { revente_fai: s.revente_fai, frais_vente: s.frais_vente }),
    })
    .eq("id", s.operation_id);
  if (error) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: `Scénario « ${s.nom} » reporté sur l'opération.` };
}

// -----------------------------------------------------------------------------
// Lots de revente (divisions, D-013)
// -----------------------------------------------------------------------------
const STATUTS_LOT = ["À vendre", "En vente", "Sous compromis", "Vendu"] as const;
const SchemaLot = z
  .object({
    nom: z.string().trim().min(1).max(120),
    surface_m2: z.number().positive().max(100_000).nullable(),
    prix_vente_fai: montant,
    frais_vente: montant,
    statut: z.enum(STATUTS_LOT),
    date_vente: jour,
  })
  .partial()
  .strict();

export async function ajouterLot(operationId: string, nom: string): Promise<Retour> {
  const { supabase } = await exigerRole(ROLES_IMMO);
  const valide = z.object({ operationId: z.uuid(), nom: z.string().trim().min(1).max(120) }).safeParse({ operationId, nom });
  if (!valide.success) return { ok: false, message: "Donnez un nom au lot." };
  const { count } = await supabase
    .from("lots_revente")
    .select("*", { count: "exact", head: true })
    .eq("operation_id", operationId);
  const { error } = await supabase
    .from("lots_revente")
    .insert({ operation_id: operationId, nom: valide.data.nom, ordre: (count ?? 0) + 1 });
  if (error) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: "Lot ajouté." };
}

export async function modifierLot(id: string, champs: z.input<typeof SchemaLot>): Promise<Retour> {
  const { supabase } = await exigerRole(ROLES_IMMO);
  const valide = SchemaLot.safeParse(champs);
  if (!z.uuid().safeParse(id).success || !valide.success) return { ok: false, message: "Valeur invalide." };
  const { error, count } = await supabase.from("lots_revente").update(valide.data, { count: "exact" }).eq("id", id);
  if (error || count === 0) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: "Lot enregistré." };
}

export async function archiverLot(id: string): Promise<Retour> {
  const { supabase } = await exigerRole(ROLES_IMMO);
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Lot inconnu." };
  const { error } = await supabase.from("lots_revente").update({ archived_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, message: messageErreur(error) };
  rafraichir();
  return { ok: true, message: "Lot retiré." };
}

// -----------------------------------------------------------------------------
// Photos de l'opération (annonce, visite)
// -----------------------------------------------------------------------------

/** La photo choisie représente l'opération dans les listes (une seule à la fois). */
export async function choisirCouverture(mediaId: string): Promise<Retour> {
  const { supabase } = await exigerRole(ROLES_IMMO);
  if (!z.uuid().safeParse(mediaId).success) return { ok: false, message: "Photo inconnue." };
  const { error } = await supabase.rpc("choisir_couverture", { p_media: mediaId });
  if (error) return { ok: false, message: "Photo introuvable." };
  rafraichir();
  return { ok: true, message: "Photo de couverture choisie." };
}

/** Retire une photo de l'opération (archivée, jamais effacée). */
export async function retirerPhotoOperation(mediaId: string): Promise<Retour> {
  const { supabase } = await exigerRole(ROLES_IMMO);
  if (!z.uuid().safeParse(mediaId).success) return { ok: false, message: "Photo inconnue." };
  const { error, count } = await supabase
    .from("medias")
    .update({ archived_at: new Date().toISOString() }, { count: "exact" })
    .eq("id", mediaId)
    .eq("objet_type", "operation");
  if (error || !count) return { ok: false, message: "Photo introuvable." };
  rafraichir();
  return { ok: true, message: "Photo retirée." };
}
