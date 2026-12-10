import { createClient } from "@supabase/supabase-js";

// Contrôle de santé public : l'application répond et la base aussi.
// Appelé chaque jour par .github/workflows/maintien-actif.yml (le projet Supabase
// gratuit se met en pause après 7 jours sans activité). Ne renvoie aucune donnée.

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("sante");
  const ok = !error && data === "ok";
  return Response.json({ application: "ok", base: ok ? "ok" : "indisponible", le: new Date().toISOString() }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
