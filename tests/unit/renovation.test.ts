import { describe, expect, it } from "vitest";
import { depuisSaisieLocale, ETAPES_LEAD, fourchetteBudget, versSaisieLocale } from "@/lib/renovation";

const esp = (t: string | null) => t?.replace(/[\s  ]/g, " ");

describe("rénovation : utilitaires", () => {
  it("compte 9 étapes, de Nouveau à Perdu", () => {
    expect(ETAPES_LEAD).toHaveLength(9);
    expect(ETAPES_LEAD[0]).toBe("Nouveau");
    expect(ETAPES_LEAD.at(-1)).toBe("Perdu");
  });

  it("affiche le budget estimé en fourchette", () => {
    expect(esp(fourchetteBudget(20000, 35000))).toBe("20 000 € – 35 000 €");
    expect(esp(fourchetteBudget(20000, null))).toBe("à partir de 20 000 €");
    expect(esp(fourchetteBudget(null, 35000))).toBe("jusqu'à 35 000 €");
    expect(esp(fourchetteBudget(30000, 30000))).toBe("30 000 €");
    expect(fourchetteBudget(null, null)).toBeNull();
  });

  it("convertit l'heure de Paris saisie en instant UTC, et retour (été comme hiver)", () => {
    expect(depuisSaisieLocale("2026-07-01T09:30")).toBe("2026-07-01T07:30:00.000Z");
    expect(depuisSaisieLocale("2026-12-10T09:30")).toBe("2026-12-10T08:30:00.000Z");
    expect(versSaisieLocale("2026-07-01T07:30:00.000Z")).toBe("2026-07-01T09:30");
    expect(versSaisieLocale(null)).toBe("");
    expect(depuisSaisieLocale("")).toBeNull();
  });
});
