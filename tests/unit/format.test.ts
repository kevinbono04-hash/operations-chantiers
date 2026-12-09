import { describe, expect, it } from "vitest";
import { date, dateHeure, euros, ilYA, initiales, nombre, pourcent } from "@/lib/format";

// Intl utilise des espaces insécables : on les normalise pour comparer.
const n = (s: string) => s.replace(/[  ]/g, " ");

describe("formats d'affichage (section 7.7)", () => {
  it("montants : 1 234 567 €", () => {
    expect(n(euros(1_234_567))).toBe("1 234 567 €");
    expect(n(euros(75_400.4))).toBe("75 400 €");
    expect(n(euros(-3_200))).toBe("-3 200 €");
    expect(n(euros(12.5, true))).toBe("12,50 €");
    expect(n(euros("2400"))).toBe("2 400 €");
  });
  it("valeur absente : tiret", () => {
    expect(euros(null)).toBe("—");
    expect(euros(undefined)).toBe("—");
    expect(pourcent(null)).toBe("—");
    expect(date(null)).toBe("—");
  });
  it("pourcentages : 17,6 %", () => {
    expect(n(pourcent(17.575))).toBe("17,6 %");
    expect(n(pourcent(40, 0))).toBe("40 %");
  });
  it("nombres", () => {
    expect(n(nombre(12_345))).toBe("12 345");
  });
  it("dates : 09/12/2026, sans décalage de jour", () => {
    expect(date("2026-12-09")).toBe("09/12/2026");
    expect(date("2026-01-01")).toBe("01/01/2026");
    expect(dateHeure("2026-12-09T13:30:00Z")).toBe("09/12/2026 14:30");
  });
  it("il y a…", () => {
    const maintenant = new Date("2026-12-09T12:00:00Z");
    expect(ilYA("2026-12-09T11:59:40Z", maintenant)).toBe("à l'instant");
    expect(ilYA("2026-12-09T11:30:00Z", maintenant)).toBe("il y a 30 min");
    expect(ilYA("2026-12-09T10:00:00Z", maintenant)).toBe("il y a 2 h");
    expect(ilYA("2026-12-08T10:00:00Z", maintenant)).toBe("hier");
    expect(ilYA("2026-12-04T12:00:00Z", maintenant)).toBe("il y a 5 jours");
  });
  it("initiales", () => {
    expect(initiales("Claire Morel")).toBe("CM");
    expect(initiales("Sébastien")).toBe("S");
    expect(initiales("")).toBe("?");
  });
});
