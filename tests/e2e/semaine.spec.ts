import { expect, test } from "@playwright/test";
import { admin } from "../rls/aide";
import { etat } from "./comptes";
import { titreUnique } from "./donnees";

// Critère « terminé » de l'étape 7d : « Le lundi matin, « Ma semaine » montre les
// 3 priorités, les décisions à prendre et l'agenda des 7 jours ».

test.describe("direction : ma semaine", () => {
  test.use({ storageState: etat("direction") });

  test("les 3 priorités, les décisions à prendre, l'agenda des 7 jours et la revue", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("priorites").getByRole("listitem")).toHaveCount(3);
    await expect(page.getByTestId("priorites")).toContainText("Lever les conditions suspensives");
    await expect(page.getByTestId("decisions-a-prendre")).toContainText("Monter l'offre à 395 000 €");
    const agenda = page.getByTestId("agenda");
    await expect(agenda.locator(":scope > li")).toHaveCount(7);
    await expect(agenda.getByRole("heading", { name: "Aujourd'hui" })).toBeVisible();
    await expect(agenda.getByRole("heading", { name: "Demain" })).toBeVisible();
    await expect(page.getByTestId("revue-progression")).toHaveText("4 sur 7");
    await expect(page.getByTestId("par-societe")).toContainText("AM INVEST");
  });

  test("ajouter une décision au registre, puis la trancher", async ({ page }, info) => {
    const titre = titreUnique(info, "Décision E2E");
    try {
      await page.goto("/decisions");
      await expect(page.getByTestId("decision").filter({ hasText: "Monter l'offre à 395 000 €" })).toBeVisible();
      await page.getByRole("button", { name: "Nouvelle décision" }).click();
      const dialogue = page.getByRole("dialog");
      await dialogue.getByLabel("Décision à prendre").fill(titre);
      await dialogue.getByLabel("Impact").selectOption("Fort");
      await dialogue.getByRole("button", { name: "Ajouter au registre" }).click();
      await expect(page.getByText(/ajoutée au registre/)).toBeVisible();

      const carte = page.getByTestId("decision").filter({ hasText: titre });
      await expect(carte).toContainText("Impact fort");
      await carte.getByRole("button", { name: `Trancher : ${titre}` }).click();
      await page.getByRole("dialog").getByLabel("Ce qui a été décidé").fill("On y va.");
      await page.getByRole("dialog").getByRole("button", { name: "Enregistrer la décision" }).click();
      await expect(page.getByText(/décision enregistrée/)).toBeVisible();
      await expect(carte).toHaveCount(0);

      await page.getByRole("link", { name: "Tranchées" }).click();
      await expect(page.getByTestId("decision").filter({ hasText: titre })).toContainText("On y va.");
    } finally {
      const { data } = await admin().from("decisions").select("id").eq("titre", titre);
      const ids = (data ?? []).map((d) => d.id);
      await admin().from("journal_activite").delete().in("record_id", ids);
      await admin().from("decisions").delete().in("id", ids);
    }
  });

  test("qui fait quoi : la direction choisit une lettre", async ({ page, isMobile }) => {
    await page.goto("/equipe/qui-fait-quoi");
    await expect(page.getByRole("navigation", { name: "Onglets de la section Équipe" })).toBeVisible();
    const cellule = page.getByLabel("Relation investisseurs : Hugo Lambert");
    await expect(cellule).toHaveValue("");
    // Une seule des deux vues modifie la matrice (les deux tournent en même temps).
    if (isMobile) return;
    const { data: activite } = await admin().from("activites_equipe").select("id").eq("nom", "Relation investisseurs").single();
    try {
      await cellule.selectOption("C");
      // L'enregistrement est silencieux : on attend qu'il soit en base avant de recharger.
      await expect
        .poll(async () => (await admin().from("qui_fait_quoi").select("lettre").eq("activite_id", activite!.id).eq("profil_id", "22222222-2222-4222-8222-222222222222").maybeSingle()).data?.lettre)
        .toBe("C");
      await page.reload();
      await expect(page.getByLabel("Relation investisseurs : Hugo Lambert")).toHaveValue("C");
    } finally {
      await admin().from("qui_fait_quoi").delete().eq("activite_id", activite!.id).eq("profil_id", "22222222-2222-4222-8222-222222222222");
    }
  });
});

test.describe("développement : ma semaine", () => {
  test.use({ storageState: etat("developpement") });

  test("voit les priorités sans les cocher, les décisions et la charge de l'équipe", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("priorites").getByRole("listitem")).toHaveCount(3);
    await expect(page.getByTestId("priorites").getByRole("checkbox")).toHaveCount(0);
    await expect(page.getByTestId("revue-progression")).toHaveCount(0);
    await expect(page.getByTestId("agenda")).toBeVisible();
    await page.goto("/equipe/charge");
    await expect(page.getByTestId("charge-personne")).toHaveCount(3);
  });
});

test.describe("exécution : équipe", () => {
  test.use({ storageState: etat("execution") });

  test("lit qui fait quoi, sans accès aux décisions", async ({ page }) => {
    await page.goto("/equipe/qui-fait-quoi");
    await expect(page.getByTestId("matrice-raci")).toBeVisible();
    await expect(page.getByTestId("matrice-raci").getByRole("combobox")).toHaveCount(0);
    await page.goto("/decisions");
    await expect(page).toHaveURL(/acces=refuse/);
  });
});
