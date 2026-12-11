import { describe, expect, it } from "vitest";
import { chiffresSociete } from "@/lib/societes-tableau";

const vide = { operations: [], chantiers: [], leads: [], remunerationsClub: [] };
const valeurs = (c: ReturnType<typeof chiffresSociete>) => Object.fromEntries(c.map((x) => [x.libelle, [x.valeur, x.detail]]));

describe("chiffres de chaque société sur le tableau de bord", () => {
  it("marchand de biens : opérations, marge, capital engagé, chantiers s'il y en a", () => {
    const c = chiffresSociete("Marchand de biens", {
      ...vide,
      operations: [
        { statut: "Analysé", benefice: 50_000, capital_necessaire: 100_000 },
        { statut: "Compromis", benefice: 80_000, capital_necessaire: 120_000 },
      ],
    });
    expect(c.map((x) => x.libelle)).toEqual(["Opérations actives", "Marge potentielle", "Capital engagé"]);
    const v = valeurs(c);
    expect(v["Opérations actives"]).toEqual(["2", "1 engagée"]);
    expect(v["Capital engagé"][0]).toMatch(/^120\s000\s€$/);
    const avecChantier = chiffresSociete("Marchand de biens", {
      ...vide,
      chantiers: [{ statut: "En cours", budget: 100, depense_ht: 60, engage_ht: 50, jours_retard: 0, reste_a_encaisser: null }],
    });
    expect(avecChantier.at(-1)).toMatchObject({ libelle: "Chantiers en cours", valeur: "1", ton: "alerte" });
    expect(avecChantier.at(-1)?.detail).toMatch(/^110\s%\sdu budget$/);
  });

  it("rénovation : devis en attente, marge pondérée, chantiers, reste à encaisser", () => {
    const c = chiffresSociete("Rénovation", {
      ...vide,
      leads: [
        { etape: "Devis envoyé", devis_ht: 30_000, marge_ponderee: 4000 },
        { etape: "Négociation", devis_ht: 20_000, marge_ponderee: 3000 },
        { etape: "Signé", devis_ht: 99_000, marge_ponderee: 99_000 },
      ],
      chantiers: [{ statut: "En cours", budget: 1000, depense_ht: 100, engage_ht: 0, jours_retard: 3, reste_a_encaisser: 2500 }],
    });
    const v = valeurs(c);
    expect(v["Devis en attente"][0]).toMatch(/^50\s000\s€$/);
    expect(v["Devis en attente"][1]).toBe("2 devis envoyés");
    expect(v["Marge pondérée"][0]).toMatch(/^7\s000\s€$/);
    expect(v["Chantiers en cours"][0]).toBe("1");
    expect(v["Chantiers en cours"][1]).toMatch(/^1 en retard · 10\s%\sdu budget$/);
    expect(v["Reste à encaisser"][0]).toMatch(/^2\s500\s€$/);
  });

  it("Club : membres accompagnés et rémunération prévue", () => {
    const v = valeurs(chiffresSociete("Club", { ...vide, remunerationsClub: [5000, 12_000] }));
    expect(v["Membres accompagnés"][0]).toBe("2");
    expect(v["Rémunération prévue"][0]).toMatch(/^17\s000\s€$/);
  });
});
