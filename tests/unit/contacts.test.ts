import { describe, expect, it } from "vitest";
import { nomContact, normaliserTelephone, numeroWhatsApp, trouverDoublon } from "@/lib/contacts";

describe("contacts : fiche unique", () => {
  it("normalise les téléphones (espaces, points, indicatif +33 ou 0033)", () => {
    expect(normaliserTelephone("06 12 34 56 78")).toBe("0612345678");
    expect(normaliserTelephone("+33 6 12 34 56 78")).toBe("0612345678");
    expect(normaliserTelephone("0033 6.12.34.56.78")).toBe("0612345678");
    expect(normaliserTelephone("+377 93 15 00 00")).toBe("37793150000");
    expect(normaliserTelephone(null)).toBe("");
  });
  it("numéro WhatsApp international", () => {
    expect(numeroWhatsApp("06 12 34 56 78")).toBe("33612345678");
    expect(numeroWhatsApp("+377 93 15 00 00")).toBe("37793150000");
    expect(numeroWhatsApp("12")).toBeNull();
  });
  it("doublon : même téléphone (écrit autrement) ou même email (casse ignorée)", () => {
    const existants = [
      { id: "a", telephone: "+33 6 12 34 56 78", email: null },
      { id: "b", telephone: null, email: "Agence@Exemple.fr" },
    ];
    expect(trouverDoublon(existants, { telephone: "06.12.34.56.78", email: null })?.id).toBe("a");
    expect(trouverDoublon(existants, { telephone: null, email: " agence@exemple.fr " })?.id).toBe("b");
    expect(trouverDoublon(existants, { telephone: "06 99 99 99 99", email: "autre@exemple.fr" })).toBeUndefined();
    // Un numéro trop court ne déclenche rien (ex. « 15 »).
    expect(trouverDoublon([{ telephone: "15", email: null }], { telephone: "15", email: null })).toBeUndefined();
  });
  it("nom affiché", () => {
    expect(nomContact({ prenom: "Lucas", nom: "Garcia" })).toBe("Lucas Garcia");
    expect(nomContact({ prenom: null, nom: "Notaire Durand" })).toBe("Notaire Durand");
    expect(nomContact({ nom: null })).toBe("Sans nom");
  });
});
