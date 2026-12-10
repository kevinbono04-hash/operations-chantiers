import { describe, expect, it } from "vitest";
import { interetsFinancement, mouvementsAutomatiques, prevuReel, projeterTresorerie, soldeSociete, type Mouvement } from "@/lib/calculs/tresorerie";

const A = "societe-a";
const mvt = (date: string, montant: number): Mouvement => ({ societeId: A, date, montant, libelle: "test", source: "Saisi" });

describe("projeterTresorerie", () => {
  it("cumule les mouvements jour par jour, de aujourd'hui à l'horizon inclus", () => {
    const p = projeterTresorerie(10_000, [mvt("2026-12-12", -4_000), mvt("2026-12-15", 2_500)], "2026-12-10", 30);
    expect(p.points).toHaveLength(31);
    expect(p.points[0]).toEqual({ date: "2026-12-10", solde: 10_000 });
    expect(p.points[2]).toEqual({ date: "2026-12-12", solde: 6_000 });
    expect(p.soldeFinal).toBe(8_500);
    expect(p.plusBas).toEqual({ date: "2026-12-12", solde: 6_000 });
    expect(p.entrees).toBe(2_500);
    expect(p.sorties).toBe(4_000);
  });

  it("un mouvement en retard compte aujourd'hui, un mouvement au-delà de l'horizon est ignoré", () => {
    const p = projeterTresorerie(1_000, [mvt("2026-11-30", 500), mvt("2027-02-01", -9_999)], "2026-12-10", 30);
    expect(p.points[0].solde).toBe(1_500);
    expect(p.enRetard).toBe(1);
    expect(p.soldeFinal).toBe(1_500);
  });

  it("signale le point le plus bas, même négatif", () => {
    const p = projeterTresorerie(5_000, [mvt("2026-12-20", -12_000), mvt("2026-12-28", 20_000)], "2026-12-10", 30);
    expect(p.plusBas).toEqual({ date: "2026-12-20", solde: -7_000 });
    expect(p.soldeFinal).toBe(13_000);
  });
});

describe("soldeSociete", () => {
  it("additionne les derniers soldes et repère un compte à actualiser", () => {
    const r = soldeSociete(
      [
        { solde: 12_000.5, date_solde: "2026-12-09" },
        { solde: -2_000, date_solde: "2026-11-25" },
      ],
      "2026-12-10",
      7,
    );
    expect(r).toEqual({ solde: 10_000.5, plusAncien: "2026-11-25", aActualiser: true });
  });
  it("un compte sans solde est à actualiser ; aucun compte : rien à actualiser", () => {
    expect(soldeSociete([{ solde: null, date_solde: null }], "2026-12-10", 7).aActualiser).toBe(true);
    expect(soldeSociete([], "2026-12-10", 7)).toEqual({ solde: 0, plusAncien: null, aActualiser: false });
  });
});

describe("interetsFinancement", () => {
  it("intérêts simples sur 365 jours", () => {
    expect(interetsFinancement(100_000, 8, "2026-01-01", "2027-01-01")).toBe(8_000);
    expect(interetsFinancement(100_000, 6, "2026-01-01", "2026-07-01")).toBe(2_975.34);
  });
  it("donnée manquante : null", () => {
    expect(interetsFinancement(100_000, null, "2026-01-01", "2027-01-01")).toBeNull();
    expect(interetsFinancement(100_000, 5, null, "2027-01-01")).toBeNull();
  });
});

describe("mouvementsAutomatiques", () => {
  const vide = { factures: [], depenses: [], financements: [], operations: [], aujourdhui: "2026-12-10" };

  it("facture : le reste à encaisser entre à l'échéance ; brouillon et annulée ignorées", () => {
    const m = mouvementsAutomatiques({
      ...vide,
      factures: [
        { societe_id: A, ref: "FA-001", montant_ttc: 12_000, encaisse: 4_000, echeance: "2026-12-20", emise_le: "2026-12-01", statut: "Partiellement payée" },
        { societe_id: A, ref: "FA-002", montant_ttc: 5_000, encaisse: 0, echeance: "2026-12-20", emise_le: null, statut: "Brouillon" },
      ],
    });
    expect(m).toEqual([{ societeId: A, date: "2026-12-20", montant: 8_000, libelle: "Facture FA-001 à encaisser", source: "Facture" }]);
  });

  it("dépense engagée et validée : sortie TTC ; en attente ou refusée : ignorée", () => {
    const base = { societe_id: A, libelle: "Carrelage", montant_ttc: 2_400, date_depense: "2026-12-15", statut: "Engagé" };
    const m = mouvementsAutomatiques({
      ...vide,
      depenses: [
        { ...base, validation_statut: "Validée" },
        { ...base, validation_statut: "En attente" },
        { ...base, validation_statut: "Refusée" },
        { ...base, statut: "Payé", validation_statut: "Non requise" },
      ],
    });
    expect(m.map((x) => x.montant)).toEqual([-2_400]);
  });

  it("financement : versement à venir, remboursement avec intérêts ; l'apport n'est pas remboursé", () => {
    const m = mouvementsAutomatiques({
      ...vide,
      financements: [
        { societe_id: A, libelle: "Prêt investisseur", type: "Prêt investisseur", montant: 100_000, taux_annuel_pct: 8, date_debut: "2026-12-15", echeance: "2027-12-15", rembourse_le: null, statut: "Signé" },
        { societe_id: A, libelle: "Apport associés", type: "Apport", montant: 50_000, taux_annuel_pct: null, date_debut: "2026-12-12", echeance: "2027-06-01", rembourse_le: null, statut: "Connu" },
      ],
    });
    expect(m.map((x) => [x.date, x.montant])).toEqual([
      ["2026-12-15", 100_000],
      ["2027-12-15", -108_000],
      ["2026-12-12", 50_000],
    ]);
  });

  it("opération : acte d'achat (prêt de la fiche si rien au registre) puis vente", () => {
    const op = {
      societe_id: A,
      ref: "IM-009",
      statut: "Compromis",
      date_acte_achat: "2026-12-30",
      date_vente: null,
      prix_achat: 300_000,
      frais_notaire_retenus: 9_000,
      montant_emprunte: 200_000,
      revente_nette: 450_000,
      financementsAuRegistre: false,
    };
    expect(mouvementsAutomatiques({ ...vide, operations: [op] }).map((x) => x.montant)).toEqual([-309_000, 200_000]);
    expect(mouvementsAutomatiques({ ...vide, operations: [{ ...op, financementsAuRegistre: true }] }).map((x) => x.montant)).toEqual([-309_000]);
    const enVente = { ...op, statut: "En vente", date_acte_achat: null, date_vente: "2027-01-05" };
    expect(mouvementsAutomatiques({ ...vide, operations: [enVente] })).toEqual([
      { societeId: A, date: "2027-01-05", montant: 450_000, libelle: "Vente IM-009", source: "Revente" },
    ]);
  });
});

describe("prevuReel (D-078)", () => {
  it("écart = réel − prévu, bénéfice réel avec le prévu pour les postes non saisis", () => {
    const r = prevuReel({
      prevu: { achat: 300_000, notaire: 9_000, travaux: 80_000, financement: 12_000, portage: 4_000, reventeNette: 480_000 },
      reel: { achat: 295_000, notaire: 9_200, travaux: 91_000, autresFrais: null, financement: null, reventeNette: null },
    });
    expect(r.beneficePrevu).toBe(75_000);
    expect(r.beneficeReel).toBe(68_800);
    expect(r.lignes.find((l) => l.poste === "Travaux")?.ecart).toBe(11_000);
    expect(r.lignes.find((l) => l.poste === "Achat")?.ecart).toBe(-5_000);
    expect(r.lignes.find((l) => l.poste === "Revente nette")?.ecart).toBeNull();
    expect(r.lignes.at(-1)).toEqual({ poste: "Bénéfice", prevu: 75_000, reel: 68_800, ecart: -6_200, sens: "resultat" });
    expect(r.coutReel).toBe(411_200);
    expect(r.margeReelPct).toBe(16.73);
  });
});
