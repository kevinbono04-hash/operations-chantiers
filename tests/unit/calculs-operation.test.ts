import { describe, expect, it } from "vitest";
import { calculerOperation, fraisParDefaut } from "@/lib/calculs/operation";

// Exemple chiffré de la décision D-011 (docs/decisions.md).
const EXEMPLE = {
  prixDemande: 320_000,
  offreCible: 300_000,
  surfaceM2: 80,
  fraisNotaire: 9_000,
  travaux: 100_000,
  financement: 15_000,
  portage: 5_000,
  reventeFai: 520_000,
  fraisVente: 15_600,
  tvaTauxPct: 20,
};

describe("calculerOperation : exemple D-011", () => {
  it("coût total, revente nette, bénéfice et marge sans TVA", () => {
    const r = calculerOperation({ ...EXEMPLE, regimeTva: "marge" });
    expect(r.prixAchat).toBe(300_000);
    expect(r.coutTotal).toBe(429_000);
    expect(r.reventeNette).toBe(504_400);
    expect(r.benefice).toBe(75_400);
    expect(r.margePct).toBeCloseTo(17.58, 2);
  });

  it("TVA sur marge : 34 067 € de TVA, 41 333 € de bénéfice, 9,6 %", () => {
    const r = calculerOperation({ ...EXEMPLE, regimeTva: "marge" });
    expect(Math.round(r.tvaDue ?? 0)).toBe(34_067);
    expect(Math.round(r.beneficeAvecTva ?? 0)).toBe(41_333);
    expect(r.margeAvecTvaPct).toBeCloseTo(9.63, 2);
  });

  it("TVA sur prix total : 67 400 € de TVA, 8 000 € de bénéfice, 1,9 %", () => {
    const r = calculerOperation({ ...EXEMPLE, regimeTva: "prix_total" });
    expect(Math.round(r.tvaDue ?? 0)).toBe(67_400);
    expect(Math.round(r.beneficeAvecTva ?? 0)).toBe(8_000);
    expect(r.margeAvecTvaPct).toBeCloseTo(1.86, 2);
  });
});

describe("calculerOperation : règles de la section 4", () => {
  it("prend le prix demandé quand l'offre cible est vide", () => {
    const r = calculerOperation({ ...EXEMPLE, offreCible: null });
    expect(r.prixAchat).toBe(320_000);
    expect(r.coutTotal).toBe(449_000);
  });

  it("prix au m² = prix demandé / surface", () => {
    expect(calculerOperation(EXEMPLE).prixM2).toBe(4_000);
    expect(calculerOperation({ ...EXEMPLE, surfaceM2: 0 }).prixM2).toBeNull();
    expect(calculerOperation({ ...EXEMPLE, surfaceM2: null }).prixM2).toBeNull();
  });

  it("les frais absents comptent pour zéro", () => {
    const r = calculerOperation({ prixDemande: 200_000, offreCible: null, reventeFai: 260_000, tvaTauxPct: 20 });
    expect(r.coutTotal).toBe(200_000);
    expect(r.benefice).toBe(60_000);
    expect(r.margePct).toBe(30);
  });

  it("sans prix ni revente, aucun chiffre n'est inventé", () => {
    const r = calculerOperation({ prixDemande: null, offreCible: null, reventeFai: null, tvaTauxPct: 20 });
    expect(r.coutTotal).toBeNull();
    expect(r.benefice).toBeNull();
    expect(r.margePct).toBeNull();
    expect(r.tvaDue).toBeNull();
    const sansRevente = calculerOperation({ ...EXEMPLE, reventeFai: null });
    expect(sansRevente.coutTotal).toBe(429_000);
    expect(sansRevente.benefice).toBeNull();
  });

  it("TVA sur marge jamais négative quand la revente est sous le prix d'achat", () => {
    const r = calculerOperation({ ...EXEMPLE, reventeFai: 280_000, fraisVente: 0, regimeTva: "marge" });
    expect(r.tvaDue).toBe(0);
    expect(r.beneficeAvecTva).toBe(r.benefice);
  });

  it("le régime par défaut est la TVA sur marge", () => {
    expect(calculerOperation(EXEMPLE).tvaDue).toBeCloseTo(calculerOperation({ ...EXEMPLE, regimeTva: "marge" }).tvaDue ?? 0, 6);
  });

  it("sans taux de TVA, pas de lecture avec TVA", () => {
    const r = calculerOperation({ ...EXEMPLE, tvaTauxPct: null });
    expect(r.tvaDue).toBeNull();
    expect(r.beneficeAvecTva).toBeNull();
  });

  it("capital nécessaire = apport, sinon coût total − emprunt", () => {
    expect(calculerOperation({ ...EXEMPLE, apport: 90_000 }).capitalNecessaire).toBe(90_000);
    expect(calculerOperation({ ...EXEMPLE, montantEmprunte: 340_000 }).capitalNecessaire).toBe(89_000);
    expect(calculerOperation(EXEMPLE).capitalNecessaire).toBeNull();
  });
});

describe("fraisParDefaut (hypothèses réglables, D-012)", () => {
  it("3 % de 300 000 € = 9 000 €", () => {
    expect(fraisParDefaut(300_000, 3)).toBe(9_000);
  });
  it("arrondit à l'euro", () => {
    expect(fraisParDefaut(520_000, 3)).toBe(15_600);
    expect(fraisParDefaut(333_333, 3)).toBe(10_000);
  });
  it("base ou taux absent : pas de valeur", () => {
    expect(fraisParDefaut(null, 3)).toBeNull();
    expect(fraisParDefaut(300_000, null)).toBeNull();
  });
});
