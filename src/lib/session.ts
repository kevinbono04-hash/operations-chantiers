import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { estRole, peutAcceder, type Role } from "@/lib/roles";

export type Profil = {
  id: string;
  nom: string;
  email: string | null;
  role: Role;
  telephone: string | null;
  sous_traitant_id: string | null;
};

/** Utilisateur connecté et son profil (une seule lecture par requête). */
export const lireSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return null;
  const { data: profil } = await supabase
    .from("profiles")
    .select("id, nom, email, role, telephone, sous_traitant_id")
    .eq("id", uid)
    .maybeSingle();
  if (!profil || !estRole(profil.role)) return { supabase, uid, profil: null };
  return { supabase, uid, profil: { ...profil, role: profil.role } satisfies Profil };
});

/** Exige un utilisateur connecté avec un profil actif. */
export async function exigerProfil() {
  const session = await lireSession();
  if (!session) redirect("/connexion");
  if (!session.profil) redirect("/connexion?erreur=inactif");
  return { supabase: session.supabase, profil: session.profil };
}

/** Exige l'un des rôles donnés (sinon retour au tableau de bord). */
export async function exigerRole(roles: readonly Role[]) {
  const session = await exigerProfil();
  if (!roles.includes(session.profil.role)) redirect("/?acces=refuse");
  return session;
}

/** Exige le droit d'ouvrir une page du menu. */
export async function exigerAcces(chemin: string) {
  const session = await exigerProfil();
  if (!peutAcceder(session.profil.role, chemin)) redirect("/?acces=refuse");
  return session;
}
