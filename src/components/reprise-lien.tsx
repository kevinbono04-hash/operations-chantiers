"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";

const sAbonner = () => () => {};
const lireHash = () => window.location.hash;
const hashServeur = () => null;

/**
 * Liens des emails Supabase par défaut (offre gratuite, modèles non modifiables) : la session de la
 * personne invitée arrive après le « # » de l'adresse, invisible pour le serveur. On l'installe ici,
 * en remplaçant toute session déjà ouverte sur l'appareil, avant d'afficher le formulaire.
 */
export function RepriseLien({ aSession, children }: { aSession: boolean; children: ReactNode }) {
  const router = useRouter();
  const hash = useSyncExternalStore(sAbonner, lireHash, hashServeur);
  const params = new URLSearchParams((hash ?? "").slice(1));
  const erreur = params.has("error") || params.has("error_code");
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  const jetons = Boolean(accessToken && refreshToken);

  useEffect(() => {
    if (hash === null) return;
    if (erreur || (!jetons && !aSession)) {
      router.replace("/connexion?erreur=lien");
    } else if (accessToken && refreshToken) {
      void createClient()
        .auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
        .then(({ error }) => {
          // Rechargement complet sans le « # » : la page est refaite par le serveur avec la nouvelle session.
          if (error) router.replace("/connexion?erreur=lien");
          else window.location.replace(window.location.pathname);
        });
    }
  }, [hash, erreur, jetons, aSession, accessToken, refreshToken, router]);

  if (hash === null || erreur || jetons || !aSession) {
    return (
      <p role="status" className="py-6 text-center text-sm text-muted-foreground">
        Ouverture de votre accès…
      </p>
    );
  }
  return children;
}
