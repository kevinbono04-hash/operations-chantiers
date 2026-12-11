import { describe, expect, it } from "vitest";
import { ajusterPrix, margeApresImprevus, prixConseille, provisionImprevus, totauxDevis } from "@/lib/calculs/devis";
import { dateEcheance, preparerEcheancier, type TrancheType } from "@/lib/calculs/echeancier";
import { elementsDuJour, instantParis, periodeAgenda } from "@/lib/semaine";

describe("prix conseillé et imprévus", () => {
  it("ajoute la provision au coût avant d'appliquer la marge minimale", () => {
    // 10 000 € de coûts + 5 % d'imprévus = 10 500 € ; 20 % de marge → 10 500 / 0,8 = 13 125 €
    expect(prixConseille(10_000, 5, 20)).toEqual({ provision: 500, coutRevient: 10_500, prixHt: 13_125 });
    expect(provisionImprevus(10_000, null)).toBe(0);
  });

  it("ne conseille rien sans coût ou sans marge minimale", () => {
    expect(prixConseille(0, 5, 20).prixHt).toBeNull();
    expect(prixConseille(10_000, 5, null).prixHt).toBeNull();
  });

  it("calcule la marge après imprévus", () => {
    expect(margeApresImprevus(13_125, 10_500)).toEqual({ margeHt: 2625, margePct: 20 });
    expect(margeApresImprevus(0, 100).margePct).toBeNull();
  });

  it("ajuste les prix au prix conseillé en gardant leurs écarts", () => {
    const lignes = [
      { quantite: 10, prixUnitaireHt: 100, coutUnitaire: 80 },
      { quantite: 1, prixUnitaireHt: 1000, coutUnitaire: 800 },
    ];
    const cout = totauxDevis(lignes, 10).coutTotal; // 1 600
    const vise = prixConseille(cout, 5, 20).prixHt!; // 1 680 / 0,8 = 2 100
    const ajustees = ajusterPrix(lignes, vise, 5, 20);
    expect(ajustees.map((l) => l.prixUnitaireHt)).toEqual([105, 1050]);
    expect(totauxDevis(ajustees, 10).totalHt).toBe(2100);
  });

  it("sans prix de départ, chaque ligne prend le prix de la marge visée imprévus compris", () => {
    const ajustees = ajusterPrix([{ quantite: 2, prixUnitaireHt: 0, coutUnitaire: 80 }], 0, 0, 20);
    expect(ajustees[0].prixUnitaireHt).toBe(100);
  });
});

describe("échéancier de facturation", () => {
  const tranches: TrancheType[] = [
    { libelle: "Acompte", moment: "Signature", type_facture: "Acompte", pct: 30 },
    { libelle: "Démarrage", moment: "Démarrage", type_facture: "Situation", pct: 20 },
    { libelle: "Mi-chantier", moment: "Mi-chantier", type_facture: "Situation", pct: 30 },
    { libelle: "Réception", moment: "Réception", type_facture: "Solde", pct: 20 },
  ];

  it("découpe le devis HT et retombe exactement sur le total", () => {
    const f = preparerEcheancier(tranches, { montantHt: 33_333.33, tvaPct: 10, aujourdhui: "2026-12-10", debut: "2027-01-04", fin: "2027-03-01" });
    expect(f.map((x) => x.montantHt)).toEqual([10_000, 6666.67, 10_000, 6666.66]);
    expect(f.reduce((s, x) => s + x.montantHt, 0)).toBeCloseTo(33_333.33, 2);
    expect(f[0].montantTtc).toBe(11_000);
    expect(f.map((x) => x.date)).toEqual(["2026-12-10", "2027-01-04", "2027-02-01", "2027-03-01"]);
  });

  it("ramène les tranches à 100 % et ignore un devis nul", () => {
    const f = preparerEcheancier([tranches[0], tranches[3]], { montantHt: 1000, tvaPct: 20, aujourdhui: "2026-12-10", debut: null, fin: null });
    expect(f.map((x) => [x.pct, x.montantHt])).toEqual([[60, 600], [40, 400]]);
    expect(preparerEcheancier(tranches, { montantHt: 0, tvaPct: 20, aujourdhui: "2026-12-10", debut: null, fin: null })).toEqual([]);
  });

  it("ne date jamais une tranche dans le passé", () => {
    expect(dateEcheance("Démarrage", "2026-12-10", "2026-11-01", "2027-02-01")).toBe("2026-12-10");
    expect(dateEcheance("Réception", "2026-12-10", null, null)).toBe("2026-12-10");
  });
});

describe("agenda à la semaine et au mois", () => {
  it("cale la semaine du lundi au dimanche", () => {
    const p = periodeAgenda("semaine", "2026-12-10");
    expect([p.debut, p.fin, p.jours.length, p.precedent, p.suivant]).toEqual(["2026-12-07", "2026-12-13", 7, "2026-12-03", "2026-12-17"]);
    expect(p.titre).toBe("Semaine du 7 au 13 décembre 2026");
    expect(periodeAgenda("semaine", "2026-12-31").titre).toBe("Semaine du 28 décembre au 3 janvier 2027");
  });

  it("montre le mois en semaines complètes", () => {
    const p = periodeAgenda("mois", "2026-12-10");
    expect([p.debut, p.fin, p.jours.length, p.titre]).toEqual(["2026-11-30", "2027-01-03", 35, "Décembre 2026"]);
    expect(periodeAgenda("mois", "2027-01-31").precedent).toBe("2026-12-31");
    expect(periodeAgenda("mois", "2027-01-31").suivant).toBe("2027-02-28");
  });

  it("place les rendez-vous à heure fixe en tête, dans l'ordre des heures", () => {
    const jour = elementsDuJour(
      [
        { date: "2026-12-10", type: "tache", titre: "Poser la faïence" },
        { date: "2026-12-10", type: "rdv", titre: "Banque", heure: "14:00" },
        { date: "2026-12-10", type: "rdv", titre: "Réunion de chantier", heure: "08:30" },
        { date: "2026-12-11", type: "rdv", titre: "Autre jour", heure: "07:00" },
      ],
      "2026-12-10",
    );
    expect(jour.map((e) => e.titre)).toEqual(["Réunion de chantier", "Banque", "Poser la faïence"]);
  });

  it("donne l'heure de Paris avec le bon décalage hiver et été", () => {
    expect(instantParis("2026-12-10", "09:30")).toBe("2026-12-10T09:30:00+01:00");
    expect(instantParis("2027-07-01", "09:30")).toBe("2027-07-01T09:30:00+02:00");
  });
});
