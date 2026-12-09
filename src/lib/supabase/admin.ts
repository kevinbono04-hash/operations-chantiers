import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Client « administrateur » (clé secrète) : contourne la RLS.
 * Réservé aux invitations, et seulement après avoir vérifié que l'appelant
 * est membre de la direction. Ne jamais l'utiliser pour lire des données métier.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) {
    throw new Error("SUPABASE_SECRET_KEY manquante dans .env.local (voir .env.example).");
  }
  return createClient<Database>(SUPABASE_URL, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
