import { describe, expect, it } from "vitest";
import { construireFil } from "@/lib/fil-chantier";
import { cheminsPhoto, dimensionsCibles, dossierChantier, dossierOperation, filtrerGalerie, pairesAvantApres } from "@/lib/photos";
import {
  ajouterJoursOuvres,
  bornesPlanning,
  decalerEnCascade,
  estJourOuvre,
  finPourDuree,
  jourOuvreAuPlusTot,
  joursOuvresEntre,
  type TachePlanifiee,
} from "@/lib/planning";

// Le 2026-12-11 est un vendredi, le 2026-12-14 un lundi.

describe("jours ouvrés", () => {
  it("exclut les week-ends", () => {
    expect(estJourOuvre("2026-12-11")).toBe(true);
    expect(estJourOuvre("2026-12-12")).toBe(false);
    expect(estJourOuvre("2026-12-13")).toBe(false);
    expect(jourOuvreAuPlusTot("2026-12-12")).toBe("2026-12-14");
    expect(jourOuvreAuPlusTot("2026-12-11")).toBe("2026-12-11");
  });

  it("ajoute et retire des jours ouvrés", () => {
    expect(ajouterJoursOuvres("2026-12-11", 1)).toBe("2026-12-14");
    expect(ajouterJoursOuvres("2026-12-09", 5)).toBe("2026-12-16");
    expect(ajouterJoursOuvres("2026-12-14", -1)).toBe("2026-12-11");
    expect(ajouterJoursOuvres("2026-12-14", 0)).toBe("2026-12-14");
  });

  it("compte les jours ouvrés bornes comprises", () => {
    expect(joursOuvresEntre("2026-12-07", "2026-12-11")).toBe(5);
    expect(joursOuvresEntre("2026-12-11", "2026-12-14")).toBe(2);
    expect(joursOuvresEntre("2026-12-12", "2026-12-13")).toBe(0);
    expect(joursOuvresEntre("2026-12-14", "2026-12-11")).toBe(0);
  });

  it("calcule la fin d'une tâche selon sa durée", () => {
    expect(finPourDuree("2026-12-10", 3)).toBe("2026-12-14");
    expect(finPourDuree("2026-12-12", 1)).toBe("2026-12-14"); // démarre le lundi
    expect(finPourDuree("2026-12-10", 0)).toBe("2026-12-10"); // au moins 1 jour
  });
});

describe("décalage en cascade", () => {
  const taches: TachePlanifiee[] = [
    { id: "dem", debut: "2026-12-07", fin: "2026-12-09", depend_de: null }, // 3 j
    { id: "plo", debut: "2026-12-10", fin: "2026-12-14", depend_de: "dem" }, // 3 j (jeu, ven, lun)
    { id: "car", debut: "2026-12-15", fin: "2026-12-16", depend_de: "plo" }, // 2 j
    { id: "pei", debut: "2027-01-04", fin: "2027-01-08", depend_de: "car" }, // déjà loin
    { id: "ele", debut: "2026-12-10", fin: "2026-12-11", depend_de: null },
  ];

  it("pousse les tâches dépendantes en gardant leur durée et en sautant les week-ends", () => {
    const c = decalerEnCascade(taches, "dem", "2026-12-09");
    expect(c).toEqual([
      { id: "dem", debut: "2026-12-09", fin: "2026-12-11" },
      { id: "plo", debut: "2026-12-14", fin: "2026-12-16" },
      { id: "car", debut: "2026-12-17", fin: "2026-12-18" },
    ]);
  });

  it("ne déplace pas une tâche déjà assez tardive, ni les tâches indépendantes", () => {
    const c = decalerEnCascade(taches, "dem", "2026-12-09");
    expect(c.find((x) => x.id === "pei")).toBeUndefined();
    expect(c.find((x) => x.id === "ele")).toBeUndefined();
  });

  it("ne ramène jamais une tâche en arrière", () => {
    const c = decalerEnCascade(taches, "dem", "2026-12-01");
    expect(c).toEqual([{ id: "dem", debut: "2026-12-01", fin: "2026-12-03" }]);
  });

  it("redimensionne une tâche quand une nouvelle fin est donnée", () => {
    const c = decalerEnCascade(taches, "car", "2026-12-15", "2026-12-18");
    expect(c).toEqual([{ id: "car", debut: "2026-12-15", fin: "2026-12-18" }]);
  });

  it("place au lundi une tâche déposée un samedi", () => {
    const c = decalerEnCascade(taches, "ele", "2026-12-12");
    expect(c).toEqual([{ id: "ele", debut: "2026-12-14", fin: "2026-12-15" }]);
  });

  it("résiste à une boucle de dépendances", () => {
    const boucle: TachePlanifiee[] = [
      { id: "a", debut: "2026-12-07", fin: "2026-12-07", depend_de: "b" },
      { id: "b", debut: "2026-12-08", fin: "2026-12-08", depend_de: "a" },
    ];
    const c = decalerEnCascade(boucle, "a", "2026-12-09");
    expect(c).toEqual([
      { id: "a", debut: "2026-12-09", fin: "2026-12-09" },
      { id: "b", debut: "2026-12-10", fin: "2026-12-10" },
    ]);
  });

  it("encadre le planning du lundi au dimanche", () => {
    expect(bornesPlanning(taches)).toEqual({ debut: "2026-12-07", fin: "2027-01-10" });
    expect(bornesPlanning([{ debut: null, fin: null }])).toBeNull();
  });
});

describe("photos", () => {
  it("réduit au plus grand côté sans jamais agrandir", () => {
    expect(dimensionsCibles(4032, 3024, 1600)).toEqual({ largeur: 1600, hauteur: 1200 });
    expect(dimensionsCibles(3024, 4032, 1600)).toEqual({ largeur: 1200, hauteur: 1600 });
    expect(dimensionsCibles(4032, 3024, 400)).toEqual({ largeur: 400, hauteur: 300 });
    expect(dimensionsCibles(800, 600, 1600)).toEqual({ largeur: 800, hauteur: 600 });
    expect(dimensionsCibles(0, 600, 1600)).toEqual({ largeur: 0, hauteur: 0 });
  });

  it("range la photo et sa miniature dans le dossier du chantier", () => {
    expect(cheminsPhoto(dossierChantier("c1"), "abc")).toEqual({ photo: "chantiers/c1/abc.jpg", miniature: "chantiers/c1/abc-mini.jpg" });
    expect(cheminsPhoto(dossierOperation("o1"), "abc").photo).toBe("operations/o1/abc.jpg");
  });

  const photos = [
    { id: "1", lot_id: "L1", zone: "Salle de bain", etiquette: "Avant", pris_le: "2026-11-01T09:00:00Z" },
    { id: "2", lot_id: "L1", zone: "Salle de bain", etiquette: "Avant", pris_le: "2026-11-02T09:00:00Z" },
    { id: "3", lot_id: "L1", zone: "Salle de bain", etiquette: "Après", pris_le: "2026-12-01T09:00:00Z" },
    { id: "4", lot_id: "L1", zone: "Salle de bain", etiquette: "Après", pris_le: "2026-12-08T23:30:00Z" },
    { id: "5", lot_id: "L2", zone: null, etiquette: "Avant", pris_le: "2026-11-01T09:00:00Z" },
    { id: "6", lot_id: "L3", zone: "Cuisine", etiquette: "Pendant", pris_le: "2026-12-05T09:00:00Z" },
  ];

  it("filtre la galerie par lot, zone, étiquette et jour (heure de Paris)", () => {
    expect(filtrerGalerie(photos, { lot: "L1" }).map((p) => p.id)).toEqual(["1", "2", "3", "4"]);
    expect(filtrerGalerie(photos, { etiquette: "Après" }).map((p) => p.id)).toEqual(["3", "4"]);
    expect(filtrerGalerie(photos, { zone: "Cuisine" }).map((p) => p.id)).toEqual(["6"]);
    // 23 h 30 UTC le 8 = 0 h 30 le 9 à Paris.
    expect(filtrerGalerie(photos, { jour: "2026-12-09" }).map((p) => p.id)).toEqual(["4"]);
    expect(filtrerGalerie(photos, {})).toHaveLength(6);
  });

  it("associe la plus ancienne photo « Avant » à la plus récente « Après »", () => {
    const paires = pairesAvantApres(photos);
    expect(paires).toHaveLength(1);
    expect(paires[0]).toMatchObject({ cle: "Salle de bain", avant: { id: "1" }, apres: { id: "4" } });
  });
});

describe("fil d'activité", () => {
  it("mélange les sources du plus récent au plus ancien et regroupe les photos d'un même envoi", () => {
    const fil = construireFil({
      notes: [{ id: "n1", created_at: "2026-12-08T08:00:00Z", auteur: "Karim", texte: "RAS", meteo: "Soleil" }],
      problemes: [
        { id: "p1", created_at: "2026-12-01T10:00:00Z", auteur: "Karim", titre: "Fuite", gravite: "Haute", resolu_le: "2026-12-07T10:00:00Z" },
      ],
      taches: [
        { id: "t1", titre: "Dépose", statut: "Terminée", updated_at: "2026-12-05T16:00:00Z" },
        { id: "t2", titre: "Peinture", statut: "En cours", updated_at: "2026-12-08T16:00:00Z" },
      ],
      photos: [
        { id: "f1", pris_le: "2026-12-08T10:00:00Z", auteur: "Karim" },
        { id: "f2", pris_le: "2026-12-08T10:20:00Z", auteur: "Karim" },
        { id: "f3", pris_le: "2026-12-08T10:25:00Z", auteur: "Léa" },
        { id: "f4", pris_le: "2026-12-08T09:00:00Z", auteur: "Karim" },
      ],
    });
    expect(fil.map((e) => e.type)).toEqual(["photos", "photos", "photos", "note", "resolution", "tache", "probleme"]);
    expect(fil[1]).toMatchObject({ type: "photos", auteur: "Karim", ids: ["f2", "f1"] });
    expect(fil[2]).toMatchObject({ ids: ["f4"] });
  });
});
