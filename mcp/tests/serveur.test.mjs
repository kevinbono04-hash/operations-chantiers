// Tests du serveur MCP contre la base LOCALE (npx supabase start + db reset) :
// un vrai client MCP lance le serveur et appelle ses outils, comme Claude.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const envLocal = Object.fromEntries(
  readFileSync(new URL("../../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const URL_LOCALE = envLocal.NEXT_PUBLIC_SUPABASE_URL;
assert.match(URL_LOCALE, /127\.0\.0\.1|localhost/, "Les tests MCP ne tournent que sur la base locale.");

async function demarrer(email, ecriture = false) {
  const client = new Client({ name: "tests", version: "1.0.0" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [new URL("../dist/index.js", import.meta.url).pathname],
      env: {
        PATH: process.env.PATH ?? "",
        SUPABASE_URL: URL_LOCALE,
        SUPABASE_PUBLISHABLE_KEY: envLocal.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        MCP_EMAIL: email,
        MCP_MOT_DE_PASSE: "demo-2026", // comptes FICTIFS de la base locale
        ...(ecriture ? { MCP_ECRITURE: "oui" } : {}),
      },
      stderr: "ignore",
    }),
  );
  return client;
}
const texte = (r) => r.content.map((c) => c.text).join("\n");

describe("serveur MCP, compte direction, lecture seule", () => {
  let client;
  before(async () => (client = await demarrer("direction@example.com")));
  after(async () => client?.close());

  it("expose les 8 outils de lecture, et aucun outil d'écriture", async () => {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), [
      "alertes", "etat_chantier", "fiche_operation", "lister_chantiers", "lister_operations", "pipeline_renovation", "rechercher_contact", "resume_semaine",
    ]);
    assert.ok(tools.every((t) => t.annotations?.readOnlyHint === true));
  });

  it("critère de la phase 6 : « état du chantier CH-002 »", async () => {
    const r = texte(await client.callTool({ name: "etat_chantier", arguments: { ref: "CH-002" } }));
    assert.match(r, /^CH-002 · /);
    assert.match(r, /Avancement : \d+ % réalisé, \d+ % prévu/);
    assert.match(r, /Budget : .* €/);
    assert.match(r, /Problèmes ouverts \(\d+\)/);
    assert.match(r, /Dernières photos/);
  });

  it("listes, fiche, alertes, pipeline, contacts, semaine", async () => {
    assert.match(texte(await client.callTool({ name: "lister_operations", arguments: {} })), /IM-005/);
    assert.match(texte(await client.callTool({ name: "fiche_operation", arguments: { ref: "im-005" } })), /Bénéfice .* marge 6,7 %/);
    assert.match(texte(await client.callTool({ name: "lister_chantiers", arguments: { statut: "En cours" } })), /CH-002/);
    assert.match(texte(await client.callTool({ name: "alertes", arguments: {} })), /URGENT · Immobilier · IM-005 : marge de 6,7 %/);
    assert.match(texte(await client.callTool({ name: "pipeline_renovation", arguments: {} })), /Devis envoyé : \d+ lead/);
    assert.match(texte(await client.callTool({ name: "rechercher_contact", arguments: { texte: "Girard" } })), /Isabelle Girard/);
    assert.match(texte(await client.callTool({ name: "resume_semaine", arguments: {} })), /Semaine du .*Objectifs en cours/s);
    assert.match(texte(await client.callTool({ name: "fiche_operation", arguments: { ref: "IM-999" } })), /introuvable/);
  });
});

describe("serveur MCP, droits du compte", () => {
  it("un compte exécution ne voit ni l'immobilier ni les chantiers des autres", async () => {
    const client = await demarrer("execution@example.com");
    try {
      assert.match(texte(await client.callTool({ name: "lister_operations", arguments: {} })), /Aucune opération/);
      const chantiers = texte(await client.callTool({ name: "lister_chantiers", arguments: {} }));
      assert.match(chantiers, /CH-002/);
      assert.doesNotMatch(chantiers, /CH-003/);
    } finally {
      await client.close();
    }
  });

  it("refuse de démarrer avec la clé secrète", async () => {
    const client = new Client({ name: "tests", version: "1.0.0" });
    await assert.rejects(
      client.connect(
        new StdioClientTransport({
          command: process.execPath,
          args: [new URL("../dist/index.js", import.meta.url).pathname],
          env: { PATH: process.env.PATH ?? "", SUPABASE_URL: URL_LOCALE, SUPABASE_PUBLISHABLE_KEY: "sb_secret_x", MCP_EMAIL: "a@b.c", MCP_MOT_DE_PASSE: "x" },
          stderr: "ignore",
        }),
      ),
    );
  });
});

describe("serveur MCP, écriture activée (MCP_ECRITURE=oui)", () => {
  it("ajoute une note au journal et crée une tâche, sous la RLS du compte", async () => {
    const client = await demarrer("direction@example.com", true);
    const marque = `Note MCP ${Date.now()}`;
    try {
      const { tools } = await client.listTools();
      assert.ok(tools.some((t) => t.name === "creer_tache"));
      assert.match(texte(await client.callTool({ name: "ajouter_note", arguments: { objet: "CH-002", texte: marque } })), /Note ajoutée au journal du chantier CH-002/);
      assert.match(
        texte(await client.callTool({ name: "creer_tache", arguments: { chantier: "CH-002", titre: marque, assigne: "Karim", echeance: "2026-12-18" } })),
        /créée sur CH-002 · assignée à Karim Benali · échéance 18\/12\/2026/,
      );
      assert.match(texte(await client.callTool({ name: "ajouter_note", arguments: { objet: "XX-1", texte: "x" } })), /non reconnu/);
    } finally {
      await client.close();
      // Nettoyage (base locale seulement) avec la clé secrète des tests.
      const { createClient } = await import("@supabase/supabase-js");
      const base = createClient(URL_LOCALE, envLocal.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
      await base.from("journal_chantier").delete().eq("texte", marque);
      await base.from("taches").delete().eq("titre", marque);
    }
  });

  it("l'exécution ne peut pas créer de tâche (RLS), même avec l'écriture activée", async () => {
    const client = await demarrer("execution@example.com", true);
    try {
      const { data } = { data: texte(await client.callTool({ name: "creer_tache", arguments: { chantier: "CH-002", titre: "Interdit" } })) };
      assert.match(data, /refusée|introuvable/);
    } finally {
      await client.close();
    }
  });
});
