import { describe, expect, it } from "vitest";
import { destinataireLettre, remplir, vendeurLettre } from "@/lib/lettre-offre";

describe("lettre d'offre", () => {
  it("remplace les variables connues et laisse les autres", () => {
    expect(remplir("Offre de {prix_offre} pour {adresse}, {inconnue}.", { prix_offre: "395 000 €", adresse: "6 avenue Churchill" })).toBe(
      "Offre de 395 000 € pour 6 avenue Churchill, {inconnue}.",
    );
  });

  it("une agence transmet au vendeur", () => {
    expect(destinataireLettre({ type: "agence", societe: "Roquebrune Conseil", nom: "Garcia", prenom: "Lucas" })).toEqual([
      "Roquebrune Conseil",
      "À l'attention de Lucas Garcia",
      "pour transmission au vendeur",
    ]);
  });

  it("un particulier reçoit la lettre à son nom, avec sa société s'il en a une", () => {
    expect(destinataireLettre({ type: "vendeur", societe: null, nom: "Durand", prenom: "Anne" })).toEqual(["Anne Durand"]);
    expect(destinataireLettre({ type: "apporteur", societe: "SCI Azur", nom: "Petit", prenom: null })).toEqual(["Petit", "SCI Azur"]);
  });

  it("sans contact source : « à l'attention du vendeur »", () => {
    expect(destinataireLettre(null)).toEqual(["À l'attention du vendeur"]);
    expect(vendeurLettre(null)).toBe("");
    expect(vendeurLettre({ type: "vendeur", societe: null, nom: "Durand", prenom: "Anne" })).toBe("Anne Durand");
  });
});
