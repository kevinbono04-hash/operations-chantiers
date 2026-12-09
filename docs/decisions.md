# Journal des décisions

Chaque décision indique son **statut** :
- **validée** : tu l'as confirmée ;
- **par défaut** : je l'applique sauf avis contraire de ta part ;
- **technique** : c'est un choix de lead dev, sans impact sur le métier.

## Phase 0

### D-001 : un dépôt dédié (validée)
La plateforme vit dans son propre dépôt privé, `operations-chantiers`, séparé de Gold-daytrader. Les deux projets n'ont aucun lien, et chacun garde ses règles.
L'intégration GitHub de Claude ne peut pas créer de dépôt (erreur 403) : tu l'as créé le 09/12/2026 et la phase 0 y est poussée (branche `main`).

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

### D-009 : réponses aux questions métier (validée le 09/12/2026)

| # | Question | Ta réponse | Ce que je fais |
|---|---|---|---|
| Q1 | TVA à la revente | « Une visibilité avec et sans TVA » | Double lecture sans TVA / avec TVA (D-011) |
| Q2 | Frais de notaire 3 % | « Oui 3 %, modifiable, et pas seulement pour le notaire » | Hypothèses par défaut réglables dans Paramètres et modifiables sur chaque opération (D-012) |
| Q3 | Divisions | « Intéressant d'avoir le choix » | Chaque opération choisit : revente globale ou par lot (D-013) |
| Q4 | Plusieurs sociétés | « Pas besoin » | Pas de champ « Société » |
| Q5 | Accès client | « L'application ne nous servira qu'à nous » | Pas d'accès client |
| Q6 | Validation des dépenses | « Une seule personne valide ; chacun propose selon son poste, et les écrans des autres se mettent à jour » | Validation unique et temps réel (D-014) |

Le CLAUDE.md a été mis à jour en conséquence : sections 2, 3, 4, 5, 6 et 10.

### D-010 : données hébergées en Europe (technique)
Le projet Supabase sera créé dans une région de l'Union européenne (Paris si elle est disponible sur l'offre gratuite, sinon Francfort). C'est un choix lié au RGPD.

### D-011 : bénéfice avec et sans TVA (validée ; formules par défaut à faire relire par l'expert-comptable)

Chaque opération affiche **deux colonnes** : « Sans TVA » (le calcul actuel) et « Avec TVA ». Pour la colonne « Avec TVA », on choisit le régime sur l'opération (par défaut : TVA sur marge). Le taux vient du paramètre `tva_taux` (20 %).

Notations : A = prix d'achat (offre cible, ou prix demandé si l'offre est vide) ; RN = revente nette (revente FAI − frais de vente) ; T = travaux, saisis TTC ; t = `tva_taux`.

- **TVA sur marge** : TVA due = max(0, RN − A) × t / (1 + t). Seul le prix d'achat est déduit de la base, ni les travaux ni les frais.
- **TVA sur prix total** : TVA due = RN × t / (1 + t) − T × t / (1 + t). La TVA payée sur les travaux devient récupérable.
- **Bénéfice avec TVA** = bénéfice − TVA due. La marge % avec TVA se calcule sur le même coût total.

**Exemple chiffré** (il servira de test unitaire) : A = 300 000 €, notaire 9 000 €, travaux 100 000 €, financement 15 000 €, portage 5 000 €, donc coût total = 429 000 €. Revente FAI 520 000 €, frais de vente 3 % = 15 600 €, donc RN = 504 400 €.

| Lecture | TVA due | Bénéfice | Marge |
|---|---|---|---|
| Sans TVA | 0 € | 75 400 € | 17,6 % |
| TVA sur marge | 34 067 € | 41 333 € | 9,6 % |
| TVA sur prix total | 67 400 € | 8 000 € | 1,9 % |

Ces formules sont volontairement simples : un seul taux, des travaux saisis TTC. Elles sont paramétrables et seront ajustées si ton expert-comptable le demande.

### D-012 : hypothèses par défaut réglables (validée ; valeurs à confirmer)

Tout taux qui pré-remplit un champ vient de Paramètres, et **reste modifiable sur chaque opération** : changer le paramètre ne modifie pas les opérations déjà saisies.

| Paramètre | Valeur | Statut |
|---|---|---|
| `immo_frais_notaire_pct` | 3 % du prix d'achat | validée |
| `immo_frais_vente_pct` | 3 % de la revente FAI | par défaut (ta réponse : « je ne sais pas » ; on garde 3 %, modifiable) |
| `immo_taux_credit_annuel` | à définir | à renseigner dans Paramètres |
| `tva_taux` | 20 % | standard |

Si d'autres frais doivent être pré-remplis en %, il suffit d'ajouter une ligne dans Paramètres.

### D-013 : divisions, revente globale ou par lot au choix (validée le 09/12/2026)

Une **division**, c'est par exemple acheter une maison et la revendre en 3 appartements séparés. Ta réponse : « il est intéressant d'avoir le choix ».
- Chaque opération porte un **mode de revente** : `global` (un seul montant, par défaut) ou `lots`.
- En mode `lots`, chaque lot a son nom, sa surface, son prix de revente FAI, ses frais de vente, son statut (À vendre / En vente / Sous compromis / Vendu) et son acheteur. La revente de l'opération est alors la **somme des lots**, calculée par la base (vue `operations_vue`).
- La table `lots_revente` existe dès la phase 1 ; l'écran de saisie des lots arrive en phase 2. La démo contient une division (IM-015, 3 lots).

### D-014 : dépenses proposées par tous, une seule validation, temps réel (validée)

- **Qui propose** : chacun, dans son périmètre. L'exécution propose sur **ses** chantiers ; le développement sur **ses** opérations (par exemple diagnostics, géomètre, frais de dossier) ; la direction partout. Une dépense est donc rattachée à un chantier **ou** à une opération.
- **Qui valide** : **une seule** personne de la direction, et seulement au-dessus de `seuil_validation_depense_ht` (1 500 € HT). Mettre ce seuil à 0 € fait passer toutes les dépenses en validation.
- **Temps réel** : une dépense proposée apparaît aussitôt chez le valideur, avec sa pastille « En attente ». La décision apparaît aussitôt chez la personne qui l'a proposée. Le tout passe par Supabase Realtime, inclus dans l'offre gratuite.
- **Données de démo** : on garde 4 utilisateurs, un par rôle. Le critère de la phase 4 devient : « Une dépense de 2 000 € HT proposée depuis un téléphone attend la validation de la direction et apparaît aussitôt sur son écran ».

## Phase 1

### D-015 : chaque écran est calculé à la demande (technique)
Toutes les pages lisent la session de la personne connectée. J'ai donc désactivé la mise en cache des pages de Next.js 16 (`cacheComponents: false`). Ainsi, aucun risque de servir à quelqu'un l'écran préparé pour un autre. L'indicateur de développement de Next est masqué, car il cachait la barre d'onglets sur téléphone.

### D-016 : les droits sont dans la base, pas seulement dans l'écran (technique)
- **Toutes** les tables ont la Row Level Security. Un visiteur non connecté n'a accès à rien.
- La **suppression** est interdite à tous : on archive (`archived_at`). Rien ne disparaît, tout reste dans le journal d'activité.
- Les montants que certains rôles ne doivent pas voir sont **masqués par la base**, via des vues (`chantiers_vue`, `lots_vue`), et non simplement cachés à l'écran.
- 19 tests automatiques se connectent avec chaque rôle et vérifient ce qu'il peut lire et écrire.

### D-017 : décisions d'achat réservées à la direction (par défaut)
Le développement fait avancer ses opérations jusqu'à « Visité ». Seule la direction peut les passer à « Offre faite », « Offre acceptée », « Compromis » ou « Acheté », et remplir le champ « Décision ». La règle est appliquée par la base : un autre rôle reçoit un refus.

### D-018 : une dépense saisie par la direction est validée d'office (par défaut)
Le valideur ne se valide pas lui-même : sa dépense passe directement à « Validée ». Un autre rôle ne peut jamais modifier les champs de validation, même en contournant l'écran.

### D-019 : ce que voit l'exécution (par défaut)
- Sur **ses** chantiers (responsable ou membre de l'équipe) : avancement, planning, tâches, problèmes et **budget de coûts** (budget, dépensé + engagé, reste).
- Jamais les **prix de vente** : ni le devis client, ni les factures, ni les encaissements, ni la rentabilité des opérations.
- Contacts : les sous-traitants, les fournisseurs et les clients de ses chantiers. Il peut créer un fournisseur, par exemple en magasin.

### D-020 : « ses opérations » pour le développement (par défaut)
Ce sont les opérations dont il est **responsable** ou qu'il a **créées**. Il voit aussi les leads de rénovation (qu'il qualifie) et, en lecture seule, l'avancement des chantiers, sans les montants.

### D-021 : capital nécessaire, pas de chiffre inventé (par défaut)
J'ai ajouté le champ « montant emprunté » sur l'opération. Le capital nécessaire est l'apport s'il est saisi, sinon le coût total moins le montant emprunté. Si aucun des deux n'est renseigné, la case reste vide au lieu d'afficher un chiffre faux.

### D-022 : retard estimé d'un chantier (par défaut)
- **Avancement prévu** : la part du temps écoulé entre le début et la fin prévue (le 1er jour compte), plafonnée entre 0 et 100 %.
- **Retard estimé** : le plus grand de ces deux nombres : les jours déjà dépassés après la fin prévue, ou le retard d'avancement converti en jours (écart entre prévu et réel × durée du chantier).
- Exemple de la démo : CH-002 est à 36 % réalisé pour 89 % prévu, soit environ 25 jours de retard estimés.

### D-023 : comparaisons de budget chantier en HT (par défaut, provisoire)
Budget, dépensé, engagé et reste sont comparés **hors taxes**. Je réexaminerai ce choix en phase 4, avec les factures et les encaissements, qui restent affichés TTC.

### D-024 : barre d'onglets du téléphone adaptée au rôle (par défaut)
Quatre onglets et le bouton « + » au centre. Les autres rubriques sont dans l'onglet « Moi ».

| Rôle | Onglets |
|---|---|
| Direction | Accueil, Chantiers, Tâches, Moi |
| Développement | Accueil, Immobilier, Rénovation, Moi |
| Exécution | Accueil, Chantiers, Tâches, Moi |
| Sous-traitant | Accueil, Mes tâches, Ma fiche, Moi |

Le bouton « + » ne propose que les actions du rôle (photo, note, problème, dépense, contact). Elles deviennent actives au fil des phases.

### D-025 : invitations par email, pas d'inscription libre (technique)
- La direction invite un membre depuis Paramètres → Équipe, en choisissant son rôle. La personne reçoit un email en français et choisit elle-même son mot de passe.
- Le rôle est stocké côté serveur, jamais modifiable par la personne elle-même.
- « Mot de passe oublié » utilise le même parcours.

### D-026 : données de démonstration, uniquement en local (technique)
`supabase/seed.sql` crée 4 comptes fictifs (un par rôle) et des données réalistes, toutes **inventées**. Ce fichier n'est chargé que sur la base locale de développement, **jamais** en production (phase 6).

### D-027 : alertes de la phase 1 calculées par l'application (technique)
Les tableaux de bord affichent déjà les premières alertes :
- marge sous le minimum ;
- chantier en retard ;
- budget dépassé ;
- problème bloquant ;
- assurance qui expire ;
- dépenses en attente.

Elles relisent les seuils de Paramètres. En phase 5, elles seront remplacées par la vue `alertes` de la base, qui sera la source unique.

### D-028 : références lisibles (technique)
Chaque fiche reçoit une référence courte, attribuée par la base dans l'ordre de création. Les compteurs sont séparés par type de fiche, et la référence ne change jamais.

| Fiche | Préfixe | Exemple |
|---|---|---|
| Opération | IM | IM-001 |
| Lead de rénovation | RV | RV-001 |
| Chantier | CH | CH-001 |
| Agence | AG | AG-001 |
| Sous-traitant | ST | ST-001 |
| Devis | DV | DV-001 |
| Facture | FA | FA-001 |

### D-029 : ce que voit le sous-traitant (par défaut)
- Uniquement les tâches qui lui sont assignées, l'adresse et l'avancement des chantiers concernés, et **sa propre fiche** : entreprise, assurance, notes de qualité.
- Aucun montant, aucun autre contact, aucune dépense, aucun compte rendu.
- Il peut changer le statut et l'avancement de ses tâches (phase 3) et ajouter des photos, mais ne modifie pas sa fiche : pour mettre à jour son assurance, il l'envoie à la direction.
