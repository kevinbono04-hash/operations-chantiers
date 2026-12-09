// Génère les icônes de l'application (PWA, iPhone) à partir de notre logo.
// Usage : node scripts/generer-icones.mjs
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const BLEU = "#1f4f8a";
const CLAIR = "#f7f9fc";

function svg({ fond = true, marge = 0 } = {}) {
  const t = 32 - marge * 2;
  const s = t / 32;
  const tr = (x) => marge + x * s;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  ${fond ? `<rect width="32" height="32" rx="${marge ? 0 : 8}" fill="${BLEU}"/>` : ""}
  <path d="M${tr(8)} ${tr(16.5)} L${tr(16)} ${tr(9.5)} L${tr(24)} ${tr(16.5)}" fill="none" stroke="${CLAIR}" stroke-width="${2.6 * s}" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="${tr(8)}" y="${tr(20.5)}" width="${16 * s}" height="${3 * s}" rx="${1.5 * s}" fill="${CLAIR}" opacity="0.85"/>
</svg>`;
}

await writeFile("public/icons/icone.svg", svg());
const plein = Buffer.from(svg());
const masquable = Buffer.from(svg({ marge: 6 })); // zone de sécurité pour les icônes « maskable »
await sharp(plein).resize(192, 192).png().toFile("public/icons/icone-192.png");
await sharp(plein).resize(512, 512).png().toFile("public/icons/icone-512.png");
await sharp(masquable).resize(512, 512).png().toFile("public/icons/icone-masquable-512.png");
// iPhone : pas de transparence ni de coins arrondis (iOS les arrondit lui-même).
await sharp(Buffer.from(svg({ marge: 3 }))).resize(180, 180).flatten({ background: BLEU }).png().toFile("public/icons/apple-touch-icon.png");
console.log("Icônes générées dans public/icons/");
