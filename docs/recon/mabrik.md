# Recon : MaBrik Immo (web)

- **Périmètre étudié** : la gestion d'une opération de marchand de biens, de l'étude à la revente, ainsi que le pilotage global de l'activité.
- **Pour qui** : notre plateforme interne « Opérations & Chantiers » (volet Immobilier).
- **Date** : 09/12/2026
- **Méthode** : sources publiques uniquement, selon la méthode `replica-recon`. Aucun compte n'a été utilisé et aucun code n'a été lu : seuls les parcours et l'ergonomie ont été étudiés.
- **Fiabilité** : chaque information est marquée *observé* (lu sur une page de l'éditeur) ou *déduit* (notre interprétation). Les nombres de clics sont des **estimations**. Pour les mesurer, il faudrait une session dans l'essai gratuit (voir la fin du document).

## Sources

| # | Source | URL | Ce qu'on en tire |
|---|---|---|---|
| 1 | Page Fonctionnalités | https://mabrik.immo/fonctionnalites/ | Carte complète des modules (Étudier / Piloter / Gérer / Communiquer) |
| 2 | Simulateur de rentabilité | https://mabrik.immo/fonctionnalites/simulateur-de-rentabilite/ | Entrées du calcul, financement au réel, TVA, pondération des lots |
| 3 | Dossier de financement | https://mabrik.immo/dossier-bancaire-marchand-de-biens/ | Plan en 4 parties du dossier bancaire |
| 4 | Tarifs | https://mabrik.immo/tarifs/ | Offre unique, options, utilisateurs supplémentaires |
| 5 | Planning, synthèse, stocks, trésorerie, carte, alertes, offre d'achat, envoi de documents, estimation | https://mabrik.immo/planning-des-operations/ (et pages voisines) | Détail de chaque module |
| 6 | Tutoriels vidéo (91 fiches, dont 30 lues) | https://mabrik.immo/tutoriels-video/ | Vrais écrans et vraie navigation : étapes, verrouillage, filtres, statuts |
| 7 | Fiche Appvizer | https://www.appvizer.fr/construction/biens-immobiliers/mabrik-immo | Note de 4,8/5 sur 35 avis, données DVF, cadastre et INSEE |
| 8 | Recherche d'avis négatifs | Trustpilot (bloque les robots, non contourné), logiciels.pro, La Fabrique du Net | Aucun avis négatif détaillé public trouvé |

## Boucle principale (ce pour quoi on paie)

> **Simuler la marge d'une opération en 5 minutes**, puis piloter la même opération jusqu'à la revente sans ressaisie (budget prévu face au réel, documents, financement, commercialisation).

## Navigation (*observé*, tutoriel « Présentation générale »)

- Une **barre latérale à gauche** regroupe Contacts, Planning, Opérations, Finances, Emails, etc.
- Le **tableau de bord d'accueil** contient : les boutons « Créer une opération » et « Créer un avis de valeur », une vue des opérations (à l'étude, en cours, terminées), les finances en temps réel, les stocks (à vendre, à louer, vendu), les projets en cours et les actualités de la plateforme.
- L'application tourne **100 % dans le navigateur** (app.mabrik.immo). Aucune application mobile n'est mentionnée.

## Inventaire des écrans

| ID | Écran | Accès | Rôle | Composants clés | États vus |
|---|---|---|---|---|---|
| S01 | Tableau de bord d'accueil | Connexion | Vue d'ensemble et création rapide | Cartes chiffrées (« CA prévisionnel 1,25 M€ +12 % », « Projets en cours 12 »), listes, actualités | rempli |
| S02 | Liste des opérations | Menu > Opérations | Portefeuille | Filtres (statut, type de bien, type de projet, avancement…), export PDF d'une fiche récapitulative | rempli, filtré |
| S03 | Fiche opération : **étapes** | S02 > une opération | Cœur du produit | Étapes en onglets **verrouillées tant que l'étape précédente est incomplète** : Simulation → Estimation → Notaire (achat) → Financement → Offre → Urbanisme → Travaux / suivi de chantier → Commercialisation → Notaire (vente) | verrouillé, débloqué |
| S04 | Simulation (dans S03) | Étape 1, obligatoire | Calcul de la marge | Acquisition, Dépenses (modèles), Financement, Revente, Scénarios, pondération entre lots | — |
| S05 | Tableau de bord de l'opération | S03 | Synthèse d'une opération | Statut, lots, prix d'achat, **avancement par phase** (Étude 100 %, Travaux 60 %, Commercialisation 30 %, Signature 0 %) | — |
| S06 | Bilan réel | S03 | Prévu face au réel | Écarts sur coûts, travaux, chiffre d'affaires, marge et frais financiers | — |
| S07 | Dépenses | S03 | Suivi du budget | Dépenses réelles rapprochées du budget, TVA, codes comptables | — |
| S08 | Documents (et bibliothèque globale) | S03 ou menu | Classement des fichiers | Filtre par opération, couleurs de dossiers, envoi par email depuis l'outil | — |
| S09 | Offre d'achat | S03 > Offre | Générer la lettre d'offre | Indemnité, durée de validité, conditions suspensives, modèles réutilisables, aperçu, téléchargement | — |
| S10 | Dossier de financement | S03 | PDF pour la banque | Composition par blocs, page de garde (couleur modifiable), PDF automatique, envoi direct à des plateformes de financement | — |
| S11 | Lots / stocks | Menu > Stocks | Suivi commercial | Statuts : disponible, réservé, sous offre, sous compromis, vendu, à louer ; durée de détention ; marge prévue | — |
| S12 | Visites (commerciales) | S03 > Commercialisation | Présenter un bien à un acquéreur | Jusqu'à 20 photos et une vidéo de 100 Mo | — |
| S13 | Planning global (macro) | Menu > Planning | Toutes les échéances | Vues mois et semaine, vue annuelle par opération, couleurs par phase (Acquisition, Urbanisme, Travaux, Commercialisation) ; les dates réelles remplacent les dates prévues | — |
| S14 | Carte des opérations | Menu | Vue géographique | Pastilles colorées : À l'étude, En cours, Terminée, Abandonnée ; filtre par statut | — |
| S15 | Contacts (annuaire) | Menu > Contacts | Carnet d'adresses | Filtres par type (banque, architecte, courtier…), export | — |
| S16 | Finances / trésorerie | Menu > Finances | Flux d'argent | Synchronisation bancaire, solde, encaissements et décaissements par mois, filtre par compte, société ou opération | — |
| S17 | Synthèse (indicateurs) | Menu | Statistiques de l'activité | Opérations étudiées et réalisées, nombre de lots, durée moyenne de portage, durée de commercialisation, prévu face au réel | — |
| S18 | Estimation / avis de valeur | Accueil ou menu | Valeur d'un bien | Données INSEE, cadastre et DVF, carte, biens comparables, fiche quartier, PDF | — |
| S19 | Profils (sociétés et personnes) | Menu | Structures juridiques | Arborescence de profils, logo, partage de profil ; **à créer avant toute opération** | — |
| S20 | Tâches et alertes | Menu | Rappels | Tâches attribuées, échéances, catégories, notifications (signatures, appels de fonds, échéances bancaires, travaux, relances) | — |
| S21 | Emails | Menu > Emails | Envois tracés | Modèles d'email personnalisables, historique des envois | — |
| S22 | Paramètres du compte | Menu | Compte | Utilisateurs avec droits sur mesure, abonnement, factures, mot de passe | — |

Modules annexes que nous n'étudions pas en détail : site web vitrine, multidiffusion d'annonces (89 € HT par bien), réseaux sociaux, newsletters, patrimoine locatif, module VIR (vente d'immeuble à rénover).

## Parcours clés

Les clics ci-dessous sont **estimés** à partir des tutoriels et du discours de l'éditeur.

```
F01 Créer une opération et obtenir sa marge
    (pré-requis : créer un profil société, S19)
    S01 « Créer une opération » → S03 étape Simulation → saisie (achat, frais,
    travaux, financement, revente) → marge et % affichés
    clics estimés : 6 à 10, plus la saisie ; l'éditeur annonce « 5 minutes »
    point dur : le profil doit exister avant ; les étapes suivantes restent
    verrouillées tant que la simulation n'est pas remplie

F02 Comparer des hypothèses (scénarios)
    S04 → dupliquer ou ajouter un scénario → comparer
    clics estimés : 3 à 5 (« en quelques clics » selon l'éditeur)

F03 Générer le dossier bancaire
    S03 → Dossier de financement → choisir les blocs → générer le PDF → télécharger ou envoyer
    clics estimés : 4 à 6 si l'opération est complète (« en quelques minutes »)

F04 Générer une offre d'achat
    S03 → Offre → choisir un modèle → conditions → aperçu → télécharger
    clics estimés : 5 à 7

F05 Changer l'étape ou le statut d'une opération
    S03 → menu des étapes → nouvelle étape → (annulation possible)
    clics estimés : 2 à 3

F06 Suivre une dépense face au budget
    S03 → Dépenses → ajouter (ou rapprochement depuis la synchronisation bancaire)
    clics estimés : 3 à 4, plus la saisie

F07 Clôturer une opération
    condition : toutes les étapes sont validées ET tous les lots sont « vendu »
    S03 → Terminer
    clics estimés : 2

F08 Abandonner, puis réactiver une opération
    S03 → Abandonner (et l'inverse) ; les opérations abandonnées restent visibles sur la carte
```

## Champs et calculs (*observé*, sauf mention contraire)

**Entrées de la simulation**, en 4 blocs :
- **Acquisition** : prix d'achat, frais de notaire « au réel », TVA récupérable sur l'acquisition, frais d'agence.
- **Dépenses** : modèles de dépenses réutilisables, pondération entre les lots, TVA sur les dépenses. Les postes cités sont travaux, frais bancaires, frais administratifs et autres frais.
- **Financement** : plusieurs sources (prêt bancaire, fonds propres, financement participatif, investisseurs privés), comparaison entre banques, Euribor intégré. Le coût est détaillé en commission d'engagement (exemple : 1 % du montant financé), intérêts (taux × durée de portage), frais fixes et garanties (dossier, hypothèque, assurance). Un curseur fait varier la **durée de portage**.
- **Revente** : prix de revente par lot, pondération, durée de portage par lot, TVA sur la revente.

**Formule affichée** par l'éditeur : `Prix de revente − Achat − Frais − Travaux − TVA = Marge`, avec un pourcentage de marge.

**Point d'attention (*déduit*)** : les chiffres des maquettes publiques ne sont pas cohérents entre eux. Par exemple, 450 000 € d'achat + 160 000 € de travaux + 31 500 € de frais pour une marge de 78 500 € sont affichés comme « 18,3 % ». Leur base de calcul du pourcentage n'est donc pas publique. Nous gardons **nos** formules (CLAUDE.md, section 4), écrites noir sur blanc et testées.

**TVA immobilière (*observé*)** : régime au choix (TVA sur marge ou TVA sur le prix total), TVA récupérable distinguée de la TVA due. **C'est absent de notre cahier des charges** : voir la question métier Q1 dans `docs/fusion.md`.

**Statuts et étapes (*observé*)** :
- statut de l'opération : À l'étude / En cours / Terminée / Abandonnée (réactivable) ;
- étapes : Simulation, Offre, Notaire (achat), Urbanisme, Notaire (vente), plus Travaux et Commercialisation ;
- statut des lots : disponible, réservé, sous offre, sous compromis, vendu, à louer.

**Échéances suivies (*observé*)** : signatures, conditions suspensives, autorisations administratives, début des travaux, appels de fonds, actes définitifs.

**Indicateurs de la synthèse (*observé*)** : opérations étudiées, opérations réalisées (taux de transformation), nombre de lots, durée moyenne de portage, durée moyenne de commercialisation, prévu face au réel (coûts, travaux, chiffre d'affaires, marge, frais financiers).

**Dossier bancaire (*observé*)** : 4 parties.
1. **Simulation** : hypothèses, rentabilité, plan de financement.
2. **Porteur du projet** : présentation, expérience et réalisations, structure juridique.
3. **Opération** : bien, marché local, stratégie de valorisation et de revente.
4. **Justificatifs** : photos, plans, devis, annexes.

## Bonnes idées d'ergonomie à retenir

1. **Une seule saisie** : la simulation alimente toutes les étapes suivantes (offre, dossier bancaire, bilan). Rien n'est ressaisi.
2. **Avancement par phase** en 4 barres (Étude, Travaux, Commercialisation, Signature) : on comprend l'état d'une opération en une seconde.
3. **Curseur de durée de portage** avec l'impact immédiat sur les frais financiers et la marge.
4. **Bilan réel face au prévisionnel** sur chaque ligne, une fois l'opération vendue.
5. **Carte colorée par statut**, abandonnées comprises : utile pour voir où l'on cherche et où l'on réussit.
6. **Planning macro** : une ligne par opération, des couleurs par phase, et les dates réelles qui remplacent les dates prévues.
7. **Documents générés à partir des données** (offre d'achat, dossier bancaire, fiche de l'opération), avec des modèles réutilisables.
8. **Synthèse orientée décision** : taux de transformation étude → achat, durée de portage, durée de commercialisation.
9. **Pré-requis explicites** : on ne clôture pas une opération tant que tous les lots ne sont pas vendus.

## Points faibles

| Point faible | Nature | Conséquence pour nous |
|---|---|---|
| Aucune application mobile, aucune saisie terrain (photos, notes, problèmes) | *observé* : « plateforme 100 % en ligne », aucune application mobile mentionnée sur le site | Notre volet Chantiers mobile hors ligne comble ce manque |
| « Suivi de chantier » limité à des dépenses et des tâches : pas de lots de travaux, ni de Gantt, ni de journal, ni de réserves | *déduit* de la page Fonctionnalités et du tutoriel | Ce sont nos phases 3 et 4 |
| Étapes **verrouillées** : il faut remplir la simulation (et créer un profil) avant tout le reste | *observé* | Ralentit le sourcing rapide : nous préférons une saisie minimale de 5 champs, sans blocage |
| Pas de pipeline de prospection (agences, apporteurs, relances, résultats d'appels) : seulement un annuaire de contacts | *déduit* (aucun module de ce type) | Notre module Agences et relances est un vrai plus |
| Pas de liste de vérifications avant achat (diagnostics, copropriété, technique) : seulement des étapes Notaire et Urbanisme | *déduit* | Nos 39 points de vérification |
| Pas de règles d'alerte paramétrables (marge minimale, bénéfice minimal, durée maximale) | *déduit* | Notre table `parametres` et la vue `alertes` |
| Prix par utilisateur : 490 € HT par an, plus 290 € HT par utilisateur supplémentaire | *observé* | Sans objet : notre outil est interne et gratuit |
| Avis publics uniquement positifs (4,8/5), aucune critique détaillée trouvée ; Trustpilot bloque les robots | *observé* | Points faibles à confirmer pendant l'essai si tu le souhaites |
| Hébergement des données aux États-Unis selon logiciels.pro | *non vérifié* | Supabase permet de choisir la région UE (Francfort ou Paris) |

## Hors périmètre (on ne reprend pas)

Site web vitrine, multidiffusion d'annonces, réseaux sociaux, newsletters, synchronisation bancaire (API payantes), comptabilité et codes comptables (un export CSV pour le comptable suffit), module VIR, partenariats commerciaux (assurances, plateformes de financement).

## À vérifier dans l'essai gratuit (optionnel, 20 minutes)

Il y a 7 jours d'essai sans engagement sur app.mabrik.immo. Si tu veux affiner, fais **5 captures** et dépose-les dans `inspiration/` :
1. la simulation remplie ;
2. le tableau de bord de l'opération ;
3. la liste des opérations avec ses filtres ;
4. le planning ;
5. la synthèse.

Je mesurerai alors les vrais nombres de clics. **Ce n'est pas bloquant** : la fusion ci-jointe est déjà décidable.
