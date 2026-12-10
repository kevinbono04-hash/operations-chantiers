import { expect, test } from "@playwright/test";
import { admin } from "../rls/aide";
import { etat } from "./comptes";

// Liens des emails Supabase par défaut (projet gratuit en ligne : modèles non modifiables) :
// la session arrive après le « # ». Elle doit remplacer une session déjà ouverte sur l'appareil.
test.describe.configure({ mode: "serial" });

async function lienInvitation(nom: string) {
  const email = `invite-${Date.now()}@example.com`;
  const { data, error } = await admin().auth.admin.generateLink({
    type: "invite",
    email,
    options: { data: { nom }, redirectTo: "http://localhost:3000/auth/nouveau-mot-de-passe" },
  });
  if (error || !data.user) throw error ?? new Error("lien non créé");
  return { lien: data.properties.action_link, id: data.user.id };
}

test.describe("lien d'invitation (email par défaut)", () => {
  const crees: string[] = [];
  test.afterAll(async () => {
    for (const id of crees) await admin().auth.admin.deleteUser(id);
  });

  test("sur un appareil déjà connecté avec un autre compte, c'est bien le nouveau compte qui s'ouvre", async ({ browser }) => {
    const contexte = await browser.newContext({ storageState: etat("direction") });
    const page = await contexte.newPage();
    const { lien, id } = await lienInvitation("Paul Testeur");
    crees.push(id);
    await page.goto(lien);
    await expect(page.getByRole("heading", { name: "Bonjour Paul" })).toBeVisible({ timeout: 20000 });
    expect(page.url()).not.toContain("#");
    await page.getByLabel("Nouveau mot de passe").fill("invite-2026");
    await page.getByLabel("Confirmation").fill("invite-2026");
    await page.getByRole("button", { name: "Enregistrer et entrer" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 20000 });
    await expect(page.getByText("Paul").first()).toBeVisible();
    await contexte.close();
  });

  test("sur un appareil neuf, le lien ouvre aussi le formulaire", async ({ browser }) => {
    const contexte = await browser.newContext();
    const page = await contexte.newPage();
    const { lien, id } = await lienInvitation("Lina Essai");
    crees.push(id);
    await page.goto(lien);
    await expect(page.getByRole("heading", { name: "Bonjour Lina" })).toBeVisible({ timeout: 20000 });
    await contexte.close();
  });

  test("un lien expiré renvoie vers la connexion avec un message", async ({ browser }) => {
    const contexte = await browser.newContext();
    const page = await contexte.newPage();
    await page.goto("/auth/nouveau-mot-de-passe#error=access_denied&error_code=otp_expired");
    await page.waitForURL(/\/connexion\?erreur=lien/, { timeout: 20000 });
    await contexte.close();
  });
});
