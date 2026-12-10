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

### D-017 : décisions d'achat réservées à la direction (validée le 09/12/2026)
Le développement fait avancer ses opérations jusqu'à « Visité ». Seule la direction peut les passer à « Offre faite », « Offre acceptée », « Compromis » ou « Acheté », et remplir le champ « Décision ». La règle est appliquée par la base : un autre rôle reçoit un refus.

### D-018 : une dépense saisie par la direction est validée d'office (validée le 09/12/2026)
Le valideur ne se valide pas lui-même : sa dépense passe directement à « Validée ». Un autre rôle ne peut jamais modifier les champs de validation, même en contournant l'écran.

### D-019 : ce que voit l'exécution (validée le 09/12/2026)
- Sur **ses** chantiers (responsable ou membre de l'équipe) : avancement, planning, tâches, problèmes et **budget de coûts** (budget, dépensé + engagé, reste).
- Jamais les **prix de vente** : ni le devis client, ni les factures, ni les encaissements, ni la rentabilité des opérations.
- Contacts : les sous-traitants, les fournisseurs et les clients de ses chantiers. Il peut créer un fournisseur, par exemple en magasin.

Ta remarque : quand ce n'est pas nous, ce sont des sous-traitants, et leur facture ne passe pas par ici. Idée notée pour plus tard : **lire la facture du sous-traitant** (photo ou PDF), la mémoriser et en extraire les chiffres pour suivre le coût réel du chantier.

### D-020 : le développement et les opérations (par défaut, précisée en phase 2)
- Il **voit et modifie toutes les opérations** : l'équipe est petite et chacun doit pouvoir reprendre un dossier. Les statuts d'achat restent réservés à la direction (D-017).
- « Ses opérations » (celles dont il est **responsable** ou qu'il a **créées**) ne compte que pour les **dépenses** : il ne peut proposer une dépense que sur celles-ci.
- Il voit aussi les leads de rénovation (qu'il qualifie) et, en lecture seule, l'avancement des chantiers, sans les montants.

### D-021 : capital nécessaire, pas de chiffre inventé (par défaut)
J'ai ajouté le champ « montant emprunté » sur l'opération. Le capital nécessaire est l'apport s'il est saisi, sinon le coût total moins le montant emprunté. Si aucun des deux n'est renseigné, la case reste vide au lieu d'afficher un chiffre faux.

### D-022 : retard estimé d'un chantier (validée le 09/12/2026)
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

Le bouton « + » ne propose que les actions du rôle (photo, note, problème, dépense, contact, opération). Elles deviennent actives au fil des phases : « Opération » et « Contact » fonctionnent depuis la phase 2.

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

## Phase 2

### D-030 : une opération se crée en 5 champs (par défaut)
Ville, type de bien, prix demandé, surface et source suffisent ; le nom du bien est facultatif. On arrive aussitôt sur la fiche, où la marge se calcule en direct dès que la revente est saisie. Les frais de notaire et de vente sont préremplis avec les hypothèses de Paramètres, copiées sur l'opération à sa création (D-012) : changer une hypothèse plus tard ne modifie pas les opérations existantes.

### D-031 : coût du crédit, mini-calculateur simple (par défaut)
Sur la fiche, deux façons de compter le financement :
- **saisi** : un montant ;
- **calculé** : montant emprunté × taux annuel × durée en mois ÷ 12, plus les frais de dossier, de garantie et de courtage.

C'est un calcul d'intérêts simples, comme un crédit in fine de marchand de biens. Il est volontairement prudent. Le taux par défaut (`immo_taux_credit_annuel`) est **à définir** dans Paramètres. Le même calcul existe dans la base et dans l'application, et un test vérifie qu'ils donnent le même résultat.

### D-032 : scénarios Prudent, Cible, Optimiste (par défaut)
Le bouton « Calculer les 3 scénarios » part des chiffres de l'opération (le scénario Cible) et applique les écarts de Paramètres :

| Scénario | Revente | Travaux | Durée |
|---|---|---|---|
| Prudent | −5 % | +10 % | +3 mois |
| Optimiste | +5 % | −5 % | inchangée |

Les frais liés au temps (portage, et financement saisi) suivent la durée au prorata ; le financement calculé est recalculé. Chaque scénario reste modifiable, et « Reporter sur l'opération » recopie ses chiffres sur la fiche.

### D-033 : 39 vérifications par opération (par défaut)
À la création, la base ajoute 39 points à vérifier, répartis en 7 rubriques :

| Rubrique | Points |
|---|---|
| Bien | 6 |
| Copropriété | 5 |
| Technique | 9 |
| Urbanisme | 5 |
| Finance | 5 |
| Commercial | 5 |
| Documents | 4 |

Chaque point vaut « À vérifier », « OK », « Problème » ou « Sans objet », avec une note libre. La liste type est dans la table `modele_verifications` ; son écran de modification arrivera avec les autres modèles si tu en as besoin.

### D-034 : dates clés et alertes d'échéance (par défaut)
Six dates par opération : offre, compromis, fin des conditions suspensives, acte d'achat, mise en vente et vente. Elles se remplissent toutes seules au changement de statut, si elles sont vides, et restent modifiables.

Le délai d'alerte avant une date est de 7 jours (`immo_alerte_echeance_jours`). Une échéance de prochaine action dépassée reste signalée.
- **Fiche** : badges en tête.
- **Tableau de bord du développement** : toutes les échéances.
- **Points d'attention de la direction** : seulement celles qui sont dépassées ou à 2 jours au plus, pour ne pas noyer les autres alertes.

### D-035 : lettre d'offre d'achat en PDF (par défaut ; texte à faire relire)
- **Génération** : la lettre est produite à la demande depuis la fiche, par la direction et le développement, dès que l'offre cible est saisie.
- **Destinataire** : le contact source de l'opération. Pour une agence, la lettre porte « pour transmission au vendeur ».
- **Signataire** : la personne connectée.
- **Validité** : 10 jours (`immo_offre_validite_jours`).

Le texte et l'en-tête sont dans Paramètres → Modèles. **Remplace l'en-tête « Votre société »** par vos coordonnées. Le texte par défaut est un modèle courant : fais-le relire par votre notaire ou votre avocat avant de l'envoyer.

### D-036 : kanban des opérations (technique)
- **Colonnes** : les 12 statuts. On déplace une carte à la souris, au doigt (appui long, pour garder le défilement) ou au clavier (Espace puis flèches), ou par le menu « Déplacer vers… » de la carte.
- **Abandon** : passer en « Abandonné » demande un motif.
- **Statuts réservés** : ceux de la direction sont grisés pour le développement, et la base les refuse de toute façon (D-017).
- **Filtres** : ceux de la liste (ville, type, responsable, potentiel, recherche) s'appliquent aussi au kanban.

### D-037 : export CSV lisible par Excel (technique)
- **Format** : séparateur « ; », virgule décimale, UTF-8 avec BOM (les accents restent corrects).
- **Contenu** : on exporte exactement ce que l'on voit : mêmes filtres et même tri que l'écran.
- **Sécurité** : une cellule qui commence par « = », « + », « - » ou « @ » est neutralisée, pour qu'aucune formule ne s'exécute à l'ouverture.

### D-038 : une fiche unique par contact (par défaut)
À la création, si le **téléphone** (espaces, points et +33 ignorés) ou l'**email** existe déjà, l'application propose d'ouvrir la fiche existante. On peut tout de même créer la fiche en cochant « C'est une autre personne », par exemple pour deux personnes qui partagent le standard d'une agence. La fiche réunit :
- les coordonnées et le suivi d'agence ;
- tous les échanges, avec le dossier concerné ;
- les dossiers liés : opérations apportées, lots achetés, demandes de rénovation, chantiers et fiche sous-traitant ;
- l'historique des modifications.

### D-039 : un échange avec une agence fait avancer son suivi (par défaut)
Noter un échange avec une agence :
- la passe de « À contacter » à « Contacté » ;
- met à jour « dernier contact » et « premier appel », ce que fait la base ;
- propose une prochaine relance 3 jours plus tard (`agence_relance_jours`) ;
- crée cette relance, qui apparaît le jour venu dans « Relances du jour » du développement.

### D-040 : RGPD, export et anonymisation (par défaut)
Sur la fiche d'un contact, la direction seule peut faire deux choses :
- **exporter** ses données, au format JSON : coordonnées, échanges et dossiers liés ;
- l'**anonymiser**.

L'anonymisation efface définitivement :
- nom, prénom, téléphone, email et notes ;
- le contenu des échanges ;
- son nom dans le journal d'activité.

La fiche est archivée. Les opérations et chantiers liés restent, sans données personnelles. Pour un professionnel (agence, notaire, banque, fournisseur, sous-traitant), le nom de la société est conservé. La règle est appliquée par la base : un autre rôle reçoit un refus.

### D-041 : modèles de documents et de messages (par défaut)
La direction modifie les textes dans Paramètres → Modèles : en-tête des documents, lettre d'offre et relances. Les mots entre accolades (`{prenom}`, `{prix_offre}`…) sont remplacés automatiquement. Chaque modification est tracée dans le journal.

### D-042 : saisie conservée en cas d'erreur (technique)
Quand un formulaire est refusé (doublon, champ manquant…), ce qui a été tapé reste en place pour être corrigé, au lieu d'être effacé. Un test refuse aussi tout fichier d'actions serveur qui exporterait autre chose que des fonctions : une telle erreur faisait planter les pages concernées.

## Mise en ligne de la démonstration (avancée de la phase 6)

### D-043 : une version de démonstration en ligne dès la phase 2 (validée le 09/12/2026)
Tu voulais un lien pour essayer l'application. Une partie de la phase 6 est donc avancée.
- **Hébergement** : Cloudflare Workers, offre gratuite (via OpenNext), comme prévu dans CLAUDE.md.
- **Base** : ton projet Supabase gratuit `operations-chantiers` (région Irlande).
- **Contenu** : les données fictives de démonstration et les 4 comptes de test.
- **Mot de passe** : il n'est pas `demo-2026` en ligne ; il a été donné dans la conversation et n'est écrit nulle part dans le dépôt.
- **Avant les vraies données** (phase 6) : vider cette base, créer vos vrais comptes, puis brancher un service d'envoi d'emails gratuit. Supabase gratuit refuse les modèles d'email personnalisés (invitation, mot de passe oublié) sans ce service.

Trois réglages techniques découverts en route :
- **Fichiers statiques** (JS, CSS, polices, icônes) : ils sont servis depuis Workers KV, gratuit, par `cloudflare/worker.mjs`. L'envoi des « Static Assets » de Cloudflare exige un jeton temporaire que l'environnement de travail ne peut pas transmettre. Si la mise en ligne passe un jour par GitHub Actions, on pourra revenir aux Static Assets.
- **Droits sur les tables** : les nouveaux projets Supabase n'accordent plus de droits par défaut sur les tables. La migration `20261209000012_privileges_explicites.sql` les écrit noir sur blanc, à l'identique de la base locale. La RLS reste la vraie protection.
- **Clés** : aucune clé secrète n'entre dans le paquet envoyé à Cloudflare. Le script de mise en ligne écarte `.env.local` et vérifie le paquet. La clé secrète Supabase est un « secret » Cloudflare.

Mise en ligne : `npm run deploy` (voir `scripts/deployer-cloudflare.sh`).

**Limite à surveiller.** L'offre gratuite de Cloudflare limite le temps de calcul de chaque requête. Le jour de la mise en ligne, sur 2 000 requêtes, 2 ont été refusées (une page en erreur, qui se recharge normalement). Si cela devient gênant à l'usage, l'offre Workers Paid (5 $ par mois) lève la limite. Cette décision t'appartient, car le budget prévu est de 0 €.

### D-044 : les PDF sont fabriqués dans le navigateur (technique)
Cloudflare interdit à `@react-pdf/renderer` de charger son moteur de mise en page côté serveur. De plus, l'offre gratuite limite le temps de calcul de chaque page. Le partage des rôles est donc :
- **le serveur** vérifie les droits et renvoie les **données** du document ;
- **le navigateur** (téléphone ou ordinateur) met en page le PDF et le télécharge.

Le moteur PDF n'est chargé qu'au premier clic. Ce sera la règle pour les devis et le dossier bancaire.

### D-045 : une validation, un enregistrement (technique)
Dans Paramètres → Règles, valider avec Entrée enregistrait parfois deux fois : le champ se verrouillait, perdait le focus, et la perte de focus relançait l'enregistrement. C'est corrigé, et un test le vérifie.

## Phase 3

### D-046 : chantier créé à l'achat, budget en HT (par défaut)
Quand une opération passe à « Acheté », la base crée son chantier `CH-xxx` :
- nom, adresse et ville de l'opération ;
- les **lots types** (Paramètres → Lots types) ;
- un **budget** égal aux travaux de l'opération.

Les travaux d'une opération sont saisis TTC (D-011), alors que le budget d'un chantier est comparé à des dépenses HT. Le budget est donc converti en HT avec `tva_taux` : 150 000 € TTC donnent 125 000 € HT.

Un seul chantier par opération : repasser à « Acheté » n'en crée pas un second. Dans les données de démo, IM-010 (déjà achetée) a reçu son chantier CH-004 de la même façon.

### D-047 : planning en jours ouvrés, décalage vers l'avant seulement (par défaut)
- **Jours ouvrés** : du lundi au vendredi. Les jours fériés ne sont pas encore retirés ; on pourra les ajouter dans Paramètres si besoin.
- **Déplacer une tâche** : elle garde sa durée en jours ouvrés.
- **Tâches qui en dépendent** : elles commencent au plus tôt le jour ouvré suivant la fin de la tâche précédente. Elles sont poussées si besoin, mais **jamais ramenées en arrière** : un retard rattrapé ne bouleverse pas le planning tout seul.
- **Enregistrement** : tout le décalage est enregistré d'un coup, ou pas du tout.
- **Qui modifie** : la direction seule, sur ordinateur (souris, ou flèches du clavier). Sur téléphone, le planning est en lecture.

### D-048 : photos privées, compressées dans le téléphone, jamais perdues (technique)
- **Gestes** : « + » puis « Photo » ouvre l'appareil photo, sur le chantier choisi. L'application retient le dernier chantier choisi, et la fiche d'un chantier le choisit d'office. Le bouton géant de l'exécution fait la même chose en un geste.
- **Compression** : elle se fait dans le téléphone, avant l'envoi, en 1 600 px plus une miniature de 400 px. Cela économise le forfait mobile et le stockage gratuit (1 Go).
- **Hors ligne** : la photo est gardée dans le téléphone (IndexedDB). Elle part toute seule au retour du réseau, sans doublon possible.
- **Stockage privé** : un fichier n'est lisible que si l'on a le droit de voir la photo correspondante. Le rangement par chantier est verrouillé en base. Une photo envoyée n'est ni modifiée ni supprimée ; une annotation est un nouveau fichier, et l'originale reste.
- **Étiquettes** : Avant, Pendant ou Après, la pièce et la légende se renseignent ensuite, si on le souhaite. Ce n'est jamais un passage obligé.
- **Sous-traitant** : il rattache ses photos à l'une de ses tâches.
- **Géolocalisation** : elle n'est pas demandée, pour éviter une autorisation de plus à chaque photo.

### D-049 : règle d'acompte et chantiers simultanés (par défaut)
- **`acompte_min`** : il ne s'applique qu'aux chantiers avec un devis client (`devis_ht`). Les chantiers d'opérations internes n'ont pas d'acompte. L'encaissé (TTC) est ramené en HT avec le rapport HT/TTC de sa facture, puis comparé au devis HT. Le calcul reste ainsi juste à 10 % comme à 20 % de TVA.
- **Démarrage forcé** : sous le seuil, le passage à « En cours » est refusé par la base. La direction peut **forcer** le démarrage, et c'est noté sur le chantier.
- **`chantiers_simultanes_max`** : c'est un avertissement, pas un blocage. Il s'affiche sur la liste des chantiers et se confirme au démarrage. Les données de démo ont 3 chantiers en cours pour un maximum de 2 : l'avertissement est donc visible.

### D-050 : ce que le terrain peut modifier (technique)
- **Exécution et sous-traitants** : ils changent le statut et l'avancement d'une tâche, et cochent sa checklist. Le contenu de la checklist, les dates et l'affectation restent à la direction. La base le garantit.
- **Problèmes et notes du journal** : l'exécution les crée sur ses chantiers.
- **Paramètres et budget** : l'exécution n'y a pas accès.


### D-051 : photos depuis la photothèque, photos d'annonce des opérations (par défaut)
- **Photothèque** : à côté de « Photo » (appareil photo), « Photothèque » ouvre l'app Photos de l'iPhone. On peut y choisir plusieurs photos d'un coup. Elle est proposée dans le « + », sous le bouton géant de l'exécution et dans la galerie d'un chantier. Les photos suivent le même chemin : compression dans le téléphone, file d'attente hors ligne, un seul message « N photos envoyées ».
- **Date des photos** : une photo choisie dans la photothèque garde sa date de prise de vue (lue dans le fichier, heure de Paris si le téléphone ne précise pas le fuseau). Sans date lisible, c'est l'heure de l'envoi. Le mur « Dernières photos » de la direction est trié par date d'envoi, pour qu'une vieille photo ajoutée aujourd'hui y apparaisse.
- **Photos d'une opération** : la direction et le développement ajoutent les photos de l'annonce ou de la visite. Elles s'affichent en bandeau en haut de la fiche, sans clic. Sur ordinateur, on peut aussi les glisser-déposer. Elles sont rangées dans un dossier propre à l'opération (verrou en base), et l'exécution et les sous-traitants ne les voient pas.
- **Couverture** : une photo par opération sert de vignette dans le tableau, la liste du téléphone et le kanban. C'est celle marquée « couverture », sinon la plus ancienne. N'importe qui de l'équipe immobilier peut changer la couverture ou retirer une photo ; une photo retirée est archivée, pas effacée.
- **Pas de récupération automatique depuis les sites d'annonces** : les conditions d'utilisation des portails l'interdisent en général, et les photos y sont protégées. On enregistre les photos dans l'app Photos (appui long, « Enregistrer ») ou on fait une capture d'écran, puis on les ajoute depuis la photothèque.


### D-052 : rénovation, du lead au chantier (par défaut)
- **Kanban des 9 étapes** : c'est l'affichage par défaut de « Rénovation » (le tableau reste à un clic). On déplace un lead en le glissant (appui long sur téléphone) ou par son menu. « Perdu » demande toujours un motif. En-tête : la marge pondérée des leads ouverts (marge × probabilité).
- **Budget estimé en fourchette** : minimum et maximum, l'un ou l'autre facultatif.
- **Compte à rebours de 72 h** : il part de la fin de la visite (« Visite faite ») et s'affiche tant que le lead est en « Visite faite » ou « Devis en cours ». Le délai vient du paramètre `reno_delai_devis_h`. Orange sous 24 h, rouge une fois dépassé.
- **Chiffres d'un lead** : tant qu'il n'a pas de devis détaillé, on lit l'estimation saisie à la main (matériaux, main-d'œuvre, sous-traitance, autres, prix envisagé). Dès que son devis courant a des lignes, ce sont les chiffres du devis qui comptent.
- **Le lead suit le devis tout seul** : premier devis créé → « Devis en cours » ; devis envoyé → « Devis envoyé » ; devis accepté → « Signé ». Un lead plus avancé n'est jamais ramené en arrière.
- **Lead signé → chantier** : le chantier se crée en base avec le budget (= coût interne du devis accepté), le montant HT et un lot par lot du devis. Sans devis, ce sont les lots types et l'estimation du lead.

### D-053 : visite technique (par défaut)
- **Une rubrique par écran**, avec une barre d'avancement cliquable. Chaque point a un constat, un niveau de risque (aucun, faible, moyen, élevé), une action à prévoir et des photos (appareil photo ou photothèque).
- **Enregistrement automatique** en quittant un champ, sans bouton « Enregistrer ».
- **Dictée** : le bouton « Dicter » utilise la dictée du navigateur quand il en a une (Chrome, Safari récent) ; sinon, le micro du clavier de l'iPhone fait la même chose dans le champ.
- **Conclusion** : un choix parmi « Devis », « Étude complémentaire », « Refus », plus une synthèse écrite. L'écran de conclusion rappelle les points à risque et les actions à chiffrer. Conclure fait passer le lead en « Visite faite ».
- **Les 23 points** viennent d'un modèle en base (table `modele_visite`), modifiable sans toucher au code.

### D-054 : devis et avenants (par défaut)
- **Qui** : la direction et le développement préparent, envoient et marquent un devis accepté ou refusé. Les avenants se créent depuis l'onglet « Finances » du chantier, par la direction.
- **Après l'envoi, un devis ne se modifie plus** (verrou en base) : on crée une nouvelle version, qui reçoit sa propre référence (DV-…) et reprend toutes les lignes. Accepter une version refuse les autres versions ouvertes du même lead.
- **Alerte de marge** : sous `reno_marge_min`, le total s'affiche en rouge et l'envoi demande une confirmation (« Envoyer quand même »). Ce n'est pas un blocage.
- **Prix par la marge** : on indique une marge visée, et chaque prix de vente se calcule à partir du coût de sa ligne. Les lignes sans coût gardent leur prix et sont signalées (« marge surestimée »).
- **PDF** : à l'en-tête du modèle « En-tête des documents » et avec les mentions du modèle « Mentions des devis » (Paramètres → Modèles). Le coût interne n'y apparaît jamais. Le PDF est fabriqué dans le navigateur, comme la lettre d'offre (D-044).
- **Avenant accepté** : son coût s'ajoute au budget du chantier et son montant HT au devis du chantier.
- **Bibliothèque de prix** : dans Paramètres → Prix. On y voit, pour chaque coût, le prix qui donne la marge minimale.
- **Les relances de devis** (J+1, J+4, J+10) arrivent en phase 5.

### D-055 : dépenses, factures, encaissements (par défaut)
- **Dépense** : saisie en TTC (le ticket) ou en HT, avec la TVA ; la photo du ticket est facultative et devient le justificatif. Au-dessus de `seuil_validation_depense_ht`, elle attend la validation de la direction, qui la voit arriver en direct et décide en un geste (motif facultatif en cas de refus). Celui qui l'a proposée est prévenu en direct.
- **Factures** : acompte, situation ou solde, émises par la direction. L'acompte se pré-remplit avec le pourcentage du devis accepté. Le statut (émise, partiellement payée, payée) se tient tout seul d'après les encaissements, qui ne peuvent pas dépasser le montant de la facture. « En retard » s'affiche après l'échéance.
- **Onglet « Finances » du chantier** : dépenses pour la direction et l'exécution ; devis, avenants, factures et encaissements pour la direction seulement.
- **Les tickets ne vont pas dans la galerie photos** du chantier.

### D-056 : réserves pointées sur un plan (par défaut)
- **Un plan par chantier** (le dernier ajouté fait foi), envoyé comme une photo depuis l'onglet « Problèmes » (photo d'un plan papier ou capture d'un PDF).
- **Repère facultatif** : en signalant un problème, on touche le plan à l'endroit voulu. Les repères sont numérotés sur le plan et dans la liste ; vert une fois résolus, rouge pour les problèmes graves.


### D-057 : la vue `alertes`, source unique (technique et par défaut)
- **Une seule source** : la vue SQL `alertes` remplace le calcul fait par l'application depuis la phase 1 (D-027). Les tableaux de bord, la cloche, la page « Alertes » et, plus tard, le serveur MCP lisent tous la même vue.
- **Chacun voit les alertes de ce qu'il a le droit de voir** (la vue applique la RLS de chaque table) : l'exécution ne voit que ses chantiers, le développement ne voit pas les alertes système, les sous-traitants n'ont pas d'alerte.
- **Chaque règle de la section 5 déclenche une alerte** (critère de la phase, vérifié règle par règle par les tests) :
  - marge, bénéfice, durée et apport d'une opération : comparés aux minimums et maximums ;
  - **frais de notaire et frais de vente** (hypothèses de 3 %) : alerte si l'opération retient **moins** que l'hypothèse (coût sous-estimé) ;
  - **taux de crédit** : alerte si une opération financée calcule ses frais avec un taux **inférieur** au taux de référence ;
  - **TVA** : alerte sur un devis à taux réduit (10 %, 5,5 %) : l'attestation du client est à obtenir ;
  - marge d'un devis (brouillon ou envoyé), devis attendu après la visite au-delà de 72 h ;
  - chantiers en cours au-delà du maximum : pour l'entreprise et **pour chaque personne** (charge) ;
  - acompte : chantier à préparer ou planifié dont l'acompte encaissé est sous le minimum (l'alerte disparaît si la direction force le démarrage) ;
  - dépenses en attente de validation, assurances décennales à renouveler ou expirées ;
  - **une règle sans valeur** (« à définir ») est elle-même signalée à la direction : elle ne peut pas être vérifiée.
- **S'y ajoutent** : dates clés des opérations, offre sans réponse au-delà de sa validité, retard et budget des chantiers, problèmes bloquants, tâches bloquées, relances en retard, factures impayées après l'échéance, prochaine action d'un lead dépassée, stockage presque plein (quota réglable, 1 Go par défaut).
- **Gravité** : « urgente » (perte d'argent ou blocage) ou « à surveiller ». Le tableau de bord de la direction montre les urgentes ; la page « Alertes » montre tout, par rubrique.

### D-058 : la cloche (par défaut)
- **Une notification = une alerte pas encore vue.** Ouvrir la cloche marque les alertes affichées comme vues ; une alerte qui disparaît puis revient (règle de nouveau franchie) ne resonne pas.
- **En direct** : la cloche se met à jour dès qu'une dépense, un problème, une tâche ou une relance change, et toutes les 5 minutes pour les échéances qui arrivent avec le temps. Les notifications « push » du téléphone viendront plus tard (CLAUDE.md §6.7).

### D-059 : relances automatiques (par défaut)
- **Devis** : à l'envoi, trois relances J+1, J+4 et J+10 (jours réglables dans Paramètres), avec le message du modèle déjà rempli (prénom du client, référence, adresse). Elles s'annulent toutes seules quand le devis est accepté, refusé ou archivé.
- **Agence** : après chaque échange enregistré avec une agence, une relance à J+3 (`agence_relance_jours`) ; l'éventuelle relance précédente est annulée.
- **Traitement** : « Fait », « Copier le message », « WhatsApp » (message prêt à envoyer), « Appeler », « Reporter de 2 jours », « Annuler ». Une relance non faite à sa date devient une alerte.

### D-060 : compte rendu du soir (par défaut)
- **Chaque soir à 18 h (heure de Paris, été comme hiver)**, un brouillon est préparé pour chaque personne active (direction, développement, exécution), prérempli avec l'activité du jour enregistrée dans l'application : appels et échanges, contacts utiles (échange avec un résultat noté), biens reçus (opérations créées), analyses (opérations passées « Analysé »), visites, devis envoyés, relances faites, signatures (devis acceptés, compromis).
- **On corrige et on complète** (un appel passé hors application, par exemple), puis on envoie. Avant 18 h, le formulaire est déjà prérempli à la demande. La direction voit les comptes rendus de toute l'équipe.

### D-061 : objectifs face au réalisé (par défaut)
- **Fixés par la direction**, pour une personne ou toute l'équipe, sur une période libre (le mois par défaut).
- **Réalisé calculé, jamais saisi** : pour les compteurs du compte rendu, le plus grand entre l'activité enregistrée dans l'application et le total déclaré dans les comptes rendus ; pour les opérations achetées (date d'acte) et le chiffre d'affaires (devis acceptés HT), uniquement les données.
- **Rythme** : la barre devient orange quand le réalisé a plus de 10 points de retard sur la part de la période déjà écoulée.

### D-062 : rapport hebdomadaire de chantier (par défaut)
- **Deux clics** : « Rapport de la semaine » sur la fiche du chantier, le PDF se télécharge (fabriqué dans le navigateur, D-044).
- **Contenu** : les 7 derniers jours — avancement (global et par lot), tâches terminées, en cours et de la semaine suivante, problèmes ouverts et résolus, notes du journal, budget travaux (budget, dépensé, engagé, reste) et jusqu'à 12 photos de la semaine.
- **Jamais de prix de vente ni de marge** ; le budget n'apparaît que pour la direction et l'exécution.

### D-063 : reporté en phase 6 (fait, voir D-067)
- **Carte des opérations et chantiers** : les coordonnées sont déjà enregistrées ; la carte arrivera avec la phase 6, sans service payant.

## Phase 6

### D-064 : serveur MCP connecté avec un compte de l'application (par défaut)
- **Pourquoi pas une « clé en lecture seule »** : Supabase n'a pas de clé en lecture seule ; la seule clé qui passe outre les droits est la clé secrète, qui voit et modifie tout. Le serveur se connecte donc avec **un compte de l'application** (adresse + mot de passe dans la configuration de Claude) et la clé publique : il voit exactement ce que ce compte voit, droits appliqués par la base (RLS). Il refuse de démarrer avec une clé secrète.
- **Lecture seule par défaut** : `ajouter_note` et `creer_tache` n'existent que si `MCP_ECRITURE=oui`, et restent soumises aux droits du compte.
- **Résumé de la semaine** : calculé en base (`resume_activite`), la direction voit toute l'équipe, les autres seulement leur propre activité.

### D-065 : exports et sauvegarde (par défaut)
- **CSV** (séparateur « ; », encodage lisible par Excel) pour chantiers, leads, contacts, dépenses, factures et opérations, chacun réservé aux rôles qui voient ces données.
- **Sauvegarde complète en JSON** (toutes les tables, journal compris) réservée à la direction, dans Paramètres → Données. Les photos et documents restent dans le stockage Supabase.

### D-066 : base toujours éveillée (par défaut)
- Une tâche GitHub Actions appelle chaque matin `/api/sante`, qui fait une vraie requête en base sans renvoyer de donnée. Adresse réglable par la variable GitHub `ADRESSE_APPLICATION`.

### D-067 : carte (par défaut)
- **Leaflet + fonds OpenStreetMap** (gratuit, avec attribution), sur le tableau de bord de la direction : opérations et chantiers en pastilles colorées par statut, avec lien vers la fiche.

### D-068 : liens des emails par défaut (correctif)
- **Constat** : le projet Supabase gratuit n'autorise pas à modifier les emails (il faudrait un service d'envoi d'emails à soi). Les liens d'invitation passent alors la session après le « # » de l'adresse, que le serveur ne voit pas : sur un téléphone déjà connecté avec un autre compte, la page « Choisissez votre mot de passe » affichait l'ancien compte.
- **Correctif** : la page installe elle-même la session du lien, en remplaçant celle déjà ouverte, puis se recharge ; un lien « mot de passe oublié » (`?code=`) est vérifié côté serveur ; un lien expiré renvoie vers la connexion avec un message. Les modèles français de `supabase/templates/` restent utilisés en local et le seront en ligne si un service d'envoi d'emails est branché.

## Phase 7

### D-069 : une seule validation des dépenses (validée le 10/12/2026)
- Les sites de l'associé prévoient une double validation (finance et opérationnel) au-dessus de 1 500 € HT. On garde **une seule** validation (D-014). La personne qui valide sera désignée dans le questionnaire de démarrage (D-075).

### D-070 : les sociétés du groupe (validée le 10/12/2026)
- AM INVEST, Cargnoni Immobilier, la société de rénovation et le Club des marchands de biens. Chaque opération, chantier, dépense, facture et financement appartient à l'une d'elles ; les comptes ne se compensent jamais entre sociétés.

### D-071 : zone d'activité non bloquante (par défaut)
- La question de la zone n'est pas prioritaire. La liste des villes reste une aide à la saisie, et n'importe quelle ville (Valbonne, Nice…) peut être ajoutée à la volée.

### D-072 : simplifier et ajouter en même temps (validée en principe le 10/12/2026)
- On simplifie l'application **et** on ajoute les sections des deux sites de l'associé (groupe, argent, partenaires, décisions, équipe, modèles, SPV, Club), en visant une interface agréable et intuitive. Le plan détaillé est dans `docs/phase7.md`.

### D-073 : 6 étapes pour les opérations (par défaut, à confirmer dans le questionnaire)
- Opportunité → Analyse → Financement → Travaux → Commercialisation → Clôturée, plus « Abandonnée ». Les 12 statuts actuels deviennent des jalons à cocher. La correspondance est donnée dans `docs/phase7.md`. Le chantier interne est créé quand le jalon « Acte signé » est coché.

### D-074 : les vraies données restent hors du dépôt (par défaut)
- Les montants, les noms et les coordonnées réels sont saisis directement dans l'application en ligne, jamais dans le code ni dans `supabase/seed.sql`, qui garde des données inventées.

### D-075 : questionnaire de démarrage (par défaut)
- Un document à remplir à plusieurs rassemble les sociétés, les personnes et leurs droits, les opérations, les chantiers, la trésorerie, les financements, les partenaires, les décisions, le Club et les SPV, les règles et les mentions légales. Les valeurs connues sont pré-remplies depuis les sites de l'associé. Lien : https://claude.ai/artifact/X7tNXna79Lp9xryq6qk4nr

### D-076 : la trésorerie par société, sans compensation (par défaut)
- Chaque société a ses comptes, ses soldes datés et sa courbe sur 30 jours (`tresorerie_horizon_jours`). On n'additionne jamais les sociétés entre elles : un excédent chez l'une ne couvre pas un découvert chez l'autre. Un solde plus vieux que `tresorerie_actualiser_jours` (7) affiche « À actualiser » ; un point bas sous `tresorerie_seuil_bas` (10 000 €) est signalé. Réservé à la direction.

### D-077 : le registre des financements (par défaut)
- Apports, comptes courants d'associés, prêts bancaires, prêts d'investisseurs et crédits vendeur, avec taux, dates, ordre de remboursement et statut (À vérifier / Connu / Signé). Intérêts simples au prorata des jours. Le développement voit et prépare les financements de ses opérations ; la trésorerie reste à la direction.

### D-078 : prévu, réel et écart ; résultat figé à la vente (par défaut)
- La fiche d'une opération compare le prévu (calculateur) et le réel (achat, notaire, travaux du chantier, frais, intérêts, revente). Ce qui ne se calcule pas se saisit. Au passage en « Vendu », le bénéfice et la marge réels sont figés avec la date.

### D-079 : mouvements prévus automatiques (par défaut)
- La courbe de trésorerie reprend toute seule les factures à encaisser, les dépenses engagées, les versements et remboursements de financements, les actes d'achat et les ventes datées ; on ajoute à la main le reste (salaires, impôts, loyers…).

### D-080 : les investisseurs dans le carnet (par défaut)
- « Investisseur » devient un type de contact. Dans Partenaires, l'onglet « Investisseurs » suit chaque engagement en trois niveaux : Intention → Accord verbal → Contrat signé, avec le total signé face au total évoqué et la prochaine étape. Direction et développement y ont accès.

### D-081 : un contrat signé devient un financement (par défaut)
- Quand un engagement visant une opération passe en « Contrat signé », un financement « Prêt investisseur », statut « Signé », est ajouté à la fiche de l'opération (une seule fois). Un engagement qui vise seulement une société reste dans le suivi des investisseurs.

### D-082 : conformité des sous-traitants (par défaut)
- Quatre documents par sous-traitant : Kbis (valable 3 mois), RC Pro, décennale et attestation URSSAF (6 mois), chacun avec sa date de fin. Vert : valable ; orange : expire dans `assurance_alerte_jours` (30) ; rouge : expiré ou manquant. Chaque document qui expire crée une alerte, sauf pour les sous-traitants « À éviter ». Seule la direction modifie les dates.

### D-083 : registre des décisions (par défaut)
- Chaque décision a une référence `DC-xxx`, la question, le contexte, qui tranche, l'échéance, l'impact (Faible / Moyen / Fort), la société, et l'opération ou le chantier concerné. Statut : Ouverte → Décidée (avec ce qui a été décidé et la date) ou Abandonnée ; une décision tranchée peut être rouverte. Direction et développement y ont accès.

### D-084 : « Ma semaine » (par défaut)
- En haut du tableau de bord : les 3 priorités de la semaine (fixées et cochées par la direction, lues par le développement), les décisions à prendre et l'agenda des 7 jours. L'agenda reprend tout seul les visites, relances, fins de tâches, échéances et actes des opérations, décisions, rendez-vous d'investisseurs, échéances de factures et fins de chantier ; chacun n'y voit que son périmètre. La direction voit aussi la revue de la semaine (7 points par défaut, « 4 sur 7 ») et les chiffres de chaque société avec sa trésorerie.

### D-085 : qui fait quoi (par défaut)
- Une matrice activités × personnes : R réalise, A arbitre, C consulté. Toute l'équipe la lit, la direction la modifie et ajoute des activités. 9 activités proposées au départ.

### D-086 : charge de travail (par défaut)
- Pour chaque personne : tâches de chantier, opérations et clients suivis, relances à faire, décisions à trancher, et ce qui est en retard. « Chargée » à partir de `charge_seuil_dossiers` (15) dossiers ou de 3 retards ; « Normale » à partir du tiers de ce seuil.

### D-087 : créer une opération à partir d'un modèle (par défaut)
- « Nouvelle opération » propose trois modèles : Achat-rénovation-revente (comme avant), SPV investisseurs et Accompagnement Club. Le modèle ajoute l'onglet qui lui est propre (« Investisseurs » ou « Accompagnement ») et une pastille « SPV » ou « Club » sur les cartes. Un accompagnement Club se range par défaut dans la société du Club.

### D-088 : partage des gains d'un SPV (par défaut, à confirmer avec le comptable)
- Cascade à la revente : chacun récupère son apport ; puis le rendement prioritaire (`spv_rendement_prioritaire_pct`, 8 %/an par défaut) est servi au prorata de la durée de chaque apport (du versement à la vente, sinon la durée prévue), au prorata si le bénéfice ne suffit pas ; puis le surplus est partagé : `spv_part_surplus_investisseurs_pct` (50 % par défaut) aux apporteurs au prorata du capital, le reste à l'opérateur. Une perte est supportée au prorata du capital. L'apport de l'opérateur compte comme celui d'un investisseur. Les deux taux se règlent opération par opération.
- Le calcul se fait sur le bénéfice prévu de la fiche, puis sur le bénéfice réel figé à la vente (D-078). Un compte rendu PDF aux investisseurs est téléchargeable depuis l'onglet.

### D-089 : accompagnement Club (par défaut)
- La fiche indique le membre accompagné et la formule : honoraires fixes, pourcentage de la marge (jamais négatif) ou participation au capital (qui supporte aussi les pertes). Sept étapes types avec ce qui est remis à chacune : projet et budget, recherche, analyse et offre, financement, compromis et acte, travaux, revente ou location.

### D-090 : la société suit le dossier, même invisible pour la personne qui écrit
- Le remplissage automatique de la société (financements, mouvements, engagements, décisions) lit la société de l'opération ou du chantier avec les droits du système : le développement, qui ne voit pas tous les chantiers, obtient quand même la bonne société.

### D-091 : provision pour imprévus (par défaut 5 %)
- Paramètre `provision_imprevus_pct` (Chantiers). Dans un devis, elle s'ajoute au coût interne pour calculer le **prix conseillé** et la « marge après imprévus ». Sur un chantier, elle est réservée sur le budget : « Reste au budget » affiche aussi le reste une fois les imprévus mis de côté.
- La marge enregistrée du devis, l'alerte sous `reno_marge_min` et la confirmation à l'envoi restent calculées sur la marge brute (sans imprévus), comme avant : les tableaux de bord ne changent pas.

### D-092 : prix conseillé dans l'éditeur de devis
- Prix conseillé = (coût interne + imprévus) / (1 − `reno_marge_min`). L'écart avec le total HT est affiché. « Appliquer le prix conseillé » multiplie tous les prix unitaires par le même coefficient (les écarts entre lignes sont gardés) ; sans prix de départ, chaque ligne prend le prix de la marge visée sur son coût, imprévus compris.

### D-093 : échéancier de facturation type
- Quatre tranches par défaut, réglables dans Paramètres (total de 100 %) : acompte à la signature 30 %, démarrage 20 %, avancement à mi-chantier 30 %, réception 20 % (solde). Sur un chantier sans facture et avec un devis HT, « Préparer l'échéancier » crée les factures en **brouillon**, datées selon les dates du chantier (jamais dans le passé), à la TVA du devis accepté. La dernière tranche prend le reste au centime près.
- Un brouillon ne compte pas dans le facturé. « Émettre » le passe en « Émise » à la date du jour, payable à réception.

### D-094 : agenda à la semaine et au mois
- Page « Agenda » (Ma semaine) pour la direction, le développement et l'exécution : semaine du lundi au dimanche ou mois en semaines complètes. Elle reprend tout ce qui est daté (visites, relances, tâches, échéances, actes, ventes, décisions, investisseurs, factures, fins de chantier) et les **rendez-vous à heure fixe** (réunion, rendez-vous, visite, appel), qui passent en tête de chaque jour.
- L'exécution voit les rendez-vous où elle est invitée ou qu'elle a créés ; la direction et le développement voient tous les rendez-vous.

### D-095 : tableau de bord de la direction, une carte par société
- Les 8 chiffres clés mélangés sont remplacés par une carte par société : son solde en banque, la courbe de sa trésorerie prévue (horizon `tresorerie_horizon_jours`) avec le point bas, puis les chiffres de son activité. Marchand de biens : opérations actives, marge potentielle, capital engagé (et chantiers en cours s'il y en a). Rénovation : devis en attente, marge pondérée, chantiers en cours, reste à encaisser. Club : membres accompagnés, rémunération prévue, marge des projets.
- Rien n'est additionné d'une société à l'autre. Les leads de rénovation, sans société, vont à la société de rénovation. Avec une société choisie en haut de l'écran, seule sa carte s'affiche.

### D-096 : chaque société dans son périmètre, le chantier comme seul pont
- Avec une société choisie en haut de l'écran, chaque page ne montre que son périmètre : ses opérations ; les chantiers qu'elle réalise **et** celui qui sert l'une de ses opérations (c'est leur lien, dans les deux sens) ; les clients, devis, factures et sous-traitants pour la rénovation seulement ; les agences pour les marchands de biens seulement. Le Club ne voit que ses accompagnements, et le chantier des travaux d'un membre quand il existe. Vaut pour les alertes, relances, tâches, l'agenda, le fil d'activité, les photos du tableau de bord et la page Rénovation (message « Rien pour… » ailleurs).
- L'argent reste à la société qui le dépense ou le facture : sur la page Argent et dans « Dépenses à valider », un chantier ne compte que pour la société qui le réalise, même s'il sert l'opération d'une autre.
- Le carnet de contacts, les sous-traitants, l'équipe, les objectifs, les comptes rendus et la cloche restent communs au groupe. Sans société choisie, tout s'affiche, avec la pastille de la société sur chaque alerte.
- La fiche chantier indique « Réalisé par » (société) et « Pour IM-xxx » (opération et sa société, vers l'onglet Accompagnement pour le Club) ; l'onglet Chantier d'une opération et l'étape « Travaux » du Club renvoient au chantier.
