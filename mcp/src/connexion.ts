import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Connexion à Supabase avec un COMPTE de l'application (adresse et mot de passe) :
// la base applique la RLS de ce compte, exactement comme dans l'application.
// Aucune clé secrète n'est utilisée ; les valeurs viennent des variables d'environnement.

export type Config = {
  url: string;
  cle: string;
  email: string;
  motDePasse: string;
  ecriture: boolean;
};

export function lireConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const manquantes = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "MCP_EMAIL", "MCP_MOT_DE_PASSE"].filter((v) => !env[v]);
  if (manquantes.length) {
    throw new Error(`Variables d'environnement manquantes : ${manquantes.join(", ")} (voir mcp/README.md).`);
  }
  if (/^sb_secret_/.test(env.SUPABASE_PUBLISHABLE_KEY ?? "") || /service_role/.test(env.SUPABASE_PUBLISHABLE_KEY ?? "")) {
    throw new Error("Refus : SUPABASE_PUBLISHABLE_KEY doit être la clé PUBLIQUE (sb_publishable_…), jamais la clé secrète.");
  }
  return {
    url: env.SUPABASE_URL!,
    cle: env.SUPABASE_PUBLISHABLE_KEY!,
    email: env.MCP_EMAIL!,
    motDePasse: env.MCP_MOT_DE_PASSE!,
    ecriture: env.MCP_ECRITURE === "oui",
  };
}

export async function connecter(config: Config): Promise<SupabaseClient> {
  const supabase = createClient(config.url, config.cle, { auth: { persistSession: false, autoRefreshToken: true } });
  const { error } = await supabase.auth.signInWithPassword({ email: config.email, password: config.motDePasse });
  if (error) throw new Error(`Connexion refusée pour ${config.email} : ${error.message}`);
  return supabase;
}
