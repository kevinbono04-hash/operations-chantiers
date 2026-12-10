import { describe, expect, it } from "vitest";
import { joursEntre, echeancesProches } from "@/lib/calculs/echeances";
import { calculerHypotheses, coutFinancement, valeursRetenues } from "@/lib/calculs/operation";
import { evaluerRegles } from "@/lib/calculs/regles";
import { calculerScenario, scenariosParDefaut } from "@/lib/calculs/scenarios";
import { versCsv } from "@/lib/csv";
import { filtrerOperations, lireFiltres, paramsFiltres, valeursDistinctes, type OperationListe } from "@/lib/liste-operations";
import { etapeOperation, NOMS_ETAPES, rangEtape, statutPourEtape, STATUTS_OPERATION } from "@/lib/operations";

// Exemple D-011, exprimé avec les hypothèses de l'opération (pourcentages).
const HYPOTHESES = {
  prixDemande: 320_000,
  offreCible: 300_000,
  surfaceM2: 80,
  fraisNotairePct: 3, // 9 000 €
  travaux: 100_000,
  financement: 15_000,
  portage: 5_000,
  reventeFai: 520_000,
  fraisVentePct: 3, // 15 600 €
  dureeMois: 10,
};

describe("coutFinancement : mini-calculateur", () => {
  it("400 000 € à 4,5 % pendant 10 mois + 2 000 € de frais = 17 000 €", () => {
    expect(coutFinancement(400_000, 4.5, 10, 2_000)).toBe(17_000);
  });
  it("sans frais : intérêts simples seuls", () => {
    expect(coutFinancement(240_000, 5, 6)).toBe(6_000);
  });
  it("vide si le montant, le taux ou la durée manque (pas de chiffre inventé)", () => {
    expect(coutFinancement(null, 4.5, 10, 0)).toBeNull();
    expect(coutFinancement(400_000, null, 10, 0)).toBeNull();
    expect(coutFinancement(400_000, 4.5, null, 0)).toBeNull();
  });
});

describe("valeursRetenues : hypothèses de l'opération", () => {
  it("les pourcentages redonnent l'exemple D-011", () => {
    const r = calculerHypotheses({ ...HYPOTHESES, regimeTva: "marge" }, 20);
    expect(r.retenues.fraisNotaire).toBe(9_000);
    expect(r.retenues.fraisVente).toBe(15_600);
    expect(r.coutTotal).toBe(429_000);
    expect(r.benefice).toBe(75_400);
    expect(Math.round(r.beneficeAvecTva ?? 0)).toBe(41_333);
  });

  it("le notaire suit l'offre : baisser l'offre baisse les frais", () => {
    const r = valeursRetenues({ ...HYPOTHESES, offreCible: 280_000 });
    expect(r.fraisNotaire).toBe(8_400);
  });

  it("un montant saisi l'emporte sur le pourcentage", () => {
    const r = valeursRetenues({ ...HYPOTHESES, fraisNotaire: 12_000, fraisVente: 10_000 });
    expect(r.fraisNotaire).toBe(12_000);
    expect(r.fraisVente).toBe(10_000);
  });

  it("financement calculé : remplace le montant saisi", () => {
    const r = valeursRetenues({
      ...HYPOTHESES,
      financementCalcule: true,
      montantEmprunte: 400_000,
      tauxCreditAnnuel: 4.5,
      fraisFinancement: 2_000,
    });
    expect(r.financement).toBe(17_000);
  });

  it("financement calculé sans taux : vide, jamais inventé", () => {
    const r = valeursRetenues({ ...HYPOTHESES, financementCalcule: true, montantEmprunte: 400_000 });
    expect(r.financement).toBeNull();
  });

  it("mode lots : revente = somme des lots, frais au % si non saisis", () => {
    const r = valeursRetenues({
      ...HYPOTHESES,
      modeRevente: "lots",
      reventeFai: 999_999, // ignorée en mode lots
      lots: [
        { prixVenteFai: 330_000, fraisVente: 9_900 },
        { prixVenteFai: 320_000, fraisVente: null }, // 3 % = 9 600
        { prixVenteFai: null, fraisVente: null },
      ],
    });
    expect(r.reventeFai).toBe(650_000);
    expect(r.fraisVente).toBe(19_500);
  });

  it("mode lots sans aucun lot : revente vide", () => {
    const r = valeursRetenues({ ...HYPOTHESES, modeRevente: "lots", lots: [] });
    expect(r.reventeFai).toBeNull();
    expect(r.fraisVente).toBeNull();
  });
});

describe("evaluerRegles : pastilles", () => {
  const seuils = { margeMinPct: 15, beneficeMin: 70_000, dureeMaxMois: 12, apportMax: null };

  it("exemple D-011 : marge 17,6 % et bénéfice 75 400 € au vert, durée 10 mois au vert", () => {
    const r = calculerHypotheses(HYPOTHESES, 20);
    const regles = evaluerRegles(r, 10, seuils);
    expect(regles.map((x) => [x.cle, x.etat])).toEqual([
      ["immo_marge_min", "ok"],
      ["immo_benefice_min", "ok"],
      ["immo_duree_max_mois", "ok"],
    ]);
  });

  it("au rouge sous les seuils, inconnu sans chiffre", () => {
    const regles = evaluerRegles({ margePct: 10.4, benefice: null, capitalNecessaire: 150_000 }, 14, {
      ...seuils,
      apportMax: 100_000,
    });
    expect(regles.map((x) => x.etat)).toEqual(["alerte", "inconnu", "alerte", "alerte"]);
  });

  it("une règle sans seuil défini n'est pas affichée", () => {
    expect(evaluerRegles({ margePct: 20, benefice: 1, capitalNecessaire: 1 }, 1, {
      margeMinPct: null,
      beneficeMin: null,
      dureeMaxMois: null,
      apportMax: null,
    })).toEqual([]);
  });
});

describe("scenariosParDefaut", () => {
  const ecarts = {
    prudentBaisseRevente: 5,
    prudentHausseTravaux: 10,
    prudentDureeSupMois: 3,
    optimisteHausseRevente: 5,
    optimisteBaisseTravaux: 5,
  };

  it("Cible = l'opération telle quelle", () => {
    const s = scenariosParDefaut(HYPOTHESES, ecarts).Cible;
    expect(s).toEqual({
      prixAchat: 300_000,
      fraisNotaire: 9_000,
      travaux: 100_000,
      financement: 15_000,
      portage: 5_000,
      reventeFai: 520_000,
      fraisVente: 15_600,
      dureeMois: 10,
    });
  });

  it("Prudent : revente −5 %, travaux +10 %, 3 mois de plus (financement et portage au prorata)", () => {
    const s = scenariosParDefaut(HYPOTHESES, ecarts).Prudent;
    expect(s.reventeFai).toBe(494_000);
    expect(s.fraisVente).toBe(14_820);
    expect(s.travaux).toBe(110_000);
    expect(s.dureeMois).toBe(13);
    expect(s.financement).toBe(19_500);
    expect(s.portage).toBe(6_500);
  });

  it("Optimiste : revente +5 %, travaux −5 %, même durée", () => {
    const s = scenariosParDefaut(HYPOTHESES, ecarts).Optimiste;
    expect(s.reventeFai).toBe(546_000);
    expect(s.travaux).toBe(95_000);
    expect(s.dureeMois).toBe(10);
    expect(s.financement).toBe(15_000);
  });

  it("financement calculé : recalculé sur la durée du scénario", () => {
    const s = scenariosParDefaut(
      { ...HYPOTHESES, financementCalcule: true, montantEmprunte: 400_000, tauxCreditAnnuel: 4.5, fraisFinancement: 2_000 },
      ecarts,
    ).Prudent;
    expect(s.financement).toBe(21_500); // 400 000 × 4,5 % × 13/12 + 2 000
  });

  it("le prudent gagne moins que la cible, l'optimiste plus", () => {
    const tous = scenariosParDefaut(HYPOTHESES, ecarts);
    const b = (n: keyof typeof tous) => calculerScenario(tous[n], {}, 20).benefice ?? 0;
    expect(b("Prudent")).toBeLessThan(b("Cible"));
    expect(b("Optimiste")).toBeGreaterThan(b("Cible"));
    expect(b("Cible")).toBe(75_400);
  });
});

describe("étapes d'une opération (D-073)", () => {
  it("regroupe les 12 statuts en 6 étapes, abandonné hors parcours", () => {
    expect(STATUTS_OPERATION.map(rangEtape)).toEqual([0, 0, 1, 1, 1, 2, 2, 3, 3, 4, 5, null]);
    expect(etapeOperation("Compromis")).toBe("Financement");
    expect(etapeOperation("Abandonné")).toBe("Abandonnée");
    expect(NOMS_ETAPES).toHaveLength(7);
  });

  it("garde le jalon actuel s'il appartient déjà à l'étape visée", () => {
    expect(statutPourEtape("Analyse", "Visité")).toBe("Visité");
    expect(statutPourEtape("Financement", "Visité")).toBe("Offre acceptée");
    expect(statutPourEtape("Travaux", "Compromis")).toBe("Acheté");
    expect(statutPourEtape("Abandonnée", "Nouveau")).toBe("Abandonné");
  });
});

describe("echeancesProches", () => {
  const op = {
    statut: "Compromis",
    echeance: "2026-12-01",
    prochaine_action: "Lever la condition de prêt",
    date_compromis: "2026-11-20",
    date_fin_conditions: "2026-12-14",
    date_acte_achat: "2027-01-23",
  };

  it("compte les jours entre deux dates", () => {
    expect(joursEntre("2026-12-09", "2026-12-14")).toBe(5);
    expect(joursEntre("2026-12-09", "2026-12-01")).toBe(-8);
  });

  it("garde les dates des 7 prochains jours et l'échéance dépassée", () => {
    expect(echeancesProches(op, "2026-12-09", 7)).toEqual([
      { libelle: "Échéance : Lever la condition de prêt", date: "2026-12-01", joursRestants: -8 },
      { libelle: "Fin des conditions suspensives", date: "2026-12-14", joursRestants: 5 },
    ]);
  });

  it("rien pour une opération vendue ou abandonnée", () => {
    expect(echeancesProches({ ...op, statut: "Vendu" }, "2026-12-09", 7)).toEqual([]);
  });
});

describe("versCsv", () => {
  it("point-virgule, virgule décimale, BOM et guillemets échappés", () => {
    const csv = versCsv(["Réf.", "Bien", "Marge"], [["IM-001", 'Villa "Les Pins"; vue mer', 17.575], ["IM-002", null, null]]);
    expect(csv).toBe('﻿Réf.;Bien;Marge\r\nIM-001;"Villa ""Les Pins""; vue mer";17,58\r\nIM-002;;\r\n');
  });

  it("neutralise les formules à l'ouverture dans Excel", () => {
    expect(versCsv(["A"], [["=1+1"]])).toBe("﻿A\r\n'=1+1\r\n");
  });
});

describe("liste des opérations : filtres et tris", () => {
  const op = (o: Partial<OperationListe>): OperationListe => ({
    ref: null, titre: null, ville: null, type: null, statut: "Nouveau", potentiel: null,
    responsable_id: null, marge_pct: null, benefice: null, echeance: null, updated_at: null, ...o,
  });
  const ops = [
    op({ ref: "IM-002", titre: "Studio", ville: "Nice", type: "Appartement", marge_pct: 12, benefice: 20000, echeance: "2026-12-20", responsable_id: "a" }),
    op({ ref: "IM-010", titre: "Villa Èze", ville: "Èze", type: "Villa", marge_pct: 25, benefice: 150000, potentiel: "Fort", statut: "Analysé" }),
    op({ ref: "IM-009", titre: "Local", ville: "Menton", type: "Local", marge_pct: null, benefice: null, echeance: "2026-12-12", responsable_id: "b" }),
  ];
  const base = lireFiltres({});

  it("tri par défaut : référence décroissante, numérique (IM-010 avant IM-009)", () => {
    expect(filtrerOperations(ops, base).map((o) => o.ref)).toEqual(["IM-010", "IM-009", "IM-002"]);
  });
  it("recherche sans accents ni majuscules", () => {
    expect(filtrerOperations(ops, { ...base, q: "eze" }).map((o) => o.ref)).toEqual(["IM-010"]);
    expect(filtrerOperations(ops, { ...base, q: "MENTON" }).map((o) => o.ref)).toEqual(["IM-009"]);
  });
  it("filtres cumulés : ville, type, potentiel, statut, responsable (dont « aucun »)", () => {
    expect(filtrerOperations(ops, { ...base, ville: "Nice", type: "Appartement" })).toHaveLength(1);
    expect(filtrerOperations(ops, { ...base, potentiel: "Fort" }).map((o) => o.ref)).toEqual(["IM-010"]);
    expect(filtrerOperations(ops, { ...base, statut: "Analysé" }).map((o) => o.ref)).toEqual(["IM-010"]);
    expect(filtrerOperations(ops, { ...base, statut: "Analysé" }, true)).toHaveLength(3);
    expect(filtrerOperations(ops, { ...base, responsable: "aucun" }).map((o) => o.ref)).toEqual(["IM-010"]);
    expect(filtrerOperations(ops, { ...base, responsable: "b" }).map((o) => o.ref)).toEqual(["IM-009"]);
  });
  it("tris marge et bénéfice : les inconnus en dernier", () => {
    expect(filtrerOperations(ops, { ...base, tri: "marge" }).map((o) => o.ref)).toEqual(["IM-010", "IM-002", "IM-009"]);
    expect(filtrerOperations(ops, { ...base, tri: "benefice" }).map((o) => o.ref)).toEqual(["IM-010", "IM-002", "IM-009"]);
  });
  it("tri échéance : la plus proche d'abord, sans échéance en dernier", () => {
    expect(filtrerOperations(ops, { ...base, tri: "echeance" }).map((o) => o.ref)).toEqual(["IM-009", "IM-002", "IM-010"]);
  });
  it("lireFiltres : tri inconnu → défaut ; paramsFiltres omet le vide et le tri par défaut", () => {
    expect(lireFiltres({ tri: "n'importe quoi", ville: ["a", "b"] })).toMatchObject({ tri: "recent", ville: "" });
    expect(paramsFiltres({ ...base, ville: "Nice" }, { vue: "kanban" }).toString()).toBe("ville=Nice&vue=kanban");
  });
  it("valeursDistinctes : sans doublon ni vide, ordre français", () => {
    expect(valeursDistinctes(["Nice", null, "Èze", "Nice", "Antibes"])).toEqual(["Antibes", "Èze", "Nice"]);
  });
});
