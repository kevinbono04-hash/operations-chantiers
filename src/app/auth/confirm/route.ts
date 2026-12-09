import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const TYPES: EmailOtpType[] = ["invite", "recovery", "email", "magiclink", "signup", "email_change"];

/** Lien reçu par email (invitation, mot de passe oublié) : vérifié côté serveur. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const suiteBrute = searchParams.get("suite") ?? "/auth/nouveau-mot-de-passe";
  const suite = suiteBrute.startsWith("/") && !suiteBrute.startsWith("//") ? suiteBrute : "/";

  const supabase = await createClient();
  let ok = false;
  if (tokenHash && type && TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }
  const cible = request.nextUrl.clone();
  cible.search = "";
  if (ok) {
    cible.pathname = suite;
  } else {
    cible.pathname = "/connexion";
    cible.searchParams.set("erreur", "lien");
  }
  return NextResponse.redirect(cible);
}
