import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Un fichier « use server » ne peut exporter que des fonctions asynchrones : une constante
// exportée y fait planter toutes les pages qui utilisent ses actions (erreur 500).
const DOSSIER = join(process.cwd(), "src/app/actions");

describe("fichiers d'actions serveur", () => {
  for (const fichier of readdirSync(DOSSIER).filter((f) => f.endsWith(".ts"))) {
    it(`${fichier} n'exporte que des fonctions asynchrones (et des types)`, () => {
      const code = readFileSync(join(DOSSIER, fichier), "utf8");
      expect(code.trimStart().startsWith('"use server"')).toBe(true);
      const interdits = code.match(/^export\s+(const|let|var|class|enum|default|\{)[^\n]*/gm) ?? [];
      const nonAsync = code.match(/^export\s+function\s+\w+/gm) ?? [];
      expect([...interdits, ...nonAsync]).toEqual([]);
    });
  }
});
