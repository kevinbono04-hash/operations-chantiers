import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/** Durée de validité des liens vers les photos (bucket privé). */
export const DUREE_LIEN_S = 3600;

/** Liens temporaires vers des fichiers du bucket « photos », en un seul appel. */
export async function liensPhotos(
  supabase: SupabaseClient<Database>,
  chemins: (string | null | undefined)[],
): Promise<Map<string, string>> {
  const uniques = [...new Set(chemins.filter((c): c is string => !!c))];
  if (!uniques.length) return new Map();
  const { data } = await supabase.storage.from("photos").createSignedUrls(uniques, DUREE_LIEN_S);
  const liens = new Map<string, string>();
  for (const d of data ?? []) if (d.path && d.signedUrl) liens.set(d.path, d.signedUrl);
  return liens;
}
