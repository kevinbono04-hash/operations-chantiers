"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Retour } from "@/app/actions/parametres";
import { INDICATEURS_OBJECTIF } from "@/lib/pilotage";
import { exigerRole } from "@/lib/session";

// Écritures du pilotage : relances, compte rendu du soir, objectifs.
// La base revérifie tout (RLS : son compte rendu ; objectifs réservés à la direction).

function rafraichir() {
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------------------
// Relances
// ---------------------------------------------------------------------------
const SchemaRelance = z.object({
  id: z.uuid(),
  statut: z.enum(["Faite", "Annulée", "À faire"]),
  reporterJours: z.number().int().min(1).max(60).optional(),
});

export async function traiterRelance(champs: z.input<typeof SchemaRelance>): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const r = SchemaRelance.safeParse(champs);
  if (!r.success) return { ok: false, message: "Relance invalide." };
  const maj: { statut: string; date_prevue?: string } = { statut: r.data.statut };
  if (r.data.reporterJours) {
    const jour = new Date(Date.now() + r.data.reporterJours * 86_400_000);
    maj.date_prevue = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(jour);
  }
  const { error } = await supabase.from("relances").update(maj).eq("id", r.data.id);
  if (error) return { ok: false, message: "Mise à jour refusée." };
  rafraichir();
  return {
    ok: true,
    message: r.data.reporterJours ? `Relance reportée de ${r.data.reporterJours} jour${r.data.reporterJours > 1 ? "s" : ""}.` : `Relance : ${r.data.statut.toLowerCase()}.`,
  };
}

// ---------------------------------------------------------------------------
// Compte rendu du soir
// ---------------------------------------------------------------------------
const compteur = z.coerce.number().int().min(0).max(10_000);
const texte = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null)
    .nullable()
    .optional();

const SchemaCompteRendu = z.object({
  date: z.iso.date(),
  appels: compteur,
  contacts_utiles: compteur,
  biens_recus: compteur,
  analyses: compteur,
  visites: compteur,
  devis: compteur,
  relances: compteur,
  signatures: compteur,
  meilleure_opportunite: texte(300),
  blocages: texte(1000),
  priorites: z.array(z.string().trim().max(200)).max(3),
  texte: texte(4000),
  envoyer: z.boolean(),
});
export type ChampsCompteRendu = z.input<typeof SchemaCompteRendu>;

export async function enregistrerCompteRendu(champs: ChampsCompteRendu): Promise<Retour> {
  const { supabase, profil } = await exigerRole(["direction", "developpement", "execution"]);
  const r = SchemaCompteRendu.safeParse(champs);
  if (!r.success) return { ok: false, message: r.error.issues[0]?.message ?? "Compte rendu invalide." };
  const { date, envoyer, priorites, ...valeurs } = r.data;
  const { error } = await supabase.from("comptes_rendus").upsert(
    {
      ...valeurs,
      priorites: priorites.filter(Boolean),
      profil_id: profil.id,
      date_cr: date,
      statut: envoyer ? "Envoyé" : "Brouillon",
    },
    { onConflict: "profil_id,date_cr" },
  );
  if (error) return { ok: false, message: "Enregistrement refusé." };
  rafraichir();
  return { ok: true, message: envoyer ? "Compte rendu envoyé à la direction." : "Brouillon enregistré." };
}

// ---------------------------------------------------------------------------
// Objectifs (direction)
// ---------------------------------------------------------------------------
const SchemaObjectif = z
  .object({
    profilId: z.uuid().nullable(),
    indicateur: z.enum(INDICATEURS_OBJECTIF),
    dateDebut: z.iso.date(),
    dateFin: z.iso.date(),
    cible: z.coerce.number().min(0).max(100_000_000),
  })
  .refine((o) => o.dateFin >= o.dateDebut, { message: "La fin doit être après le début." });
export type ChampsObjectif = z.input<typeof SchemaObjectif>;

export async function creerObjectif(champs: ChampsObjectif): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const r = SchemaObjectif.safeParse(champs);
  if (!r.success) return { ok: false, message: r.error.issues[0]?.message ?? "Objectif invalide." };
  const o = r.data;
  const { error } = await supabase
    .from("objectifs")
    .insert({ profil_id: o.profilId, indicateur: o.indicateur, date_debut: o.dateDebut, date_fin: o.dateFin, cible: o.cible });
  if (error) return { ok: false, message: "Création refusée." };
  rafraichir();
  return { ok: true, message: "Objectif ajouté." };
}

export async function archiverObjectif(id: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Objectif inconnu." };
  const { error } = await supabase.from("objectifs").update({ archived_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, message: "Archivage refusé." };
  rafraichir();
  return { ok: true, message: "Objectif retiré." };
}
