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
  | "partenaires"
  | "sous-traitants"
  | "finances"
  | "equipe"
  | "comptes-rendus"
  | "alertes"
  | "relances"
  | "objectifs"
  | "parametres"
  | "moi";

/** Un onglet d'une section du menu (ex. Chantiers → « Clients et devis »). */
export type OngletSection = {
  href: string;
  libelle: string;
  roles: readonly Role[];
};

export type EntreeMenu = {
  href: string;
  libelle: string;
  icone: CleIcone;
  roles: readonly Role[];
  /** Pages regroupées sous cette entrée, affichées en onglets en haut de la page. */
  onglets?: readonly OngletSection[];
};

const TOUS: readonly Role[] = ROLES;

/**
 * Menu principal (phase 7, docs/phase7.md) : 7 entrées, les pages proches regroupées en onglets.
 * Barre latérale sur ordinateur, page « Moi » sur téléphone.
 */
export const MENU: readonly EntreeMenu[] = [
  {
    href: "/",
    libelle: "Ma semaine",
    icone: "accueil",
    roles: TOUS,
    onglets: [
      { href: "/", libelle: "Vue d'ensemble", roles: TOUS },
      { href: "/agenda", libelle: "Agenda", roles: ["direction", "developpement", "execution"] },
      { href: "/decisions", libelle: "Décisions", roles: ["direction", "developpement"] },
      { href: "/alertes", libelle: "Alertes", roles: ["direction", "developpement", "execution"] },
      { href: "/relances", libelle: "Relances", roles: ["direction", "developpement"] },
    ],
  },
  { href: "/immobilier", libelle: "Opérations", icone: "immobilier", roles: ["direction", "developpement"] },
  {
    href: "/chantiers",
    libelle: "Chantiers",
    icone: "chantiers",
    roles: TOUS,
    onglets: [
      { href: "/chantiers", libelle: "Chantiers", roles: ["direction", "developpement", "execution"] },
      { href: "/renovation", libelle: "Clients et devis", roles: ["direction", "developpement"] },
      { href: "/taches", libelle: "Tâches", roles: ["direction", "execution", "sous_traitant"] },
    ],
  },
  {
    href: "/finances/tresorerie",
    libelle: "Argent",
    icone: "finances",
    roles: ["direction"],
    onglets: [
      { href: "/finances/tresorerie", libelle: "Trésorerie", roles: ["direction"] },
      { href: "/finances/financements", libelle: "Financements", roles: ["direction"] },
      { href: "/finances", libelle: "Dépenses et factures", roles: ["direction"] },
    ],
  },
  {
    href: "/contacts",
    libelle: "Partenaires",
    icone: "partenaires",
    roles: ["direction", "developpement", "execution"],
    onglets: [
      { href: "/contacts", libelle: "Carnet", roles: ["direction", "developpement"] },
      { href: "/contacts/investisseurs", libelle: "Investisseurs", roles: ["direction", "developpement"] },
      { href: "/sous-traitants", libelle: "Sous-traitants", roles: ["direction", "developpement", "execution"] },
    ],
  },
  {
    href: "/comptes-rendus",
    libelle: "Équipe",
    icone: "equipe",
    roles: ["direction", "developpement", "execution"],
    onglets: [
      { href: "/equipe/qui-fait-quoi", libelle: "Qui fait quoi", roles: ["direction", "developpement", "execution"] },
      { href: "/comptes-rendus", libelle: "Comptes rendus", roles: ["direction", "developpement", "execution"] },
      { href: "/objectifs", libelle: "Objectifs", roles: ["direction", "developpement"] },
      { href: "/equipe/charge", libelle: "Charge de travail", roles: ["direction", "developpement"] },
    ],
  },
  {
    href: "/parametres",
    libelle: "Paramètres",
    icone: "parametres",
    roles: ["direction"],
    onglets: [
      { href: "/parametres", libelle: "Règles et accès", roles: ["direction"] },
      { href: "/parametres/societes", libelle: "Sociétés", roles: ["direction"] },
    ],
  },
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
    { href: "/immobilier", libelle: "Opérations", icone: "immobilier", roles: TOUS },
    { href: "/renovation", libelle: "Devis", icone: "renovation", roles: TOUS },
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

/**
 * Menu d'un rôle : seulement ses entrées et ses onglets. Une entrée mène au premier
 * onglet qu'il peut ouvrir (un sous-traitant arrive sur « Tâches » depuis « Chantiers »).
 */
export function menuPour(role: Role): EntreeMenu[] {
  return MENU.filter((e) => e.roles.includes(role)).flatMap((e) => {
    if (!e.onglets) return [e];
    const onglets = e.onglets.filter((o) => o.roles.includes(role));
    if (onglets.length === 0) return [];
    if (onglets.some((o) => o.href === e.href)) return [{ ...e, onglets }];
    // Entrée réduite à un seul onglet pour ce rôle : elle prend son nom (« Tâches » pour un sous-traitant).
    const [premier] = onglets;
    return [{ ...e, href: premier.href, libelle: onglets.length === 1 ? premier.libelle : e.libelle, onglets }];
  });
}

/** Tous les chemins rattachés à une entrée du menu (elle-même et ses onglets). */
export function cheminsEntree(e: EntreeMenu): string[] {
  return [e.href, ...(e.onglets ?? []).map((o) => o.href)];
}

export function ongletsPour(role: Role) {
  return ONGLETS[role];
}

function correspond(chemin: string, href: string): boolean {
  if (href === "/") return chemin === "/";
  return chemin === href || chemin.startsWith(`${href}/`);
}

export function peutAcceder(role: Role, chemin: string): boolean {
  if (chemin === "/" || chemin.startsWith("/moi")) return true;
  if (role === "sous_traitant" && chemin.startsWith("/sous-traitants/moi")) return true;
  // Dépenses proposées : hors menu, ouvertes par « + » puis « Dépense ».
  if (chemin === "/depenses" || chemin.startsWith("/depenses/")) return ACTIONS_RAPIDES.depense.roles.includes(role);
  // La page la plus précise décide (« /parametres/societes » plutôt que « /parametres »).
  // Une entrée à onglets n'ouvre que ses onglets : ce sont eux qui portent les rôles.
  const pages = MENU.flatMap((e): { href: string; roles: readonly Role[] }[] => [...(e.onglets ?? [e])]).filter(
    (p) => p.href !== "/" && correspond(chemin, p.href),
  );
  if (pages.length === 0) return false;
  const plusPrecise = pages.reduce((a, b) => (b.href.length > a.href.length ? b : a));
  return pages.filter((p) => p.href === plusPrecise.href).some((p) => p.roles.includes(role));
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
