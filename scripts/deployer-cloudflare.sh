#!/usr/bin/env bash
# Met l'application en ligne sur Cloudflare (Workers, offre gratuite) via OpenNext.
#
# Variables attendues (jamais écrites dans le dépôt) :
#   NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, NEXT_PUBLIC_SITE_URL
#   CLOUDFLARE_API_TOKEN (et CLOUDFLARE_ACCOUNT_ID si le jeton voit plusieurs comptes)
# La clé secrète Supabase n'entre pas dans le paquet : c'est un « secret » Cloudflare,
# posé une fois avec `npx wrangler secret put SUPABASE_SECRET_KEY`.
set -euo pipefail
cd "$(dirname "$0")/.."

: "${NEXT_PUBLIC_SUPABASE_URL:?manquante}"
: "${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:?manquante}"
: "${NEXT_PUBLIC_SITE_URL:?manquante}"

# OpenNext recopie les fichiers .env* dans le paquet : on écarte ceux de la machine
# (clés locales) le temps de la construction.
mis_de_cote=()
for f in .env .env.local .env.production .env.production.local; do
  if [[ -f $f ]]; then
    mv "$f" "$f.hors-build"
    mis_de_cote+=("$f")
  fi
done
remettre() { for f in "${mis_de_cote[@]}"; do mv "$f.hors-build" "$f"; done; }
trap remettre EXIT

npx opennextjs-cloudflare build

# Garde-fou : aucune clé secrète dans ce qui part chez Cloudflare.
if grep -q '"SUPABASE_SECRET_KEY"' .open-next/cloudflare/next-env.mjs; then
  echo "Arrêt : la clé secrète Supabase se trouve dans le paquet." >&2
  exit 1
fi

# Fichiers statiques dans Workers KV, puis le worker lui-même (D-043).
node scripts/fichiers-statiques.mjs
npx wrangler deploy
