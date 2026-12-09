// Point d'entrée Cloudflare : sert les fichiers statiques (JS, CSS, polices, icônes) depuis
// Workers KV, puis passe tout le reste à l'application Next.js construite par OpenNext.
//
// Pourquoi KV plutôt que les « Static Assets » de Cloudflare : leur envoi exige un jeton
// temporaire que l'environnement de travail ne peut pas transmettre (docs/decisions.md, D-043).
// La liste des fichiers et leur contenu sont produits par scripts/fichiers-statiques.mjs.
import openNext from "../.open-next/worker.js";
import liste from "../.open-next/fichiers-statiques.json";

const FICHIERS = new Set(liste);
const UN_AN = "public, max-age=31536000, immutable";
const UNE_HEURE = "public, max-age=3600";

const worker = {
  async fetch(request, env, ctx) {
    if (request.method === "GET" || request.method === "HEAD") {
      const chemin = decodeURIComponent(new URL(request.url).pathname);
      if (FICHIERS.has(chemin)) {
        const { value, metadata } = await env.FICHIERS.getWithMetadata(chemin, { type: "arrayBuffer", cacheTtl: 86400 });
        if (value) {
          return new Response(request.method === "HEAD" ? null : value, {
            headers: {
              "content-type": metadata?.type ?? "application/octet-stream",
              "cache-control": chemin.startsWith("/_next/static/") ? UN_AN : UNE_HEURE,
              "x-content-type-options": "nosniff",
            },
          });
        }
      }
    }
    return openNext.fetch(request, env, ctx);
  },
};

export default worker;
