// Vocabulaire des contacts, agences et échanges (CLAUDE.md §4 « Contacts et CRM »).

export const TYPES_CONTACT = ["agence", "apporteur", "vendeur", "client", "notaire", "sous_traitant", "fournisseur", "banque", "investisseur", "autre"] as const;
export type TypeContact = (typeof TYPES_CONTACT)[number];

export const LIBELLES_TYPES_CONTACT: Record<TypeContact, string> = {
  agence: "Agence",
  apporteur: "Apporteur",
  vendeur: "Vendeur",
  client: "Client",
  notaire: "Notaire",
  sous_traitant: "Sous-traitant",
  fournisseur: "Fournisseur",
  banque: "Banque",
  investisseur: "Investisseur",
  autre: "Autre",
};

export function libelleTypeContact(type: string): string {
  return (LIBELLES_TYPES_CONTACT as Record<string, string>)[type] ?? type;
}

export const TYPES_ECHANGE = ["Appel", "Email", "WhatsApp", "Visite", "Rendez-vous"] as const;
export type TypeEchange = (typeof TYPES_ECHANGE)[number];

export const STATUTS_AGENCE = ["À contacter", "Contacté", "Partenaire actif", "Pas intéressé"] as const;
export type StatutAgence = (typeof STATUTS_AGENCE)[number];

export function estStatutAgence(v: string): v is StatutAgence {
  return (STATUTS_AGENCE as readonly string[]).includes(v);
}

export function estTypeContact(v: string): v is TypeContact {
  return (TYPES_CONTACT as readonly string[]).includes(v);
}

/** Chiffres seuls, indicatif français ramené à 0 : « +33 6 12 34 56 78 » = « 06 12 34 56 78 ». */
export function normaliserTelephone(telephone: string | null | undefined): string {
  if (!telephone) return "";
  let chiffres = telephone.replace(/\D/g, "");
  if (chiffres.startsWith("0033")) chiffres = `0${chiffres.slice(4)}`;
  else if (chiffres.startsWith("33") && chiffres.length === 11) chiffres = `0${chiffres.slice(2)}`;
  return chiffres;
}

/** Numéro au format international attendu par WhatsApp (wa.me), ou null. */
export function numeroWhatsApp(telephone: string | null | undefined): string | null {
  const n = normaliserTelephone(telephone);
  if (n.length < 9) return null;
  return n.length === 10 && n.startsWith("0") ? `33${n.slice(1)}` : n;
}

/**
 * Fiche unique : un contact existe déjà s'il a le même téléphone ou le même email
 * (sans tenir compte des espaces, des majuscules ni de l'indicatif +33).
 */
export function trouverDoublon<T extends { telephone: string | null; email: string | null }>(
  existants: readonly T[],
  nouveau: { telephone: string | null; email: string | null },
): T | undefined {
  const tel = normaliserTelephone(nouveau.telephone);
  const email = nouveau.email?.trim().toLowerCase() ?? "";
  return existants.find(
    (c) =>
      (tel.length >= 9 && normaliserTelephone(c.telephone) === tel) ||
      (email !== "" && c.email?.trim().toLowerCase() === email),
  );
}

export function nomContact(c: { prenom?: string | null; nom: string | null }): string {
  return [c.prenom, c.nom].filter(Boolean).join(" ") || "Sans nom";
}
