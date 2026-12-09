// Envoie les fichiers statiques construits par OpenNext (.open-next/assets) dans Workers KV,
// et écrit la liste des chemins que cloudflare/worker.mjs sert depuis KV.
// Usage : node scripts/fichiers-statiques.mjs   (après `opennextjs-cloudflare build`)
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";

const RACINE = ".open-next/assets";
const TYPES = {
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".webmanifest": "application/manifest+json",
};
const LIMITE = 25 * 1024 * 1024; // taille maximale d'une valeur KV

function fichiers(dossier) {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiers(chemin) : [chemin];
  });
}

const entrees = [];
for (const fichier of fichiers(RACINE)) {
  const cle = "/" + relative(RACINE, fichier).split(sep).join("/");
  if (cle === "/BUILD_ID") continue;
  const contenu = readFileSync(fichier);
  if (contenu.length > LIMITE) throw new Error(`${cle} dépasse 25 Mo`);
  entrees.push({ key: cle, value: contenu.toString("base64"), base64: true, metadata: { type: TYPES[extname(cle)] ?? "application/octet-stream" } });
}

writeFileSync(".open-next/fichiers-statiques.json", JSON.stringify(entrees.map((e) => e.key)));
writeFileSync(".open-next/kv-fichiers.json", JSON.stringify(entrees));
execFileSync("npx", ["wrangler", "kv", "bulk", "put", ".open-next/kv-fichiers.json", "--binding", "FICHIERS", "--remote"], { stdio: "inherit" });
console.log(`${entrees.length} fichiers statiques envoyés dans Workers KV.`);
