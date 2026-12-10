import { expect, type Page, test } from "@playwright/test";
import { etat } from "./comptes";

// D-096 : avec une société choisie en haut de l'écran, chaque page ne montre que ce qui la
// concerne. Seul pont : le chantier qui sert une opération (et l'opération qu'il sert).
test.use({ storageState: etat("direction") });

async function choisir(page: Page, nom: RegExp) {
  await page.getByTestId("selecteur-societe").click();
  await page.getByRole("menuitem", { name: nom }).click();
  await expect(page.getByTestId("selecteur-societe")).toHaveAccessibleName(new RegExp(`actuellement : ${nom.source}`));
}

/** Les références (IM-001, CH-002, RV-003, DV-004…) vers lesquelles pointent les liens de la page. */
async function refsDesLiens(page: Page) {
  const hrefs = await page.locator("main a[href]").evaluateAll((liens) => liens.map((a) => a.getAttribute("href") ?? ""));
  return [...new Set(hrefs.flatMap((h) => h.match(/\b(?:IM|CH|RV|DV|AG|FA)-\d{3}\b/g) ?? []))];
}

test("AM INVEST : ni rénovation, ni l'autre marchand ; son chantier oui", async ({ page }) => {
  await page.goto("/alertes");
  await choisir(page, /AM INVEST/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Alertes · AM INVEST");
  const alertes = await refsDesLiens(page);
  expect(alertes.filter((r) => /^(RV|DV|FA)-/.test(r) || ["IM-011", "CH-001", "CH-002", "CH-003"].includes(r))).toEqual([]);

  await page.goto("/renovation");
  await expect(page.getByText("Rien pour AM INVEST")).toBeVisible();

  await page.goto("/taches");
  const taches = await refsDesLiens(page);
  expect(taches.filter((r) => r !== "CH-004")).toEqual([]);
});

test("Club : le Club reste dans le Club", async ({ page }) => {
  await page.goto("/alertes");
  await choisir(page, /Club des marchands de biens/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Alertes · Club des marchands de biens");
  const alertes = await refsDesLiens(page);
  expect(alertes.filter((r) => r !== "IM-006")).toEqual([]);

  await page.goto("/taches");
  expect(await refsDesLiens(page)).toEqual([]);

  await page.goto("/agenda");
  const agenda = await refsDesLiens(page);
  expect(agenda.filter((r) => r !== "IM-006")).toEqual([]);
});

test("Argent : chaque société ne compte que l'argent de ses propres chantiers", async ({ page }) => {
  await page.goto("/finances");
  await choisir(page, /AM INVEST/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Argent · AM INVEST");
  // Le chantier CH-004 sert une opération d'AM INVEST mais c'est la rénovation qui le facture.
  expect((await refsDesLiens(page)).filter((r) => r.startsWith("CH-"))).toEqual([]);
});

test("la fiche chantier dit qui réalise et pour quelle opération", async ({ page }) => {
  await page.goto("/chantiers/CH-001");
  const liens = page.getByTestId("liens-societes");
  await expect(liens).toContainText("Réalisé par");
  await expect(liens).toContainText("Rénovation");
  await expect(liens.getByRole("link", { name: "IM-011" })).toHaveAttribute("href", "/immobilier/IM-011");
  await expect(liens).toContainText("Cargnoni");

  // Chantier client : pas d'opération liée.
  await page.goto("/chantiers/CH-002");
  await expect(page.getByTestId("liens-societes")).not.toContainText("Pour");
});
