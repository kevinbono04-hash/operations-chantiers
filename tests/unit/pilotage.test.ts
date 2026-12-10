import { describe, expect, it } from "vitest";
import { bornesMois, bornesSemaine, libelleIndicateur, progressionPct, rythmeAttenduPct } from "@/lib/pilotage";

describe("Objectifs : progression et rythme", () => {
  it("borne la progression entre 0 et 100 %", () => {
    expect(progressionPct(30, 120)).toBe(25);
    expect(progressionPct(150, 100)).toBe(100);
    expect(progressionPct(null, 10)).toBe(0);
    expect(progressionPct(5, 0)).toBeNull();
    expect(progressionPct(5, null)).toBeNull();
  });

  it("calcule la part de la période écoulée, jour courant inclus", () => {
    expect(rythmeAttenduPct("2026-12-01", "2026-12-31", "2026-12-01")).toBeCloseTo((1 / 31) * 100, 5);
    expect(rythmeAttenduPct("2026-12-01", "2026-12-31", "2026-12-10")).toBeCloseTo((10 / 31) * 100, 5);
    expect(rythmeAttenduPct("2026-12-01", "2026-12-31", "2026-12-31")).toBe(100);
    expect(rythmeAttenduPct("2026-12-01", "2026-12-31", "2027-01-15")).toBe(100);
    expect(rythmeAttenduPct("2026-12-01", "2026-12-31", "2026-11-20")).toBe(0);
  });

  it("traverse le changement d'heure sans décalage", () => {
    expect(rythmeAttenduPct("2027-03-01", "2027-03-31", "2027-03-31")).toBe(100);
    expect(rythmeAttenduPct("2027-03-28", "2027-03-29", "2027-03-28")).toBe(50);
  });
});

describe("Périodes", () => {
  it("donne le premier et le dernier jour du mois", () => {
    expect(bornesMois("2026-12-10")).toEqual({ debut: "2026-12-01", fin: "2026-12-31" });
    expect(bornesMois("2028-02-15")).toEqual({ debut: "2028-02-01", fin: "2028-02-29" });
    expect(bornesMois("2027-02-03")).toEqual({ debut: "2027-02-01", fin: "2027-02-28" });
  });

  it("donne le lundi et le dimanche de la semaine", () => {
    expect(bornesSemaine("2026-12-10")).toEqual({ debut: "2026-12-07", fin: "2026-12-13" });
    expect(bornesSemaine("2026-12-07")).toEqual({ debut: "2026-12-07", fin: "2026-12-13" });
    expect(bornesSemaine("2026-12-13")).toEqual({ debut: "2026-12-07", fin: "2026-12-13" });
    expect(bornesSemaine("2027-01-01")).toEqual({ debut: "2026-12-28", fin: "2027-01-03" });
  });
});

it("nomme les indicateurs en français", () => {
  expect(libelleIndicateur("chiffre_affaires_ht")).toBe("Chiffre d'affaires HT");
  expect(libelleIndicateur("inconnu")).toBe("inconnu");
});
