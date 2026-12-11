import { describe, expect, it } from "vitest";
import { conformite, etatDocument, parInvestisseur, totauxEngagements } from "@/lib/partenaires";

const JOUR = "2026-12-10";

describe("conformité des sous-traitants", () => {
  it("vert, orange, rouge selon la date d'expiration", () => {
    expect(etatDocument("2027-06-01", JOUR, 30)).toEqual({ ton: "bon", texte: "Valable jusqu'au 01/06/2027" });
    expect(etatDocument("2027-01-09", JOUR, 30).ton).toBe("alerte"); // J+30 : encore orange
    expect(etatDocument("2027-01-10", JOUR, 30).ton).toBe("bon"); // J+31
    expect(etatDocument(JOUR, JOUR, 30).ton).toBe("alerte"); // expire aujourd'hui : encore valable
    expect(etatDocument("2026-12-09", JOUR, 30, { feminin: true })).toEqual({ ton: "danger", texte: "Expirée le 09/12/2026" });
  });

  it("un document manquant est rouge", () => {
    expect(etatDocument(null, JOUR, 30)).toEqual({ ton: "danger", texte: "Non reçu" });
    expect(etatDocument("2027-06-01", JOUR, 30, { recu: false, feminin: true })).toEqual({ ton: "danger", texte: "Non reçue" });
  });

  it("l'état global est le pire des quatre documents", () => {
    const complet = {
      kbis_recu: true,
      kbis_expire_le: "2027-02-01",
      rc_pro_expire_le: "2027-06-01",
      assurance_decennale: true,
      assurance_expire_le: "2027-06-01",
      urssaf_expire_le: "2027-04-01",
    };
    expect(conformite(complet, JOUR, 30)).toMatchObject({ ton: "bon", aJour: 4, resume: "Dossier complet" });
    const urssafProche = conformite({ ...complet, urssaf_expire_le: "2026-12-20" }, JOUR, 30);
    expect(urssafProche).toMatchObject({ ton: "alerte", aJour: 3, resume: "3/4 à jour" });
    const sansDecennale = conformite({ ...complet, urssaf_expire_le: "2026-12-20", assurance_decennale: false }, JOUR, 30);
    expect(sansDecennale.ton).toBe("danger");
    expect(sansDecennale.documents.map((d) => d.nom)).toEqual(["Kbis", "RC Pro", "Décennale", "URSSAF"]);
  });
});

describe("engagements des investisseurs", () => {
  const engagements = [
    { contact_id: "a", montant: 200000, niveau: "Contrat signé" },
    { contact_id: "a", montant: 150000, niveau: "Accord verbal" },
    { contact_id: "b", montant: 60000, niveau: "Contrat signé" },
    { contact_id: "b", montant: 80000, niveau: "Intention" },
    { contact_id: "c", montant: 250000, niveau: "Intention" },
  ];

  it("total signé face au total évoqué", () => {
    const t = totauxEngagements(engagements);
    expect(t.signe).toBe(260000);
    expect(t.evoque).toBe(740000);
    expect(t.parNiveau["Accord verbal"]).toEqual({ montant: 150000, nombre: 1 });
    expect(t.parNiveau.Intention).toEqual({ montant: 330000, nombre: 2 });
    expect(t.partSignee).toBe(35.1);
    expect(totauxEngagements([]).partSignee).toBe(0);
  });

  it("passer un accord verbal en contrat signé met le total signé à jour", () => {
    const apres = engagements.map((e) => (e.niveau === "Accord verbal" ? { ...e, niveau: "Contrat signé" } : e));
    expect(totauxEngagements(apres).signe).toBe(410000);
    expect(totauxEngagements(apres).evoque).toBe(740000);
  });

  it("un résumé par investisseur, trié par montant signé", () => {
    const r = parInvestisseur(engagements);
    expect(r.map((g) => [g.contact_id, g.signe, g.evoque])).toEqual([
      ["a", 200000, 350000],
      ["b", 60000, 140000],
      ["c", 0, 250000],
    ]);
  });
});
