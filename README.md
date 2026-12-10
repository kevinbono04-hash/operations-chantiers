# Opérations & Chantiers

Plateforme interne (web + mobile PWA) qui pilote deux activités liées : **marchand de biens** et **société de rénovation**.

Les règles du projet sont dans [`CLAUDE.md`](CLAUDE.md).

## Avancement

| Phase | Contenu | État |
|---|---|---|
| 0 | Étude de MaBrik Immo et de Réa, fusion | ✅ Livrée ; questions métier tranchées le 09/12/2026 |
| 1 | Socle : authentification, rôles, RLS, navigation, paramètres, démo | ✅ Livrée le 09/12/2026 |
| 2 | Immobilier : opérations, calculateur, kanban, vérifications, scénarios, contacts, agences | ✅ Livrée le 09/12/2026 |
| 3 | Chantiers : fiche à onglets, planning Gantt, tâches, photos (2 clics, hors ligne, annotation), journal, problèmes, fil | ✅ Livrée le 09/12/2026 |
| 4 | Rénovation et finances : leads en kanban, visite technique sur téléphone, devis (bibliothèque de prix, marge en direct, PDF), avenants, dépenses validées en direct, factures et encaissements, réserves sur plan | ✅ Livrée le 10/12/2026 |
| 5 | Pilotage : alertes (toutes les règles) et cloche, relances automatiques, compte rendu du soir prérempli, objectifs face au réalisé, tableaux de bord par rôle, rapport de chantier PDF | ✅ Livrée le 10/12/2026 |
| 6 | Serveur MCP, déploiement définitif, carte | — |

## Version en ligne (démonstration)

**https://operations-chantiers.gd-913a2d.workers.dev** : données fictives, mêmes 4 comptes que ci-dessous. Le mot de passe en ligne n'est **pas** `demo-2026` : il t'a été donné dans la conversation et n'est écrit nulle part dans le dépôt. Détails dans `docs/decisions.md` (D-043).

Remettre en ligne après une modification :

```bash
NEXT_PUBLIC_SUPABASE_URL=… NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=… NEXT_PUBLIC_SITE_URL=… \
CLOUDFLARE_API_TOKEN=… npm run deploy
```

Les migrations de `supabase/migrations/` s'appliquent à la base en ligne avant la mise en ligne du site.

## Lancer l'application sur ton ordinateur

Il faut [Node.js](https://nodejs.org) 22 ou plus récent, et [Docker](https://www.docker.com) (il fait tourner la base Supabase locale).

```bash
npm install
npx supabase start      # démarre la base locale (première fois : quelques minutes)
npm run db:reset        # crée les tables, les droits et les données de démonstration
```

Crée ensuite le fichier `.env.local` en copiant `.env.example`. Les valeurs locales s'affichent avec `npx supabase status`, et chaque variable est expliquée dans `.env.example`. Puis lance :

```bash
npm run dev             # puis ouvre http://localhost:3000
```

### Comptes de démonstration (base locale uniquement)

Ces données sont **fictives**. Elles n'existent que sur ta base locale : `supabase/seed.sql` n'est jamais chargé en production.

| Rôle | Email | Personne fictive |
|---|---|---|
| Direction | direction@example.com | Claire Morel |
| Développement | developpement@example.com | Hugo Lambert |
| Exécution | execution@example.com | Karim Benali |
| Sous-traitant | soustraitant@example.com | Sébastien Roux (Roux Plomberie) |

Le mot de passe de démonstration est `demo-2026`, identique pour les quatre comptes. Il ne sert qu'en local ; en production, chaque personne choisit le sien depuis son email d'invitation.

### Tests

```bash
npm test                # calculs (formules financières, formats, droits des menus)
npm run test:rls        # droits dans la base, rôle par rôle (base locale démarrée)
npm run test:e2e        # parcours dans le navigateur, en téléphone (390 px) et en ordinateur
npm run test:tout       # tout
```

Les captures d'écran de chaque phase sont dans `docs/captures/`.

## Documents

- [`docs/fusion.md`](docs/fusion.md) : ce qu'on reprend, adapte ou améliore, avec les questions métier
- [`docs/recon/mabrik.md`](docs/recon/mabrik.md) et [`docs/recon/rea.md`](docs/recon/rea.md) : l'étude des deux outils
- [`docs/recon/features.csv`](docs/recon/features.csv) : la grille des fonctions (score avec `python3 .claude/skills/replica-diff/parity.py docs/recon/features.csv`)
- [`docs/decisions.md`](docs/decisions.md) : le journal des décisions
