// Export CSV lisible directement par Excel en français : séparateur « ; »,
// virgule décimale, encodage UTF-8 avec BOM (sinon les accents sont abîmés).

export type Cellule = string | number | boolean | null | undefined;

function cellule(v: Cellule): string {
  if (v === null || v === undefined) return "";
  let texte: string;
  if (typeof v === "number") texte = Number.isFinite(v) ? String(Math.round(v * 100) / 100).replace(".", ",") : "";
  else if (typeof v === "boolean") texte = v ? "oui" : "non";
  else texte = v;
  // Empêche une formule d'être exécutée à l'ouverture (=, +, -, @ en tête de cellule).
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(texte)) texte = `'${texte}`;
  return /[";\n\r]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte;
}

export function versCsv(entetes: string[], lignes: Cellule[][]): string {
  const corps = [entetes, ...lignes].map((l) => l.map(cellule).join(";")).join("\r\n");
  return `﻿${corps}\r\n`;
}
