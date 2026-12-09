# Opérations & Chantiers

Plateforme interne (web + mobile PWA) qui pilote deux activités liées : **marchand de biens** et **société de rénovation**.

Les règles du projet sont dans [`CLAUDE.md`](CLAUDE.md).

## Avancement

| Phase | Contenu | État |
|---|---|---|
| 0 | Étude de MaBrik Immo et de Réa, fusion | ✅ Livrée ; questions métier tranchées le 09/12/2026 |
| 1 | Socle : authentification, rôles, RLS, navigation, paramètres, démo | — |
| 2 à 6 | Immobilier, chantiers, rénovation et finances, pilotage, MCP et déploiement | — |

## Documents

- [`docs/fusion.md`](docs/fusion.md) : ce qu'on reprend, adapte ou améliore, avec les questions métier
- [`docs/recon/mabrik.md`](docs/recon/mabrik.md) et [`docs/recon/rea.md`](docs/recon/rea.md) : l'étude des deux outils
- [`docs/recon/features.csv`](docs/recon/features.csv) : la grille des fonctions (score avec `python3 .claude/skills/replica-diff/parity.py docs/recon/features.csv`)
- [`docs/decisions.md`](docs/decisions.md) : le journal des décisions
