import type { NextConfig } from "next";

// Rendu dynamique classique : toutes les pages dépendent de l'utilisateur connecté.
// Cache Components est désactivé (voir docs/decisions.md, D-015).
const nextConfig: NextConfig = {
  cacheComponents: false,
  partialPrefetching: false,
  // Pas de pastille de développement par-dessus la barre d'onglets du téléphone.
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
