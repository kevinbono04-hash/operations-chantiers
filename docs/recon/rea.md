# Recon : Réa (web + iOS + Android)

- **Périmètre étudié** : le suivi de chantier de rénovation (projet, tâches par lot, planning, photos, réserves, comptes rendus), le chiffrage, les devis et la facturation.
- **Pour qui** : notre plateforme interne « Opérations & Chantiers » (volets Rénovation et Chantiers).
- **Date** : 09/12/2026
- **Méthode** : sources publiques uniquement, selon la méthode `replica-recon` (site de l'éditeur, App Store, Capterra). Aucun compte n'a été utilisé et aucun code n'a été lu.
- **Fiabilité** : chaque information est marquée *observé* ou *déduit*. Les nombres de clics sont des **estimations**.

## Sources

| # | Source | URL | Ce qu'on en tire |
|---|---|---|---|
| 1 | Accueil | https://www.rea-app.fr/ | Les 5 usages : suivi, gestion, planning, devis et factures, comptes rendus |
| 2 | Suivi de chantier | https://www.rea-app.fr/fonctionnalites/suivi-de-chantier/ | Avancement, checklists, photos, réserves sur plan, comptes rendus |
| 3 | Gestion de projet | https://www.rea-app.fr/fonctionnalites/gestion-de-projet/ | Descriptif par lots, fournitures, pièces, plans, bibliothèque |
| 4 | Collaboration | https://www.rea-app.fr/fonctionnalites/collaboration/ | Rôles, invités, visibilité des commentaires |
| 5 | Finances | https://www.rea-app.fr/fonctionnalites/finances/ | Modes de chiffrage, estimatif, devis, avenants, factures |
| 6 | Planification | https://www.rea-app.fr/fonctionnalites/planification/ | Gantt simplifié, dépendances, week-ends, décalage automatique |
| 7 | Tarifs (comparatif des offres) | https://www.rea-app.fr/tarifs/ | Liste exhaustive des fonctions et de leurs limites |
| 8 | App Store | https://apps.apple.com/fr/app/r%C3%A9a/id1317159542 | Note de 3,9/5 (13 notes), **historique des versions 0.3 à 0.20**, avis |
| 9 | Capterra | https://www.capterra.fr/reviews/205385/rea | Note de 4,6/5 (14 avis, dont 6 lus mot à mot), avantages et inconvénients |

## Boucle principale

> **Décrire le chantier en tâches groupées par lot** (à partir d'une bibliothèque), en tirer **le planning, le chiffrage et le devis**, puis **documenter le terrain** (photos annotées, réserves sur plan, fil d'activité) et **produire le compte rendu** à l'en-tête de l'entreprise.

L'idée forte est que **tout découle du descriptif**. Supprimer un poste le retire du devis, du planning et des documents, et décaler un lot met à jour le budget et le planning (*observé*).

## Navigation

- **Web** (PC et Mac) et **applications iOS et Android**. « La plupart des fonctionnalités sont accessibles sur ordinateur, tablette et smartphone » (*observé*).
- Liste des projets avec filtres par **étiquettes** et par **membre** (*observé*, versions 0.6 et 0.10).
- Chaque chantier est un **espace projet** qui regroupe planning, intervenants, évènements, commentaires, plans et documents (*observé*).
- Sur mobile, le planning s'affiche en **timeline** (version 0.17, *observé*).

## Inventaire des écrans

| ID | Écran | Accès | Rôle | Composants clés | États vus |
|---|---|---|---|---|---|
| S01 | Liste des projets | Connexion | Portefeuille de chantiers | Cartes des projets, étiquettes, filtre par membre, vue globale de l'avancement | rempli, filtré |
| S02 | Fil d'activité du chantier | Projet > accueil | Chronologie des évènements | Commentaires, photos, documents, destinataires ciblés, suppression depuis le fil | — |
| S03 | Descriptif (tâches par lot) | Projet | Définir les travaux | Lots, tâches, description, localisation (pièce, étage, zone), checklist par tâche, statut ou % | — |
| S04 | Fournitures | Projet | Matériaux | Liste avec photo et fiche technique, réutilisable | — |
| S05 | Plans | Projet | Plans du chantier | Import, mise à jour, **repères posés sur le plan** | — |
| S06 | Photos | Projet / fil | Preuves terrain | Import multiple, glisser-déposer, **annotation libre au moment de l'ajout**, téléchargement, réduction avant envoi | — |
| S07 | Réserves | Projet | Anomalies à lever | Repère sur plan, suivi de la levée | ouvert, levé |
| S08 | Planning (timeline type Gantt) | Projet | Délais | Glisser-déposer, dépendances, assignation, week-ends exclus, décalage automatique, export PDF au format choisi | — |
| S09 | Planning des intervenants | Global | Charge par personne | Tâches par personne, détection des surcharges (bêta) | — |
| S10 | Chiffrage / estimatif | Projet > Finances | Prix | Modes : au forfait, main-d'œuvre + fournitures, ouvrage, par la marge ; 1 colonne (vue client) ou **2 colonnes achat / vente** ; fourchette pour l'estimatif | — |
| S11 | Devis, avenants, bons de commande | Finances | Documents commerciaux | Chiffrage transformé en devis « en un clic », avenants (bêta) | brouillon, envoyé |
| S12 | Facturation | Finances | Encaissement | Acompte, situations, solde, lien de paiement (bêta), export CSV | — |
| S13 | Suivi des paiements | Finances | Écarts | Transactions réelles comparées au chiffrage | — |
| S14 | Tableau de bord financier | Global | Rentabilité | Devis, factures, commandes, trésorerie, rentabilité par chantier | — |
| S15 | Compte rendu de chantier | Projet | Rapport client | Pré-formaté, choix des informations, planning et % intégrés, **évènements et photos depuis le dernier compte rendu**, présents et absents, PDF à l'en-tête | — |
| S16 | Bibliothèque | Global | Réutilisation | Tâches, fournitures et ouvrages pré-configurés, partagés dans l'équipe | — |
| S17 | Répertoire et membres | Global | Intervenants | Rôles pré-configurés, invités gratuits (clients, partenaires), appel d'un membre | — |
| S18 | Paramètres | Global | Compte | En-tête des documents, logo, marque blanche (sur devis) | — |

## Parcours clés

Les clics ci-dessous sont **estimés**.

```
F01 Ajouter une photo de chantier (mobile)
    S01 projet → S02 fil → « + photo » → appareil photo ou galerie → annoter (option) → publier
    clics estimés : 4 à 5
    limite observée : pas de mode hors ligne (avis App Store du 02/07/2025)

F02 Créer une tâche
    S03 → lot → « ajouter une tâche » (ou depuis la bibliothèque) → titre, dates, intervenant
    clics estimés : 3 à 4, plus la saisie

F03 Relever une réserve
    S05 plan → toucher l'endroit → description et photo → enregistrer
    clics estimés : 4 ; levée : 2

F04 Faire un compte rendu
    S15 → « nouveau » (repris depuis le dernier CR) → cocher les blocs → présents / absents → PDF → diffuser
    clics estimés : 5 à 7 (« en un clic » pour l'export et la diffusion, selon un avis)

F05 Transformer un chiffrage en devis puis en facture
    S10 → « transformer en devis » (1 clic, selon l'éditeur) → S11 envoyé → S12 facture d'acompte ou de situation
    clics estimés : 3 à 5

F06 Inviter un client sur le projet
    Projet → membres → inviter (email) → rôle
    clics estimés : 4
```

## Champs et calculs

- **Tâche** : lot, titre, description, localisation (pièce, étage, zone), checklist, intervenant assigné, dates (durée sans les week-ends), dépendances, avancement (statut seul dans l'offre Indépendant ; **statut ou %** dans les offres supérieures). Seuls les administrateurs valident ou invalident une tâche (version 0.6).
- **Chiffrage** : quantité × prix unitaire ; en 2 colonnes, prix d'achat et prix de vente, d'où la marge par chantier. « Calcul en ouvrage » : des règles calculent les quantités de main-d'œuvre et de fournitures à partir de la quantité globale de l'ouvrage.
- **Facturation** : acompte, situations (selon l'avancement), solde.
- **Suivi des paiements** : réel face au chiffré.
- **Avancement** : vue globale par projet ; les taux d'avancement sont intégrés au compte rendu.
- **Limites des offres** (*observé*) : 3 projets actifs dans l'offre Indépendant, 10 à 30 lots, 3 à 20 plans, 200 Mo à 20 Go de stockage.

## Bonnes idées d'ergonomie à retenir

1. **Tout est relié au descriptif** : un changement se propage au devis, au planning et aux documents.
2. **Photo annotée dès la prise** : une flèche ou un cercle plutôt qu'un long texte.
3. **Repère sur plan** pour les réserves et les remarques : on lève les réserves en parcourant le plan.
4. **Localisation par pièce, étage ou zone** sur les tâches, les photos et les remarques.
5. **Checklist par tâche** : « pour ne rien oublier ».
6. **Compte rendu prérempli** avec ce qui s'est passé depuis le dernier.
7. **Planning intelligent** : week-ends exclus, décalage en cascade, export PDF en annexe des comptes rendus.
8. **Chiffrage en 2 colonnes** (coût et prix de vente) pour piloter la marge sans la montrer au client.
9. **Estimatif en fourchette** pour qualifier un client avant le devis détaillé.
10. **Bibliothèque partagée** de tâches et de fournitures, qui accélère chaque nouveau projet.
11. **Commentaires adressés à des personnes précises** : la visibilité est réglée commentaire par commentaire.

## Points faibles

| Point faible | Source | Conséquence pour nous |
|---|---|---|
| **Pas de mode hors ligne** sur mobile : « Application bien simple. Il lui manque un mode hors ligne pour portable. » | App Store, Vince2528, 02/07/2025 | Notre file d'attente hors ligne (IndexedDB) est prioritaire |
| Compte rendu moins abouti que la gestion des tâches : « Orienté davantage gestion des tâches que compte-rendu de chantier. […] une fonctionnalité qui reste en devenir » | Capterra, Olivier, architecte, 12/10/2020 | Journal de chantier et rapport PDF soignés |
| Planning moins pratique sur mobile que sur ordinateur (« modification des planning plus difficile sur l'application que sur l'ordi ») | Capterra, cité par la recherche web | Sur mobile : planning en **lecture** et changement de statut ; édition du Gantt sur ordinateur |
| Pas de dossiers ni de sous-dossiers pour les projets ; pas de CCTP | Capterra, matthieu, 13/11/2020 | Documents classés par type et par lot |
| Personnalisation des documents limitée (à l'époque) | Capterra, Prisque, 12/10/2020 | Nos PDF à notre en-tête dès la V1 |
| Application mobile en version 0.x, avec des mises à jour espacées (déc. 2024 → juin 2025 → nov. 2025) et une note de 3,9/5 sur l'App Store | App Store | Une PWA se met à jour sans passer par les stores |
| **Aucun lien avec l'achat-revente immobilier** (opération, marge de l'opération) | *déduit* | C'est notre corrélation opération ↔ chantier |
| Pas de pipeline de leads, ni de visite technique guidée, ni de suivi des sous-traitants (assurance décennale, notes) | *déduit* (rien de tel sur le site) | Nos 23 points de visite, notre pipeline et notre fiche sous-traitant |
| Pas de validation des dépenses ni de seuil | *déduit* | Notre double validation au-dessus de 1 500 € HT |

## Hors périmètre (on ne reprend pas)

Marque blanche, lien de paiement en ligne, intégration Sellsy, accès API, invités clients illimités (à étudier plus tard, voir la fusion), signature électronique.
