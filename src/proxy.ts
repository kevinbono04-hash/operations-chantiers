import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

// Pages accessibles sans être connecté.
const PAGES_PUBLIQUES = ["/connexion", "/auth", "/mot-de-passe-oublie", "/api/sante"];

/**
 * Exécuté avant chaque page : rafraîchit la session Supabase (cookies) et
 * renvoie vers la page de connexion si personne n'est connecté.
 * La vraie protection des données reste la RLS de la base.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [cle, valeur] of Object.entries(headers ?? {})) {
            response.headers.set(cle, valeur);
          }
        },
      },
    },
  );

  // Ne rien intercaler entre la création du client et getClaims().
  const { data } = await supabase.auth.getClaims();
  const connecte = Boolean(data?.claims?.sub);
  const { pathname } = request.nextUrl;
  const publique = PAGES_PUBLIQUES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!connecte && !publique) {
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    url.search = pathname !== "/" ? `?suite=${encodeURIComponent(pathname)}` : "";
    return NextResponse.redirect(url);
  }
  if (connecte && pathname === "/connexion") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: [
    // Tout sauf les fichiers statiques, les images, le manifeste et les icônes.
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|icons/|demo/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
