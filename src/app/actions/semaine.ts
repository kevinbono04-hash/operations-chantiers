"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Retour } from "@/app/actions/parametres";
import { aujourdhuiParis } from "@/lib/format";
import { IMPACTS_DECISION, lundiDe } from "@/lib/semaine";
import { exigerRole } from "@/lib/session";
import { estUuid } from "@/lib/societes";

// Écritures de « Ma semaine » et d'« Équipe » (phase 7d). La base revérifie tout (RLS).

const champ = (fd: FormData, cle: string) => String(fd.get(cle) ?? "").trim();
const jourOuNull = z.union([z.iso.date(), z.literal("").transform(() => null)]);
const uuidOuNull = z.union([z.uuid(), z.literal("").transform(() => null)]);
const texteOuNull = (max: number) => z.string().max(max).transform((v) => v || null);

function rafraichir() {
  revalidatePath("/");
  revalidatePath("/decisions");
  revalidatePath("/equipe", "layout");
}

// -----------------------------------------------------------------------------
// Registre des décisions (direction et développement)
// -----------------------------------------------------------------------------

const SchemaDecision = z.object({
  titre: z.string().min(1, { error: "Écrivez la décision à prendre." }).max(200),
  contexte: texteOuNull(2000),
  societe_id: uuidOuNull,
  operation_id: uuidOuNull,
  chantier_id: uuidOuNull,
  decideur_id: uuidOuNull,
  echeance: jourOuNull,
  impact: z.enum(IMPACTS_DECISION),
});

export async function enregistrerDecision(_e: Retour | undefined, fd: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const v = SchemaDecision.safeParse({
    titre: champ(fd, "titre"),
    contexte: champ(fd, "contexte"),
    societe_id: champ(fd, "societe_id"),
    operation_id: champ(fd, "operation_id"),
    chantier_id: champ(fd, "chantier_id"),
    decideur_id: champ(fd, "decideur_id"),
    echeance: champ(fd, "echeance"),
    impact: champ(fd, "impact") || "Moyen",
  });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Formulaire incomplet." };
  const id = champ(fd, "id");
  const { data, error } = estUuid(id)
    ? await supabase.from("decisions").update(v.data).eq("id", id).select("ref").maybeSingle()
    : await supabase.from("decisions").insert(v.data).select("ref").maybeSingle();
  if (error || !data) return { ok: false, message: "Enregistrement refusé." };
  rafraichir();
  return { ok: true, message: estUuid(id) ? `${data.ref} mise à jour.` : `${data.ref} ajoutée au registre.` };
}

const SchemaTrancher = z.object({
  statut: z.enum(["Décidée", "Abandonnée"]),
  decision_prise: texteOuNull(2000),
  decidee_le: z.iso.date(),
});

export async function trancherDecision(_e: Retour | undefined, fd: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  const id = champ(fd, "id");
  const v = SchemaTrancher.safeParse({
    statut: champ(fd, "statut") || "Décidée",
    decision_prise: champ(fd, "decision_prise"),
    decidee_le: champ(fd, "decidee_le") || aujourdhuiParis(),
  });
  if (!estUuid(id) || !v.success) return { ok: false, message: "Formulaire incomplet." };
  if (v.data.statut === "Décidée" && !v.data.decision_prise) return { ok: false, message: "Écrivez ce qui a été décidé." };
  const { data, error } = await supabase.from("decisions").update(v.data).eq("id", id).select("ref").maybeSingle();
  if (error || !data) return { ok: false, message: "Modification refusée." };
  rafraichir();
  return { ok: true, message: v.data.statut === "Décidée" ? `${data.ref} : décision enregistrée.` : `${data.ref} : abandonnée.` };
}

export async function rouvrirDecision(id: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement"]);
  if (!estUuid(id)) return { ok: false, message: "Décision introuvable." };
  const { data, error } = await supabase
    .from("decisions")
    .update({ statut: "Ouverte", decidee_le: null })
    .eq("id", id)
    .select("ref")
    .maybeSingle();
  if (error || !data) return { ok: false, message: "Modification refusée." };
  rafraichir();
  return { ok: true, message: `${data.ref} rouverte.` };
}

// -----------------------------------------------------------------------------
// Priorités et revue de la semaine (direction)
// -----------------------------------------------------------------------------

export async function enregistrerPriorites(_e: Retour | undefined, fd: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const semaine = lundiDe(aujourdhuiParis());
  const textes = [1, 2, 3].map((rang) => ({ rang, texte: champ(fd, `priorite_${rang}`).slice(0, 200) }));
  const garder = textes.filter((t) => t.texte !== "");
  if (garder.length) {
    const { error } = await supabase
      .from("priorites_semaine")
      .upsert(
        garder.map((t) => ({ semaine, rang: t.rang, texte: t.texte, archived_at: null })),
        { onConflict: "semaine,rang" },
      );
    if (error) return { ok: false, message: "Enregistrement refusé." };
  }
  // Une priorité vidée est retirée (archivée) pour la semaine.
  const vides = textes.filter((t) => t.texte === "").map((t) => t.rang);
  if (vides.length) {
    await supabase.from("priorites_semaine").update({ archived_at: new Date().toISOString() }).eq("semaine", semaine).in("rang", vides);
  }
  rafraichir();
  return { ok: true, message: "Priorités de la semaine enregistrées." };
}

export async function basculerPriorite(id: string, faite: boolean): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  if (!estUuid(id)) return { ok: false, message: "Priorité introuvable." };
  const { error, count } = await supabase.from("priorites_semaine").update({ faite }, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, message: "Modification refusée." };
  rafraichir();
  return { ok: true, message: faite ? "Priorité faite." : "Priorité rouverte." };
}

export async function cocherRevue(pointId: string, fait: boolean): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  if (!estUuid(pointId)) return { ok: false, message: "Point introuvable." };
  const semaine = lundiDe(aujourdhuiParis());
  const { error } = await supabase.from("revue_coches").upsert({ semaine, point_id: pointId, fait }, { onConflict: "semaine,point_id" });
  if (error) return { ok: false, message: "Modification refusée." };
  rafraichir();
  return { ok: true, message: fait ? "Point passé en revue." : "Point décoché." };
}

// -----------------------------------------------------------------------------
// Qui fait quoi (direction)
// -----------------------------------------------------------------------------

export async function changerLettre(activiteId: string, profilId: string, lettre: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const v = z.enum(["R", "A", "C", ""]).safeParse(lettre);
  if (!estUuid(activiteId) || !estUuid(profilId) || !v.success) return { ok: false, message: "Choix invalide." };
  const { error } = await supabase
    .from("qui_fait_quoi")
    .upsert({ activite_id: activiteId, profil_id: profilId, lettre: v.data || null }, { onConflict: "activite_id,profil_id" });
  if (error) return { ok: false, message: "Modification refusée." };
  rafraichir();
  return { ok: true, message: "Qui fait quoi : mis à jour." };
}

export async function ajouterActivite(_e: Retour | undefined, fd: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction"]);
  const nom = champ(fd, "nom").slice(0, 120);
  if (!nom) return { ok: false, message: "Nommez l'activité." };
  const { error } = await supabase.from("activites_equipe").insert({ nom, ordre: 500 });
  if (error) return { ok: false, message: "Enregistrement refusé." };
  rafraichir();
  return { ok: true, message: "Activité ajoutée." };
}
