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
| 6 | Serveur MCP (Claude interroge la base), exports CSV et sauvegarde JSON, carte, tâche anti-pause, documentation | ✅ Livrée le 10/12/2026 |

## Version en ligne (démonstration)

**https://operations-chantiers.gd-913a2d.workers.dev** : données fictives, mêmes 4 comptes que ci-dessous. Le mot de passe en ligne n'est **pas** `demo-2026` : il t'a été donné dans la conversation et n'est écrit nulle part dans le dépôt. Détails dans `docs/decisions.md` (D-043).

Remettre en ligne après une modification :

```bash
NEXT_PUBLIC_SUPABASE_URL=… NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=… NEXT_PUBLIC_SITE_URL=… \
CLOUDFLARE_API_TOKEN=… npm run deploy
```

Les migrations de `supabase/migrations/` s'appliquent à la base en ligne avant la mise en ligne du site.

### Sur téléphone

Ouvrir le lien dans Safari (iPhone) ou Chrome (Android), se connecter, puis « Partager → Sur l'écran d'accueil » (iPhone) ou « Installer l'application » (Android) : l'application s'ouvre ensuite en plein écran, comme une application du téléphone.

### Base toujours éveillée

Le projet Supabase gratuit se met en pause après 7 jours sans activité. La tâche planifiée [`.github/workflows/maintien-actif.yml`](.github/workflows/maintien-actif.yml) appelle chaque matin `/api/sante` (qui interroge la base, sans renvoyer de données). Rien à configurer ; pour une autre adresse, créer la variable `ADRESSE_APPLICATION` dans GitHub (Settings → Secrets and variables → Actions → Variables). On peut la lancer à la main depuis l'onglet « Actions » du dépôt.

### Passer aux vraies données

1. Créer un nouveau projet Supabase (gratuit), appliquer les migrations (`npx supabase link` puis `npx supabase db push`) **sans** `seed.sql`.
2. Créer le premier compte de direction dans Supabase (Authentication → Users), puis inviter l'équipe depuis Paramètres → Équipe.
3. Mettre en ligne avec les nouvelles valeurs (commande ci-dessus) et poser la clé secrète côté Cloudflare : `npx wrangler secret put SUPABASE_SECRET_KEY`.
4. Régler les règles de gestion dans Paramètres → Règles (apport maximum, taux de crédit…).

### Exports et sauvegarde

Chaque liste a son bouton « Exporter CSV » (fichier lisible directement par Excel). La direction trouve tous les exports et la **sauvegarde complète en JSON** dans Paramètres → Données.

## Interroger la base avec Claude (serveur MCP)

Le dossier [`mcp/`](mcp/) contient un serveur MCP : Claude Desktop ou Claude Code peuvent répondre à « état du chantier CH-002 », « quelles alertes aujourd'hui ? », « résumé de la semaine »…

| Outil | Ce qu'il donne |
|---|---|
| `lister_operations(statut?, ville?)` | opérations avec prix, bénéfice, marge |
| `fiche_operation(ref)` | tout le détail d'une opération |
| `lister_chantiers(statut?)` | chantiers avec avancement, retard, budget |
| `etat_chantier(ref)` | budget, avancement, retard, problèmes, tâches, dernières photos |
| `alertes()` | toutes les alertes, les urgentes d'abord |
| `pipeline_renovation()` | leads par étape, devis, marge pondérée |
| `rechercher_contact(texte)` | contacts par nom, société, ville, email, téléphone |
| `resume_semaine()` | activité de la semaine et objectifs |
| `ajouter_note(objet, texte)` | *écriture* : note au journal d'un chantier ou d'une opération |
| `creer_tache(chantier, titre, assigne?, echeance?)` | *écriture* : tâche de chantier |

**Sécurité** : le serveur se connecte avec un **compte de l'application** (adresse et mot de passe) et voit exactement ce que ce compte voit (mêmes droits, appliqués par la base). Il n'utilise jamais la clé secrète et refuse de démarrer si on la lui donne. Il est en **lecture seule** : les deux outils d'écriture n'existent que si `MCP_ECRITURE=oui`. Conseil : inviter un compte dédié (par exemple « Claude », rôle Direction pour tout voir, ou Développement pour ne pas voir les finances).

**Installation** (une fois, sur l'ordinateur qui fait tourner Claude) :

```bash
cd mcp
npm install
npm run build
```

**Claude Desktop** : Réglages → Développeur → Modifier la configuration, puis ajouter dans `claude_desktop_config.json` (adapter le chemin et les valeurs) et redémarrer Claude Desktop :

```json
{
  "mcpServers": {
    "operations-chantiers": {
      "command": "node",
      "args": ["/chemin/vers/operations-chantiers/mcp/dist/index.js"],
      "env": {
        "SUPABASE_URL": "https://VOTRE-PROJET.supabase.co",
        "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_…",
        "MCP_EMAIL": "claude@votre-societe.fr",
        "MCP_MOT_DE_PASSE": "…"
      }
    }
  }
}
```

**Claude Code** :

```bash
claude mcp add operations-chantiers --scope user \
  -e SUPABASE_URL=https://VOTRE-PROJET.supabase.co \
  -e SUPABASE_PUBLISHABLE_KEY=sb_publishable_… \
  -e MCP_EMAIL=claude@votre-societe.fr \
  -e MCP_MOT_DE_PASSE=… \
  -- node /chemin/vers/operations-chantiers/mcp/dist/index.js
```

Ajouter `-e MCP_ECRITURE=oui` (ou `"MCP_ECRITURE": "oui"`) pour autoriser les notes et les tâches. Le mot de passe reste dans la configuration de Claude, sur l'ordinateur : il n'est jamais dans le dépôt.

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
npm run test:mcp        # serveur MCP : un vrai client appelle chaque outil (base locale démarrée)
npm run test:e2e        # parcours dans le navigateur, en téléphone (390 px) et en ordinateur
npm run test:tout       # tout
```

Les captures d'écran de chaque phase sont dans `docs/captures/`.

## Documents

- [`docs/fusion.md`](docs/fusion.md) : ce qu'on reprend, adapte ou améliore, avec les questions métier
- [`docs/recon/mabrik.md`](docs/recon/mabrik.md) et [`docs/recon/rea.md`](docs/recon/rea.md) : l'étude des deux outils
- [`docs/recon/features.csv`](docs/recon/features.csv) : la grille des fonctions (score avec `python3 .claude/skills/replica-diff/parity.py docs/recon/features.csv`)
- [`docs/decisions.md`](docs/decisions.md) : le journal des décisions
