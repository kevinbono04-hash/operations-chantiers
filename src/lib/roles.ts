// Rôles et navigation. L'affichage suit le rôle ; la sécurité, elle, est dans la RLS.
export const ROLES = ["direction", "developpement", "execution", "sous_traitant"] as const;
export type Role = (typeof ROLES)[number];

export const LIBELLES_ROLES: Record<Role, string> = {
  direction: "Direction",
  developpement: "Développement",
  execution: "Exécution",
  sous_traitant: "Sous-traitant",
};

export function estRole(valeur: unknown): valeur is Role {
  return typeof valeur === "string" && (ROLES as readonly string[]).includes(valeur);
}

export type CleIcone =
  | "accueil"
  | "immobilier"
  | "renovation"
  | "chantiers"
  | "taches"
  | "contacts"
  | "sous-traitants"
  | "finances"
  | "comptes-rendus"
  | "alertes"
  | "relances"
  | "objectifs"
  | "parametres"
  | "moi";

export type EntreeMenu = {
  href: string;
  libelle: string;
  icone: CleIcone;
  roles: readonly Role[];
};

const TOUS: readonly Role[] = ROLES;

/** Menu principal (barre latérale sur ordinateur, page « Moi » sur téléphone). */
export const MENU: readonly EntreeMenu[] = [
  { href: "/", libelle: "Tableau de bord", icone: "accueil", roles: TOUS },
  { href: "/immobilier", libelle: "Immobilier", icone: "immobilier", roles: ["direction", "developpement"] },
  { href: "/renovation", libelle: "Rénovation", icone: "renovation", roles: ["direction", "developpement"] },
  { href: "/chantiers", libelle: "Chantiers", icone: "chantiers", roles: ["direction", "developpement", "execution"] },
  { href: "/taches", libelle: "Tâches", icone: "taches", roles: ["direction", "execution", "sous_traitant"] },
  { href: "/contacts", libelle: "Contacts", icone: "contacts", roles: ["direction", "developpement"] },
  { href: "/sous-traitants", libelle: "Sous-traitants", icone: "sous-traitants", roles: ["direction", "developpement", "execution"] },
  { href: "/finances", libelle: "Finances", icone: "finances", roles: ["direction"] },
  { href: "/comptes-rendus", libelle: "Comptes rendus", icone: "comptes-rendus", roles: ["direction", "developpement", "execution"] },
  { href: "/parametres", libelle: "Paramètres", icone: "parametres", roles: ["direction"] },
];

/** Pages du pilotage hors menu : ouvertes par la cloche et les tableaux de bord. */
export const PAGES_SECONDAIRES: readonly EntreeMenu[] = [
  { href: "/alertes", libelle: "Alertes", icone: "alertes", roles: ["direction", "developpement", "execution"] },
  { href: "/relances", libelle: "Relances", icone: "relances", roles: ["direction", "developpement"] },
  { href: "/objectifs", libelle: "Objectifs", icone: "objectifs", roles: ["direction", "developpement"] },
];

/** Barre d'onglets du téléphone : 4 onglets + le bouton central « Ajouter ». */
const ONGLETS: Record<Role, readonly [EntreeMenu, EntreeMenu, EntreeMenu, EntreeMenu]> = {
  direction: [
    { href: "/", libelle: "Accueil", icone: "accueil", roles: TOUS },
    { href: "/chantiers", libelle: "Chantiers", icone: "chantiers", roles: TOUS },
    { href: "/taches", libelle: "Tâches", icone: "taches", roles: TOUS },
    { href: "/moi", libelle: "Moi", icone: "moi", roles: TOUS },
  ],
  developpement: [
    { href: "/", libelle: "Accueil", icone: "accueil", roles: TOUS },
    { href: "/immobilier", libelle: "Immobilier", icone: "immobilier", roles: TOUS },
    { href: "/renovation", libelle: "Rénovation", icone: "renovation", roles: TOUS },
    { href: "/moi", libelle: "Moi", icone: "moi", roles: TOUS },
  ],
  execution: [
    { href: "/", libelle: "Accueil", icone: "accueil", roles: TOUS },
    { href: "/chantiers", libelle: "Chantiers", icone: "chantiers", roles: TOUS },
    { href: "/taches", libelle: "Tâches", icone: "taches", roles: TOUS },
    { href: "/moi", libelle: "Moi", icone: "moi", roles: TOUS },
  ],
  sous_traitant: [
    { href: "/", libelle: "Accueil", icone: "accueil", roles: TOUS },
    { href: "/taches", libelle: "Mes tâches", icone: "taches", roles: TOUS },
    { href: "/sous-traitants/moi", libelle: "Ma fiche", icone: "sous-traitants", roles: TOUS },
    { href: "/moi", libelle: "Moi", icone: "moi", roles: TOUS },
  ],
};

export function menuPour(role: Role): EntreeMenu[] {
  return MENU.filter((e) => e.roles.includes(role));
}

export function ongletsPour(role: Role) {
  return ONGLETS[role];
}

export function peutAcceder(role: Role, chemin: string): boolean {
  if (chemin === "/" || chemin.startsWith("/moi")) return true;
  if (role === "sous_traitant" && chemin.startsWith("/sous-traitants/moi")) return true;
  // Dépenses proposées : hors menu, ouvertes par « + » puis « Dépense ».
  if (chemin === "/depenses" || chemin.startsWith("/depenses/")) return ACTIONS_RAPIDES.depense.roles.includes(role);
  const entree = [...MENU, ...PAGES_SECONDAIRES].filter((e) => e.href !== "/").find(
    (e) => chemin === e.href || chemin.startsWith(`${e.href}/`),
  );
  return entree ? entree.roles.includes(role) : false;
}

export type ActionRapide = "photo" | "note" | "probleme" | "depense" | "contact" | "operation";

/** `lien` : page ouverte par l'action ; sans lien, l'action arrive dans une phase suivante. */
export const ACTIONS_RAPIDES: Record<
  ActionRapide,
  { libelle: string; description: string; roles: readonly Role[]; lien?: string }
> = {
  photo: { libelle: "Photo", description: "Prendre une photo de chantier", roles: ["direction", "execution", "sous_traitant"] },
  note: { libelle: "Note", description: "Écrire dans le journal de chantier", roles: ["direction", "execution"] },
  probleme: { libelle: "Problème", description: "Signaler un problème ou une réserve", roles: ["direction", "execution"] },
  depense: {
    libelle: "Dépense",
    description: "Proposer une dépense",
    roles: ["direction", "developpement", "execution"],
    lien: "/depenses/nouvelle",
  },
  contact: {
    libelle: "Contact",
    description: "Créer un contact ou une agence",
    roles: ["direction", "developpement"],
    lien: "/contacts/nouveau",
  },
  operation: {
    libelle: "Opération",
    description: "Créer une opération immobilière",
    roles: ["direction", "developpement"],
    lien: "/immobilier/nouvelle",
  },
};

export function actionsRapidesPour(role: Role): ActionRapide[] {
  return (Object.keys(ACTIONS_RAPIDES) as ActionRapide[]).filter((a) =>
    ACTIONS_RAPIDES[a].roles.includes(role),
  );
}
