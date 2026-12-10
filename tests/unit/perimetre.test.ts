import { describe, expect, it } from "vitest";
import { type Cartographie, objetDansPerimetre, perimetreDe, refDansPerimetre, societeDeRef } from "@/lib/perimetre";
import type { Societe } from "@/lib/societes";

const societe = (id: string, activite: string): Societe => ({ id, nom: id, nom_court: null, activite, couleur: "bleu", statut: "Active" });
const AM = societe("am", "Marchand de biens");
const CARGNONI = societe("cargnoni", "Marchand de biens");
const RENO = societe("reno", "Rénovation");
const CLUB = societe("club", "Club");
const SOCIETES = [AM, CARGNONI, RENO, CLUB];

// Fictif : IM-010 (AM INVEST) et IM-011 (Cargnoni) ont chacun un chantier réalisé par la rénovation ;
// CH-002 est un chantier client ; IM-006 est un accompagnement du Club, sans chantier.
const CARTO: Cartographie = {
  operations: [
    { id: "o10", ref: "IM-010", societe_id: "am" },
    { id: "o11", ref: "IM-011", societe_id: "cargnoni" },
    { id: "o6", ref: "IM-006", societe_id: "club" },
  ],
  chantiers: [
    { id: "c4", ref: "CH-004", societe_id: "reno", operation_id: "o10" },
    { id: "c1", ref: "CH-001", societe_id: "reno", operation_id: "o11" },
    { id: "c2", ref: "CH-002", societe_id: "reno", operation_id: null },
  ],
};

describe("périmètre d'une société (D-096)", () => {
  it("sans société choisie, tout est visible", () => {
    expect(refDansPerimetre(null, "DV-001")).toBe(true);
    expect(objetDansPerimetre(null, "chantier", "c2")).toBe(true);
  });

  it("un marchand voit ses opérations et le chantier qui les sert, rien d'autre", () => {
    const p = perimetreDe(CARTO, AM);
    expect(refDansPerimetre(p, "IM-010")).toBe(true);
    expect(refDansPerimetre(p, "CH-004")).toBe(true); // le lien opération ↔ chantier
    expect(refDansPerimetre(p, "IM-011")).toBe(false); // l'autre marchand
    expect(refDansPerimetre(p, "CH-001")).toBe(false);
    expect(refDansPerimetre(p, "CH-002")).toBe(false); // chantier client de la rénovation
    expect(refDansPerimetre(p, "DV-001")).toBe(false);
    expect(refDansPerimetre(p, "RV-003")).toBe(false);
    expect(refDansPerimetre(p, "AG-002")).toBe(true);
    expect(objetDansPerimetre(p, "lead", "x")).toBe(false);
    expect(objetDansPerimetre(p, "agence", "x")).toBe(true);
  });

  it("la rénovation voit tous les chantiers qu'elle réalise, ses clients et ses devis, pas les opérations", () => {
    const p = perimetreDe(CARTO, RENO);
    for (const ref of ["CH-001", "CH-002", "CH-004", "DV-001", "RV-001", "FA-002", "ST-004"]) expect(refDansPerimetre(p, ref)).toBe(true);
    expect(refDansPerimetre(p, "IM-010")).toBe(false);
    expect(refDansPerimetre(p, "AG-001")).toBe(false);
  });

  it("le Club reste dans le Club : son opération seulement", () => {
    const p = perimetreDe(CARTO, CLUB);
    expect(refDansPerimetre(p, "IM-006")).toBe(true);
    for (const ref of ["IM-010", "IM-011", "CH-001", "CH-002", "CH-004", "DV-001", "AG-001"]) expect(refDansPerimetre(p, ref)).toBe(false);
  });

  it("le Club voit le chantier des travaux de son membre dès qu'il existe", () => {
    const carto: Cartographie = { ...CARTO, chantiers: [...CARTO.chantiers, { id: "c9", ref: "CH-009", societe_id: "reno", operation_id: "o6" }] };
    const p = perimetreDe(carto, CLUB);
    expect(refDansPerimetre(p, "CH-009")).toBe(true);
    expect(objetDansPerimetre(p, "chantier", "c9")).toBe(true);
    expect(objetDansPerimetre(p, "chantier", "c4")).toBe(false);
  });

  it("une référence vide ou inconnue n'entre dans aucun périmètre", () => {
    const p = perimetreDe(CARTO, AM);
    expect(refDansPerimetre(p, null)).toBe(false);
    expect(refDansPerimetre(p, "ZZ-001")).toBe(false);
  });

  it("retrouve la société qui porte une référence", () => {
    expect(societeDeRef(CARTO, SOCIETES, "IM-011")?.id).toBe("cargnoni");
    expect(societeDeRef(CARTO, SOCIETES, "CH-004")?.id).toBe("reno");
    expect(societeDeRef(CARTO, SOCIETES, "DV-002")?.id).toBe("reno");
    expect(societeDeRef(CARTO, SOCIETES, "AG-001")).toBeNull();
  });
});
