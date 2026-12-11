import { describe, expect, it } from "vitest";
import { actionsRapidesPour, menuPour, ongletsPour, peutAcceder, ROLES } from "@/lib/roles";

const libelles = (role: (typeof ROLES)[number]) => menuPour(role).map((e) => e.libelle);

describe("menus par rôle (critère de la phase 1)", () => {
  it("chaque rôle a un menu différent", () => {
    const menus = ROLES.map((r) => libelles(r).join("|"));
    expect(new Set(menus).size).toBe(4);
  });

  it("la direction voit les 7 rubriques de la phase 7 (D-072)", () => {
    expect(libelles("direction")).toEqual(["Ma semaine", "Opérations", "Chantiers", "Argent", "Partenaires", "Équipe", "Paramètres"]);
  });

  it("les onglets d'une rubrique suivent le rôle", () => {
    const chantiers = (role: (typeof ROLES)[number]) => menuPour(role).find((e) => e.href === "/chantiers")?.onglets?.map((o) => o.libelle);
    expect(chantiers("direction")).toEqual(["Chantiers", "Clients et devis", "Tâches"]);
    expect(chantiers("execution")).toEqual(["Chantiers", "Tâches"]);
    expect(peutAcceder("execution", "/renovation")).toBe(false);
    expect(peutAcceder("direction", "/parametres/societes")).toBe(true);
    expect(peutAcceder("developpement", "/parametres/societes")).toBe(false);
  });

  it("l'exécution ne voit ni l'immobilier, ni la rénovation, ni les finances", () => {
    const m = libelles("execution");
    for (const interdit of ["Opérations", "Argent", "Paramètres"]) {
      expect(m).not.toContain(interdit);
    }
    expect(m).toContain("Chantiers");
  });

  it("le développement ne voit ni l'argent ni les paramètres", () => {
    expect(libelles("developpement")).not.toContain("Argent");
    expect(libelles("developpement")).not.toContain("Paramètres");
  });

  it("le sous-traitant ne voit que son tableau de bord et ses tâches", () => {
    expect(libelles("sous_traitant")).toEqual(["Ma semaine", "Tâches"]);
  });

  it("barre d'onglets du téléphone : 4 onglets, toujours Accueil et Moi", () => {
    for (const r of ROLES) {
      const o = ongletsPour(r);
      expect(o).toHaveLength(4);
      expect(o[0].href).toBe("/");
      expect(o[3].href).toBe("/moi");
    }
    expect(ongletsPour("execution").map((o) => o.libelle)).toEqual(["Accueil", "Chantiers", "Tâches", "Moi"]);
  });
});

describe("accès aux pages", () => {
  it("contrôle par rôle, sous-pages comprises", () => {
    expect(peutAcceder("execution", "/immobilier")).toBe(false);
    expect(peutAcceder("execution", "/chantiers")).toBe(true);
    expect(peutAcceder("developpement", "/finances")).toBe(false);
    expect(peutAcceder("direction", "/parametres")).toBe(true);
    expect(peutAcceder("sous_traitant", "/chantiers")).toBe(false);
    expect(peutAcceder("sous_traitant", "/sous-traitants")).toBe(false);
    expect(peutAcceder("sous_traitant", "/sous-traitants/moi")).toBe(true);
    expect(peutAcceder("developpement", "/immobilier/IM-001")).toBe(true);
  });
  it("tableau de bord et « Moi » pour tous", () => {
    for (const r of ROLES) {
      expect(peutAcceder(r, "/")).toBe(true);
      expect(peutAcceder(r, "/moi")).toBe(true);
    }
  });
  it("page inconnue : refusée", () => {
    expect(peutAcceder("direction", "/inconnue")).toBe(false);
  });
});

describe("bouton « + » (actions rapides)", () => {
  it("le sous-traitant ne peut qu'ajouter une photo", () => {
    expect(actionsRapidesPour("sous_traitant")).toEqual(["photo"]);
  });
  it("l'exécution : photo, note, problème, dépense", () => {
    expect(actionsRapidesPour("execution")).toEqual(["photo", "note", "probleme", "depense"]);
  });
  it("la direction a les 6 actions, le développement : dépense, contact, opération", () => {
    expect(actionsRapidesPour("direction")).toHaveLength(6);
    expect(actionsRapidesPour("developpement")).toEqual(["depense", "contact", "operation"]);
  });
});

describe("pages du pilotage (phase 5)", () => {
  it("alertes pour les rôles internes ; relances et objectifs pour la direction et le développement", () => {
    expect(peutAcceder("execution", "/alertes")).toBe(true);
    expect(peutAcceder("sous_traitant", "/alertes")).toBe(false);
    expect(peutAcceder("developpement", "/relances")).toBe(true);
    expect(peutAcceder("execution", "/relances")).toBe(false);
    expect(peutAcceder("direction", "/objectifs")).toBe(true);
    expect(peutAcceder("execution", "/objectifs")).toBe(false);
  });
});
