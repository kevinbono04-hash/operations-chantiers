"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Retour } from "@/app/actions/parametres";
import { instantParis, TYPES_RENDEZ_VOUS } from "@/lib/semaine";
import { exigerRole } from "@/lib/session";
import { estUuid } from "@/lib/societes";

// Rendez-vous à heure fixe de l'agenda (phase 7f). La base revérifie tout (RLS).

const champ = (fd: FormData, cle: string) => String(fd.get(cle) ?? "").trim();
const uuidOuNull = z.union([z.uuid(), z.literal("").transform(() => null)]);
const texteOuNull = (max: number) => z.string().max(max).transform((v) => v || null);
const heure = z.string().regex(/^\d{2}:\d{2}$/, "Indiquez l'heure.");

const SchemaRendezVous = z.object({
  titre: z.string().min(1, "Indiquez l'objet du rendez-vous.").max(200),
  type: z.enum(TYPES_RENDEZ_VOUS),
  jour: z.iso.date({ message: "Indiquez la date." }),
  debut: heure,
  fin: z.union([heure, z.literal("").transform(() => null)]),
  lieu: texteOuNull(200),
  chantier_id: uuidOuNull,
  operation_id: uuidOuNull,
  notes: texteOuNull(2000),
  participants: z.array(z.uuid()).max(20),
});

export async function enregistrerRendezVous(_e: Retour | undefined, fd: FormData): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement", "execution"]);
  const v = SchemaRendezVous.safeParse({
    titre: champ(fd, "titre"),
    type: champ(fd, "type") || "Rendez-vous",
    jour: champ(fd, "jour"),
    debut: champ(fd, "debut"),
    fin: champ(fd, "fin"),
    lieu: champ(fd, "lieu"),
    chantier_id: champ(fd, "chantier_id"),
    operation_id: champ(fd, "operation_id"),
    notes: champ(fd, "notes"),
    participants: fd.getAll("participants").map(String).filter(estUuid),
  });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Formulaire incomplet." };
  const r = v.data;
  if (r.fin && r.fin <= r.debut) return { ok: false, message: "L'heure de fin doit suivre l'heure de début." };
  const { error } = await supabase.from("rendez_vous").insert({
    titre: r.titre,
    type: r.type,
    debut: instantParis(r.jour, r.debut),
    fin: r.fin ? instantParis(r.jour, r.fin) : null,
    lieu: r.lieu,
    chantier_id: r.chantier_id,
    operation_id: r.operation_id,
    notes: r.notes,
    participants: r.participants,
  });
  if (error) return { ok: false, message: "Enregistrement refusé." };
  revalidatePath("/agenda");
  revalidatePath("/");
  return { ok: true, message: "Rendez-vous ajouté à l'agenda." };
}

export async function retirerRendezVous(id: string): Promise<Retour> {
  const { supabase } = await exigerRole(["direction", "developpement", "execution"]);
  if (!estUuid(id)) return { ok: false, message: "Rendez-vous introuvable." };
  const { error, count } = await supabase.from("rendez_vous").update({ archived_at: new Date().toISOString() }, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, message: "Suppression refusée." };
  revalidatePath("/agenda");
  revalidatePath("/");
  return { ok: true, message: "Rendez-vous retiré de l'agenda." };
}
