import { describe, expect, it } from "vitest";
import { heuresAvantDevis, prixParLaMarge, sousTotauxParLot, totalLigne, totauxDevis } from "@/lib/calculs/devis";
import { depuisTtc, factureAcompte, factureEnRetard, montantTva, resteAEncaisser, statutFacture, validationRequise } from "@/lib/calculs/finances";

describe("devis", () => {
  const lignes = [
    { lot: "Plomberie", quantite: 1, prixUnitaireHt: 3000, coutUnitaire: 2000 },
    { lot: "Peinture", quantite: 40, prixUnitaireHt: 25, coutUnitaire: 15 },
  ];

  it("totaux identiques à la base (TVA 10 %, acompte 30 %)", () => {
    expect(totauxDevis(lignes, 10, 30)).toEqual({ totalHt: 4000, coutTotal: 2600, margeHt: 1400, margePct: 35, tva: 400, totalTtc: 4400, acompteTtc: 1320 });
  });

  it("arrondit chaque ligne au centime avant d'additionner", () => {
    expect(totalLigne(3, 33.333)).toBe(100);
    expect(totauxDevis([{ quantite: 3, prixUnitaireHt: 33.333 }, { quantite: 0.5, prixUnitaireHt: 10.01 }], 20).totalHt).toBe(105.01);
  });

  it("devis vide ou sans coût : pas de marge en pourcentage inventée", () => {
    expect(totauxDevis([], 20).margePct).toBeNull();
    expect(totauxDevis([{ quantite: 1, prixUnitaireHt: 100 }], 20)).toMatchObject({ coutTotal: 0, margePct: 100, totalTtc: 120 });
  });

  it("sous-totaux par lot dans l'ordre, lignes sans lot en « Divers »", () => {
    expect(sousTotauxParLot([...lignes, { lot: "Plomberie", quantite: 2, prixUnitaireHt: 50, coutUnitaire: 30 }, { lot: " ", quantite: 1, prixUnitaireHt: 10 }])).toEqual([
      { lot: "Plomberie", totalHt: 3100, coutTotal: 2060 },
      { lot: "Peinture", totalHt: 1000, coutTotal: 600 },
      { lot: "Divers", totalHt: 10, coutTotal: 0 },
    ]);
  });

  it("prix par la marge : coût 800 € à 20 % de marge = 1 000 €", () => {
    expect(prixParLaMarge(800, 20)).toBe(1000);
    expect(prixParLaMarge(100, 0)).toBe(100);
    expect(prixParLaMarge(100, 100)).toBeNull();
    expect(prixParLaMarge(-1, 20)).toBeNull();
  });

  it("compte à rebours de 72 h après la visite", () => {
    const visite = "2026-12-07T10:00:00Z";
    expect(heuresAvantDevis(visite, 72, new Date("2026-12-08T10:00:00Z"))).toBe(48);
    expect(heuresAvantDevis(visite, 72, new Date("2026-12-10T12:00:00Z"))).toBe(-2);
    expect(heuresAvantDevis(null, 72)).toBeNull();
  });
});

describe("finances", () => {
  it("TVA et retour du TTC vers le HT", () => {
    expect(montantTva(2000, 20)).toBe(400);
    expect(depuisTtc(120, 20)).toEqual({ ht: 100, tva: 20 });
    expect(depuisTtc(49.99, 5.5)).toEqual({ ht: 47.38, tva: 2.61 });
  });

  it("seuil de validation : 2 000 € HT au-dessus de 1 500 €, et tout passe à 0 €", () => {
    expect(validationRequise(2000, 1500)).toBe(true);
    expect(validationRequise(1500, 1500)).toBe(false);
    expect(validationRequise(1, 0)).toBe(true);
    expect(validationRequise(1, null)).toBe(true);
  });

  it("statut d'une facture selon ses encaissements", () => {
    expect(statutFacture(1100, 500, "Émise")).toBe("Partiellement payée");
    expect(statutFacture(1100, 1100, "Partiellement payée")).toBe("Payée");
    expect(statutFacture(1100, 0, "Payée")).toBe("Émise");
    expect(statutFacture(1100, 0, "Brouillon")).toBe("Brouillon");
    expect(statutFacture(1100, 1100, "Annulée")).toBe("Annulée");
    expect(resteAEncaisser(1100, 500)).toBe(600);
    expect(resteAEncaisser(1100, 1200)).toBe(0);
  });

  it("facture d'acompte de 30 % sur un devis de 68 000 € HT à 10 %", () => {
    expect(factureAcompte(68000, 10, 30)).toEqual({ ht: 20400, ttc: 22440 });
  });

  it("retard d'une facture non payée", () => {
    expect(factureEnRetard("2026-12-01", "Émise", "2026-12-09")).toBe(true);
    expect(factureEnRetard("2026-12-01", "Payée", "2026-12-09")).toBe(false);
    expect(factureEnRetard("2026-12-20", "Émise", "2026-12-09")).toBe(false);
  });
});
