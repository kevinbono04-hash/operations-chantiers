"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigerProfil } from "@/lib/session";
import type { Retour } from "./parametres";

const SchemaProfil = z.object({
  nom: z.string().trim().min(2, { error: "Indiquez votre nom." }).max(80),
  telephone: z
    .string()
    .trim()
    .max(30)
    .transform((v) => (v === "" ? null : v)),
});

export async function modifierMonProfil(_etat: Retour | undefined, formData: FormData): Promise<Retour> {
  const { supabase, profil } = await exigerProfil();
  const champs = SchemaProfil.safeParse({ nom: formData.get("nom"), telephone: formData.get("telephone") ?? "" });
  if (!champs.success) return { ok: false, message: champs.error.issues[0]?.message ?? "Formulaire incomplet." };
  const { error } = await supabase.from("profiles").update(champs.data).eq("id", profil.id);
  if (error) return { ok: false, message: "Enregistrement refusé." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Profil enregistré." };
}
