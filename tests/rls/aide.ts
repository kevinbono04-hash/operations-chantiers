import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CLE_PUBLIQUE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const CLE_SECRETE = process.env.SUPABASE_SECRET_KEY ?? "";

if (!URL_SUPABASE.includes("127.0.0.1") && !URL_SUPABASE.includes("localhost")) {
  throw new Error("Les tests RLS ne tournent que sur la base locale (supabase start).");
}

export const COMPTES = {
  direction: "direction@example.com",
  developpement: "developpement@example.com",
  execution: "execution@example.com",
  sous_traitant: "soustraitant@example.com",
} as const;

export type Client = SupabaseClient<Database>;

export function anonyme(): Client {
  return createClient<Database>(URL_SUPABASE, CLE_PUBLIQUE, { auth: { persistSession: false } });
}

/** Le client de « nettoyage » : clé secrète, réservé aux tests. */
export function admin(): Client {
  return createClient<Database>(URL_SUPABASE, CLE_SECRETE, { auth: { persistSession: false } });
}

export async function connecte(role: keyof typeof COMPTES): Promise<Client> {
  const client = anonyme();
  const { error } = await client.auth.signInWithPassword({ email: COMPTES[role], password: "demo-2026" });
  if (error) throw new Error(`Connexion ${role} impossible : ${error.message}`);
  return client;
}

export const ID = {
  ch1: "c4000000-0000-4000-8000-000000000001",
  ch2: "c4000000-0000-4000-8000-000000000002",
  ch3: "c4000000-0000-4000-8000-000000000003",
  im1: "0b000000-0000-4000-8000-000000000001",
  im10: "0b000000-0000-4000-8000-000000000010",
  execution: "33333333-3333-4333-8333-333333333333",
};
