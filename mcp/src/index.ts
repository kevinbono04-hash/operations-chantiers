#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { connecter, lireConfig } from "./connexion.js";
import * as o from "./outils.js";

// Serveur MCP « Opérations & Chantiers » (CLAUDE.md §8) : Claude interroge la base
// avec les droits d'un compte de l'application. Lecture seule par défaut ; les deux
// outils d'écriture n'existent que si MCP_ECRITURE=oui.

const config = lireConfig();
let client: Promise<SupabaseClient> | null = null;
const db = () => (client ??= connecter(config).catch((e) => ((client = null), Promise.reject(e))));

const serveur = new McpServer({ name: "operations-chantiers", version: "1.0.0" });

function outil<A>(executer: (db: SupabaseClient, args: A) => Promise<{ texte: string }>) {
  return async (args: A) => {
    try {
      const r = await executer(await db(), args);
      return { content: [{ type: "text" as const, text: r.texte }] };
    } catch (e) {
      return { content: [{ type: "text" as const, text: e instanceof Error ? e.message : String(e) }], isError: true };
    }
  };
}

const lecture = { readOnlyHint: true, openWorldHint: false };
const ref = (exemple: string) => z.string().trim().min(3).max(20).describe(`Référence, par exemple ${exemple}`);

serveur.registerTool(
  "lister_operations",
  {
    title: "Lister les opérations immobilières",
    description: "Opérations immobilières (marchand de biens) avec prix, bénéfice et marge. Sans statut : les opérations actives.",
    inputSchema: {
      statut: z.string().max(40).optional().describe("Statut exact : Nouveau, À chiffrer, Analysé, Visité, Offre faite, Compromis, Acheté, En travaux, En vente, Vendu, Abandonné…"),
      ville: z.string().max(80).optional().describe("Ville (recherche partielle)"),
    },
    annotations: lecture,
  },
  outil((d, a: { statut?: string; ville?: string }) => o.listerOperations(d, a.statut, a.ville)),
);

serveur.registerTool(
  "fiche_operation",
  { title: "Fiche d'une opération", description: "Tout le détail d'une opération : chiffres, dates clés, vérifications, lots.", inputSchema: { ref: ref("IM-005") }, annotations: lecture },
  outil((d, a: { ref: string }) => o.ficheOperation(d, a.ref)),
);

serveur.registerTool(
  "lister_chantiers",
  {
    title: "Lister les chantiers",
    description: "Chantiers avec avancement, retard, budget et problèmes ouverts. Sans statut : tous sauf les terminés.",
    inputSchema: { statut: z.string().max(40).optional().describe("À préparer, Planifié, En cours, En pause, Réception, Réserves, Terminé") },
    annotations: lecture,
  },
  outil((d, a: { statut?: string }) => o.listerChantiers(d, a.statut)),
);

serveur.registerTool(
  "etat_chantier",
  {
    title: "État d'un chantier",
    description: "État d'un chantier : budget, avancement, retard, problèmes ouverts, tâches en cours, dernières photos (liens valables 1 h).",
    inputSchema: { ref: ref("CH-002") },
    annotations: lecture,
  },
  outil((d, a: { ref: string }) => o.etatChantier(d, a.ref)),
);

serveur.registerTool(
  "alertes",
  { title: "Alertes", description: "Toutes les alertes en cours (règles non respectées, échéances, retards, blocages), les urgentes d'abord.", annotations: lecture },
  outil((d) => o.alertes(d)),
);

serveur.registerTool(
  "pipeline_renovation",
  { title: "Pipeline rénovation", description: "Leads de rénovation par étape, montants des devis et marge pondérée.", annotations: lecture },
  outil((d) => o.pipelineRenovation(d)),
);

serveur.registerTool(
  "rechercher_contact",
  {
    title: "Rechercher un contact",
    description: "Cherche un contact (client, agence, sous-traitant, notaire…) par nom, société, ville, email ou téléphone.",
    inputSchema: { texte: z.string().trim().min(2).max(80) },
    annotations: lecture,
  },
  outil((d, a: { texte: string }) => o.rechercherContact(d, a.texte)),
);

serveur.registerTool(
  "resume_semaine",
  { title: "Résumé de la semaine", description: "Activité de la semaine par personne et indicateurs face aux objectifs en cours.", annotations: lecture },
  outil((d) => o.resumeSemaine(d)),
);

if (config.ecriture) {
  serveur.registerTool(
    "ajouter_note",
    {
      title: "Ajouter une note",
      description: "Ajoute une note au journal d'un chantier (CH-…) ou aux notes d'une opération (IM-…).",
      inputSchema: { objet: ref("CH-002 ou IM-005"), texte: z.string().trim().min(1).max(4000) },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    outil((d, a: { objet: string; texte: string }) => o.ajouterNote(d, a.objet, a.texte)),
  );
  serveur.registerTool(
    "creer_tache",
    {
      title: "Créer une tâche de chantier",
      description: "Crée une tâche sur un chantier, éventuellement assignée à une personne ou à un sous-traitant, avec une échéance.",
      inputSchema: {
        chantier: ref("CH-002"),
        titre: z.string().trim().min(2).max(200),
        assigne: z.string().trim().max(80).optional().describe("Nom de la personne ou société du sous-traitant"),
        echeance: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("AAAA-MM-JJ"),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    outil((d, a: { chantier: string; titre: string; assigne?: string; echeance?: string }) => o.creerTache(d, a.chantier, a.titre, a.assigne, a.echeance)),
  );
}

await serveur.connect(new StdioServerTransport());
console.error(`Serveur MCP Opérations & Chantiers prêt (${config.ecriture ? "lecture et écriture" : "lecture seule"}, compte ${config.email}).`);
