import { expect, test as setup } from "@playwright/test";
import { etat, MOT_DE_PASSE_DEMO, ROLES_DEMO, type RoleDemo } from "./comptes";

// Se connecte une fois avec chacun des 4 comptes de démo et garde la session.
for (const role of Object.keys(ROLES_DEMO) as RoleDemo[]) {
  setup(`connexion ${role}`, async ({ page }) => {
    await page.goto("/connexion");
    await page.getByLabel("Email").fill(ROLES_DEMO[role].email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(MOT_DE_PASSE_DEMO);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(ROLES_DEMO[role].nom);
    await page.context().storageState({ path: etat(role) });
  });
}
