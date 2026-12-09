"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { SITE_URL } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export type EtatFormulaire = { erreur?: string; message?: string } | undefined;

/** N'accepte qu'un chemin interne (« /chantiers »), jamais une adresse externe. */
function cheminSur(valeur: FormDataEntryValue | null): string {
  const v = typeof valeur === "string" ? valeur : "";
  return v.startsWith("/") && !v.startsWith("//") && !v.includes("\\") ? v : "/";
}

const SchemaConnexion = z.object({
  email: z.email({ error: "Adresse email invalide." }).trim().toLowerCase(),
  motDePasse: z.string().min(1, { error: "Saisissez votre mot de passe." }),
});

export async function seConnecter(_etat: EtatFormulaire, formData: FormData): Promise<EtatFormulaire> {
  const champs = SchemaConnexion.safeParse({
    email: formData.get("email"),
    motDePasse: formData.get("motDePasse"),
  });
  if (!champs.success) return { erreur: champs.error.issues[0]?.message ?? "Formulaire incomplet." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: champs.data.email,
    password: champs.data.motDePasse,
  });
  if (error) {
    return {
      erreur:
        error.code === "invalid_credentials"
          ? "Email ou mot de passe incorrect."
          : "Connexion impossible pour le moment. Réessayez dans un instant.",
    };
  }
  redirect(cheminSur(formData.get("suite")));
}

export async function seDeconnecter() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/connexion");
}

const SchemaEmail = z.object({ email: z.email({ error: "Adresse email invalide." }).trim().toLowerCase() });

export async function demanderNouveauMotDePasse(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const champs = SchemaEmail.safeParse({ email: formData.get("email") });
  if (!champs.success) return { erreur: champs.error.issues[0]?.message };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(champs.data.email, {
    redirectTo: `${SITE_URL}/auth/nouveau-mot-de-passe`,
  });
  // Même réponse que l'adresse existe ou non (on ne révèle pas qui a un compte).
  return { message: "Si un compte existe pour cette adresse, un email vient de partir. Pensez à vérifier vos indésirables." };
}

const SchemaMotDePasse = z
  .object({
    motDePasse: z.string().min(8, { error: "8 caractères minimum." }),
    confirmation: z.string(),
  })
  .refine((v) => v.motDePasse === v.confirmation, {
    error: "Les deux mots de passe ne sont pas identiques.",
  });

export async function definirMotDePasse(_etat: EtatFormulaire, formData: FormData): Promise<EtatFormulaire> {
  const champs = SchemaMotDePasse.safeParse({
    motDePasse: formData.get("motDePasse"),
    confirmation: formData.get("confirmation"),
  });
  if (!champs.success) return { erreur: champs.error.issues[0]?.message };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: champs.data.motDePasse });
  if (error) {
    return {
      erreur:
        error.code === "same_password"
          ? "Choisissez un mot de passe différent de l'ancien."
          : error.code === "weak_password"
            ? "Mot de passe trop faible : allongez-le ou ajoutez des chiffres."
            : "Le lien a expiré. Redemandez un email depuis la page de connexion.",
    };
  }
  redirect("/?bienvenue=1");
}
