export const ROLES_DEMO = {
  direction: { email: "direction@example.com", nom: "Claire" },
  developpement: { email: "developpement@example.com", nom: "Hugo" },
  execution: { email: "execution@example.com", nom: "Karim" },
  sous_traitant: { email: "soustraitant@example.com", nom: "Sébastien" },
} as const;

export type RoleDemo = keyof typeof ROLES_DEMO;
export const MOT_DE_PASSE_DEMO = "demo-2026"; // comptes FICTIFS de la base locale uniquement

export const etat = (role: RoleDemo) => `playwright/.auth/${role}.json`;
