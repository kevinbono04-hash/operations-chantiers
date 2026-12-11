import { describe, expect, it } from "vitest";
import { agendaSemaine, chargeParPersonne, libelleJour, lundiDe, progressionRevue } from "@/lib/semaine";

const JEUDI = "2026-12-10";

describe("semaine", () => {
  it("le lundi de la semaine", () => {
    expect(lundiDe(JEUDI)).toBe("2026-12-07");
    expect(lundiDe("2026-12-07")).toBe("2026-12-07");
    expect(lundiDe("2026-12-13")).toBe("2026-12-07"); // dimanche
    expect(lundiDe("2027-01-01")).toBe("2026-12-28"); // à cheval sur deux années
  });

  it("libellés des jours", () => {
    expect(libelleJour(JEUDI, JEUDI)).toBe("Aujourd'hui");
    expect(libelleJour("2026-12-11", JEUDI)).toBe("Demain");
    expect(libelleJour("2026-12-14", JEUDI)).toBe("lundi 14/12");
  });

  it("l'agenda couvre 7 jours, même vides, et ignore le reste", () => {
    const agenda = agendaSemaine(
      [
        { date: "2026-12-10", type: "decision", titre: "Offre IM-005" },
        { date: "2026-12-10", type: "visite", titre: "Visite RV-003" },
        { date: "2026-12-12T09:00:00+01:00", type: "relance", titre: "Relance devis" },
        { date: "2026-12-09", type: "relance", titre: "Hier : dans les alertes, pas dans l'agenda" },
        { date: "2026-12-17", type: "acte", titre: "Dans 7 jours : hors agenda" },
      ],
      JEUDI,
    );
    expect(agenda).toHaveLength(7);
    expect(agenda[0].elements.map((e) => e.type)).toEqual(["visite", "decision"]);
    expect(agenda[2].elements[0].titre).toBe("Relance devis");
    expect(agenda[6].date).toBe("2026-12-16");
    expect(agenda.flatMap((j) => j.elements)).toHaveLength(3);
  });

  it("progression de la revue : 4 sur 7", () => {
    const points = Array.from({ length: 7 }, (_, i) => ({ id: `p${i}` }));
    const coches = [
      { point_id: "p0", fait: true },
      { point_id: "p1", fait: true },
      { point_id: "p2", fait: true },
      { point_id: "p4", fait: true },
      { point_id: "p5", fait: false },
      { point_id: "autre", fait: true },
    ];
    expect(progressionRevue(points, coches)).toEqual({ faits: 4, total: 7, pct: 57, texte: "4 sur 7" });
    expect(progressionRevue([], []).pct).toBe(0);
  });

  it("charge de travail par personne", () => {
    const elements = [
      ...Array.from({ length: 6 }, () => ({ profil_id: "a", type: "taches" as const, echeance: "2026-12-20" })),
      { profil_id: "a", type: "decisions" as const, echeance: "2026-12-01" },
      { profil_id: "b", type: "leads" as const, echeance: null },
      ...Array.from({ length: 3 }, () => ({ profil_id: "c", type: "relances" as const, echeance: "2026-12-09" })),
      { profil_id: null, type: "taches" as const, echeance: null },
    ];
    const [a, b, c] = chargeParPersonne(elements, ["a", "b", "c"], JEUDI);
    expect(a).toMatchObject({ total: 7, enRetard: 1, niveau: "Normale" });
    expect(a.parType).toMatchObject({ taches: 6, decisions: 1, leads: 0 });
    expect(b).toMatchObject({ total: 1, enRetard: 0, niveau: "Légère" });
    expect(c).toMatchObject({ total: 3, enRetard: 3, niveau: "Chargée" });
  });
});
