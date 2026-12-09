import { describe, expect, it } from "vitest";
import { consommationBudgetPct, resteAEncaisser, resteAuBudget } from "@/lib/calculs/chantier";
import { calculerLead } from "@/lib/calculs/lead";

describe("calculerLead (section 4)", () => {
  it("coût direct, marge brute, marge % et marge pondérée", () => {
    const r = calculerLead({ materiaux: 10_000, mainOeuvre: 8_000, sousTraitance: 5_000, autresCouts: 1_000, devisHt: 40_000, probabilitePct: 50 });
    expect(r.coutDirect).toBe(24_000);
    expect(r.margeBrute).toBe(16_000);
    expect(r.margePct).toBe(40);
    expect(r.margePonderee).toBe(8_000);
  });

  it("coûts partiels : les absents valent zéro", () => {
    expect(calculerLead({ materiaux: 5_000, devisHt: 10_000, probabilitePct: 100 }).coutDirect).toBe(5_000);
  });

  it("aucun coût saisi : pas de coût direct ni de marge", () => {
    const r = calculerLead({ devisHt: 10_000, probabilitePct: 50 });
    expect(r.coutDirect).toBeNull();
    expect(r.margeBrute).toBeNull();
    expect(r.margePonderee).toBeNull();
  });

  it("devis absent ou nul : pas de marge %", () => {
    expect(calculerLead({ materiaux: 1_000, devisHt: null, probabilitePct: 50 }).margePct).toBeNull();
    expect(calculerLead({ materiaux: 1_000, devisHt: 0, probabilitePct: 50 }).margePct).toBeNull();
  });

  it("probabilité 0 % : marge pondérée nulle", () => {
    expect(calculerLead({ materiaux: 1_000, devisHt: 2_000, probabilitePct: 0 }).margePonderee).toBe(0);
  });
});

describe("calculs de chantier", () => {
  it("reste au budget = budget − dépensé − engagé", () => {
    expect(resteAuBudget(92_000, 37_880, 6_900)).toBe(47_220);
    expect(resteAuBudget(34_000, 29_300, 7_900)).toBe(-3_200);
    expect(resteAuBudget(null, 1_000, 0)).toBeNull();
  });

  it("reste à encaisser = facturé TTC − encaissé", () => {
    expect(resteAEncaisser(41_140, 22_440)).toBe(18_700);
  });

  it("budget consommé en %", () => {
    expect(consommationBudgetPct(50_000, 20_000, 5_000)).toBe(50);
    expect(consommationBudgetPct(0, 1, 1)).toBeNull();
    expect(consommationBudgetPct(null, 1, 1)).toBeNull();
  });
});
