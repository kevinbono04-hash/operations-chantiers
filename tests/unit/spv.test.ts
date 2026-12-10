import { describe, expect, it } from "vitest";
import { avancementEtapes, remunerationClub, repartitionSpv } from "@/lib/calculs/spv";

const apports = [
  { id: "a", nom: "Famille Ravel", montant: 60_000, verse_le: "2026-01-01", operateur: false },
  { id: "b", nom: "Gérard Fontaine", montant: 40_000, verse_le: "2026-01-01", operateur: false },
];
// Un an pile entre le versement et la revente : rendement prioritaire = taux × apport.
const base = { apports, dateFin: "2027-01-01", dureeMois: 12, tauxPrioritaire: 8, partSurplusInvestisseurs: 50 };

describe("répartition des gains d'un SPV", () => {
  it("bénéfice suffisant : apport, rendement prioritaire, puis partage du surplus", () => {
    const r = repartitionSpv({ ...base, benefice: 30_000 });
    // Prioritaire : 4 800 + 3 200 = 8 000 ; surplus 22 000 : 11 000 aux investisseurs, 11 000 à l'opérateur.
    expect(r.totalPrioritaire).toBe(8_000);
    expect(r.surplus).toBe(22_000);
    expect(r.lignes[0]).toMatchObject({ part: 60, prioritaire: 4_800, surplus: 6_600, gain: 11_400, recoit: 71_400, rendementPct: 19 });
    expect(r.lignes[1]).toMatchObject({ part: 40, prioritaire: 3_200, surplus: 4_400, gain: 7_600, recoit: 47_600 });
    expect(r.remunerationOperateur).toBe(11_000);
    expect(r.prioritaireComplet).toBe(true);
  });

  it("la somme des gains retombe toujours sur le bénéfice", () => {
    const r = repartitionSpv({ ...base, benefice: 33_333.33, partSurplusInvestisseurs: 70 });
    const total = r.lignes.reduce((s, l) => s + l.gain, 0) + r.remunerationOperateur;
    expect(total).toBeCloseTo(33_333.33, 2);
  });

  it("bénéfice insuffisant : le rendement prioritaire est servi au prorata, rien pour l'opérateur", () => {
    const r = repartitionSpv({ ...base, benefice: 4_000 });
    expect(r.prioritaireComplet).toBe(false);
    expect(r.lignes.map((l) => l.prioritaire)).toEqual([2_400, 1_600]);
    expect(r.surplus).toBe(0);
    expect(r.remunerationOperateur).toBe(0);
  });

  it("perte : supportée au prorata du capital", () => {
    const r = repartitionSpv({ ...base, benefice: -10_000 });
    expect(r.lignes.map((l) => l.gain)).toEqual([-6_000, -4_000]);
    expect(r.lignes[0].recoit).toBe(54_000);
    expect(r.remunerationOperateur).toBe(0);
  });

  it("sans date de versement : la durée prévue de l'opération", () => {
    const r = repartitionSpv({ ...base, apports: [{ ...apports[0], verse_le: null }], dureeMois: 6, benefice: 50_000 });
    expect(r.lignes[0].prioritaire).toBe(2_400); // 60 000 × 8 % × 6 mois
  });

  it("l'apport de l'opérateur est traité comme celui d'un investisseur", () => {
    const r = repartitionSpv({ ...base, apports: [...apports, { id: "o", nom: "AM INVEST", montant: 100_000, verse_le: "2026-01-01", operateur: true }], benefice: 40_000 });
    expect(r.lignes[2]).toMatchObject({ part: 50, prioritaire: 8_000 });
    expect(r.remunerationOperateur).toBe(12_000); // (40 000 − 16 000) × 50 %
  });
});

describe("accompagnement Club", () => {
  it("rémunération selon la formule", () => {
    expect(remunerationClub({ formule: "Honoraires fixes", honoraires: 12_000, pourcentage: null, benefice: -5_000 })).toBe(12_000);
    expect(remunerationClub({ formule: "Pourcentage de la marge", honoraires: null, pourcentage: 20, benefice: 80_000 })).toBe(16_000);
    expect(remunerationClub({ formule: "Pourcentage de la marge", honoraires: null, pourcentage: 20, benefice: -10_000 })).toBe(0);
    expect(remunerationClub({ formule: "Participation au capital", honoraires: null, pourcentage: 25, benefice: -10_000 })).toBe(-2_500);
  });

  it("avancement des étapes", () => {
    const a = avancementEtapes([{ statut: "Faite" }, { statut: "Faite" }, { statut: "En cours" }, { statut: "À faire" }]);
    expect(a).toMatchObject({ faites: 2, total: 4, pct: 50, enCours: { statut: "En cours" } });
  });
});
