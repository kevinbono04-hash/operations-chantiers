# Serveur MCP Opérations & Chantiers

Permet à Claude (Desktop ou Code) d'interroger la base : outils, sécurité et installation
sont décrits dans le [README principal](../README.md#interroger-la-base-avec-claude-serveur-mcp).

```bash
npm install && npm run build   # construit dist/index.js
npm test                       # tests contre la base locale (npx supabase start)
```

Variables d'environnement : `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (clé publique),
`MCP_EMAIL`, `MCP_MOT_DE_PASSE` (un compte de l'application), et `MCP_ECRITURE=oui`
pour activer `ajouter_note` et `creer_tache`.
