# Journal des décisions

Chaque décision indique son **statut** :
- **validée** : tu l'as confirmée ;
- **par défaut** : je l'applique sauf avis contraire de ta part ;
- **technique** : c'est un choix de lead dev, sans impact sur le métier.

## Phase 0

### D-001 : un dépôt dédié (validée)
La plateforme vit dans son propre dépôt privé, `operations-chantiers`, séparé de Gold-daytrader. Les deux projets n'ont aucun lien, et chacun garde ses règles.
L'intégration GitHub de Claude ne peut pas créer de dépôt (erreur 403). Tu dois donc le créer vide sur github.com, puis je pousse le travail.

### D-002 : installation de replica-skill (technique)
La commande `/plugin` ne peut pas être lancée depuis une session cloud. J'ai donc utilisé la méthode de secours prévue au CLAUDE.md : les 11 dossiers `replica-*` sont copiés dans `.claude/skills/`.
Avant de les installer, j'ai relu le code : il ne contient que des consignes et 6 petits outils Python, sans accès réseau.

### D-003 : craft-anything n'est pas installé (technique)
Il était optionnel, et je l'ai écarté pour trois raisons :
- il est en version alpha ;
- il faut compiler un gros projet Rust (version 1.97 ou plus récente) ;
- ses outils servent surtout à **inspecter ou décompiler du code** (applications, sites, binaires), ce que notre méthode exclut : nous étudions les parcours, pas le code des autres.

replica-skill couvre tout le besoin.

### D-004 : chaîne de skills retenue (technique)

| Étape | Skill | Usage chez nous |
|---|---|---|
| 1 | `replica-recon` | Cartographie des écrans, parcours et champs (fait : `docs/recon/`) |
| 2 | `replica-architect` | Schéma Supabase, RLS et ordre de construction (début de la phase 1) |
| 3 | `replica-design` | Jetons de design **à nous** (couleurs, typographie, contraste vérifié) |
| 4 | `replica-build` + `replica-backend` | Construction écran par écran, authentification et données (phases 1 à 6) |
| 5 | `replica-test` + `replica-diff` | Tests Playwright en mobile et en ordinateur, score de couverture via `docs/recon/features.csv` |

Je n'utilise pas `replica-brand`, `replica-launch` et `replica-entrepreneur`, conçus pour un produit à vendre ; leur méthode de lecture des avis a quand même servi pendant la recon. De `replica-deploy`, je ne garde que la liste de contrôle avant mise en ligne (phase 6).

### D-005 : recon uniquement sur sources publiques (technique)
- J'ai ouvert, avec ton accord, l'accès réseau à 8 domaines publics : les sites des deux éditeurs, l'App Store, Capterra, Appvizer et Trustpilot.
- Trustpilot bloque les robots ; je ne l'ai pas contourné.
- Aucun compte d'essai n'a été utilisé. Les nombres de clics des deux outils sont donc des **estimations**, signalées comme telles.

### D-006 : dossier `inspiration/` absent (technique)
Aucune capture ni note fournie. Tu pourras en déposer à tout moment, et je les intégrerai.

### D-007 : nos formules font foi (technique)
Les maquettes publiques de MaBrik affichent des pourcentages de marge incohérents avec leurs propres chiffres. On garde les formules de la section 4 du CLAUDE.md, et chacune aura son test unitaire.

### D-008 : statuts et phases d'une opération (par défaut)
On garde les 12 statuts du CLAUDE.md pour le kanban. La barre « avancement par phase » (idée de MaBrik) les regroupe ainsi :

| Phase | Statuts couverts |
|---|---|
| Étude | Nouveau, À chiffrer, Analysé, Visité, Offre faite |
| Achat | Offre acceptée, Compromis, Acheté |
| Travaux | En travaux |
| Vente | En vente, Vendu |

« Abandonné » sort de la barre : l'opération est grisée, mais reste visible sur la carte avec un filtre.

### D-009 : réponses par défaut aux questions métier Q1 à Q6 (par défaut, en attente de ta réponse)
Voir `docs/fusion.md`, section « Questions métier pour toi ». En résumé :
- **TVA** : régime « Aucune » par défaut.
- **Notaire** : 3 %, modifiable.
- **Lots** : revente globale en V1.
- **Société** : un champ « Société ».
- **Accès client** : pas en V1.
- **Démo** : 2 directeurs.

### D-010 : données hébergées en Europe (technique)
Le projet Supabase sera créé dans une région de l'Union européenne (Paris si elle est disponible sur l'offre gratuite, sinon Francfort). C'est un choix lié au RGPD.
