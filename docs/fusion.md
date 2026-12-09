# Fusion : MaBrik × Réa × notre plateforme

Date : 09/12/2026. Ce document s'appuie sur [`recon/mabrik.md`](recon/mabrik.md), [`recon/rea.md`](recon/rea.md) et le CLAUDE.md (sections 4 à 7).

## En bref

- **MaBrik** est très bon pour **décider d'un achat** : une seule saisie alimente la simulation, l'offre, le dossier bancaire et le bilan. Il est faible **sur le terrain** : aucune appli mobile, aucun vrai suivi de chantier, aucune prospection d'agences.
- **Réa** est très bon **sur le chantier** : tâches par lot, planning qui se décale tout seul, photos annotées, réserves sur plan, devis en 2 colonnes coût / prix. Il est faible **hors ligne**, sur les comptes rendus, et il ne connaît pas l'achat-revente.
- **Notre plateforme** prend le meilleur des deux et ajoute ce qu'aucun des deux ne fait : **le lien automatique opération ↔ chantier**, les **contrôles** (39 vérifications, 23 points de visite, règles d'alerte, double validation des dépenses), la **prospection** (agences, relances, comptes rendus du soir) et des **droits par rôle** qui cachent les marges à ceux qui n'ont pas à les voir.

### Ce que la fusion change par rapport au CLAUDE.md

| # | Ajout proposé | Emprunté à | Phase |
|---|---|---|---|
| 1 | **Barre « avancement par phase »** sur chaque opération (Étude, Achat, Travaux, Vente) | MaBrik | 2 |
| 2 | **Création d'opération en 5 champs**, sans étape bloquante ; le reste se complète ensuite | contre-exemple MaBrik | 2 |
| 3 | **Curseur « durée de portage »** dans le calculateur, plus un **mini-calculateur du coût du financement** (montant, taux, durée, frais) qui remplit le champ « financement » | MaBrik | 2 |
| 4 | **Dates clés** de l'opération (offre, compromis, fin des conditions suspensives, acte, mise en vente), avec des alertes | MaBrik | 2 |
| 5 | **Lettre d'offre d'achat en PDF**, générée depuis l'opération | MaBrik | 2 |
| 6 | Dossier bancaire enrichi d'une partie **« Nos réalisations »**, générée automatiquement à partir de nos opérations vendues | MaBrik (en mieux) | 5 |
| 7 | **Bilan réel face au prévisionnel** à la clôture, sur toutes les lignes | MaBrik | 5 |
| 8 | **Localisation par pièce ou zone** sur les tâches, les photos et les problèmes | Réa | 3 |
| 9 | **Checklist par tâche** | Réa | 3 |
| 10 | **Photo annotée** (flèche, cercle, texte) avant l'envoi | Réa | 3 |
| 11 | **Réserve pointée sur un plan** (repère facultatif) | Réa | 4 |
| 12 | Planning : **week-ends exclus** et **décalage en cascade** des tâches dépendantes | Réa | 3 |
| 13 | **Budget estimé en fourchette** (min–max) sur un lead de rénovation | Réa | 4 |
| 14 | **Avenant** à un devis, qui met à jour le budget du chantier | Réa | 4 |
| 15 | Frise **« portefeuille »** : une ligne par opération, couleurs par phase | MaBrik | 5 |

Aucun de ces ajouts ne coûte d'argent ni n'alourdit les parcours terrain. Si tu dis « go », je les intègre au plan.

## Légende des décisions

- **On reprend** : l'idée est bonne telle quelle.
- **On adapte** : l'idée est bonne mais doit être ajustée à notre métier ou à nos rôles.
- **On améliore** : nous faisons mieux que l'outil d'origine.
- **À nous** : la fonction n'existe ni chez MaBrik ni chez Réa (CLAUDE.md, section 4).
- **On écarte** : nous ne la faisons pas en V1, et la raison est indiquée.

« — » signifie que l'outil ne le fait pas (ou que rien de public ne l'indique).

---

## A. Socle, navigation et mobile

| Sujet | MaBrik | Réa | Nous | Décision | Phase |
|---|---|---|---|---|---|
| Navigation sur ordinateur | Barre latérale (Contacts, Planning, Opérations, Finances, Emails) | Liste de projets puis espace projet | Barre latérale à 9 entrées + recherche `Ctrl+K` sur les références, adresses et contacts | **On améliore** (recherche globale) | 1 |
| Mobile | Aucune appli (100 % web) | Applis iOS et Android, **sans mode hors ligne** | PWA installable, barre d'onglets, bouton « + » central, **file d'attente hors ligne** | **On améliore** | 1 et 3 |
| Tableau de bord | Un seul pour tous : cartes chiffrées et boutons de création | Vue globale de l'avancement | **Un tableau de bord par rôle** (direction, développement, exécution) | **On améliore** | 1 et 5 |
| Droits | Utilisateurs aux droits sur mesure (290 € HT par an chacun) | Rôles prédéfinis et invités | 4 rôles appliqués **dans la base de données** (et pas seulement à l'écran) ; marges et prix de vente invisibles pour l'exécution | **On adapte** | 1 |
| Carte | Carte colorée par statut (abandonnées comprises) | — | Carte des opérations et des chantiers, colorée par statut, avec un filtre | **On reprend** | 5 |
| Alertes | Tâches et rappels personnalisables | Notifications d'évènements | Vue `alertes` calculée à partir des **règles paramétrables** + cloche | **On améliore** | 5 |
| Documents générés (PDF) | Offre, dossier bancaire, fiches | Comptes rendus, devis, planning | PDF à notre en-tête, sans logo tiers | **On reprend** | 2 à 5 |
| Exports | Export des contacts | Export CSV des factures | Export CSV de toutes les listes, export et suppression d'un contact (RGPD), sauvegarde JSON | **On améliore** | 6 |

## B. Immobilier (marchand de biens)

| Sujet | MaBrik | Réa | Nous | Décision | Phase |
|---|---|---|---|---|---|
| Créer une opération | Un profil société est obligatoire avant ; des étapes **verrouillées** tant que la simulation est vide | — | **5 champs** (ville, type, prix demandé, surface, source) puis la marge s'affiche ; complétion guidée, jamais bloquée | **On améliore** | 2 |
| Cycle de vie | Statut (À l'étude / En cours / Terminée / Abandonnée) + étapes (Simulation, Offre, Notaire achat, Urbanisme, Travaux, Commercialisation, Notaire vente) | — | Nos 12 statuts en kanban (glisser-déposer) **+ une barre d'avancement par phase** (Étude, Achat, Travaux, Vente) | **On adapte** | 2 |
| Calculateur | 4 blocs (acquisition, dépenses, financement, revente) ; formule du % non publique | — | Formules écrites et **testées** (section 4) ; curseurs sur l'offre, la revente **et la durée de portage** ; pastilles vertes ou rouges selon les règles | **On adapte** | 2 |
| Coût du financement | Calculé au réel : commission, intérêts × durée, frais (dossier, hypothèque, assurance) | — | Un champ « financement » + un **mini-calculateur facultatif** (montant, taux, durée, frais) qui le remplit | **On améliore** | 2 |
| Frais de notaire | Calcul « au réel » | — | Pré-remplis avec un **% paramétrable** (voir Q2), toujours modifiables | **On adapte** | 2 |
| TVA immobilière | TVA sur marge ou sur le prix total, TVA récupérable | — | Absente du CLAUDE.md → **question Q1** | **On adapte** (selon ta réponse) | 2 |
| Scénarios | Comparaison de plusieurs hypothèses | — | Prudent / Cible / Optimiste, **côte à côte**, chacun avec ses pastilles de règles | **On reprend** + on améliore | 2 |
| Lots de revente (division) | Lots avec pondération des coûts, statut par lot | — | Revente globale ; lots en option → **question Q3** | **On adapte** | 2 (si oui) |
| Vérifications avant achat | Étapes Notaire et Urbanisme seulement | — | **39 points** créés automatiquement, barre de progression, preuve jointe | **À nous** | 2 |
| Échéances | Signatures, conditions suspensives, autorisations, actes | — | Un seul champ « échéance » → **dates clés** + alertes avant la date | **On améliore** | 2 |
| Offre d'achat | Lettre générée avec des modèles et des conditions suspensives | — | **Lettre d'offre en PDF** depuis l'opération (modèle modifiable dans Paramètres) | **On reprend** | 2 |
| Dossier bancaire | 4 parties : simulation, porteur de projet, opération et marché, justificatifs | — | Synthèse, chiffres, scénarios, photos, vérifications **+ « Nos réalisations »** (opérations vendues, générées automatiquement) | **On améliore** | 5 |
| Bilan final | Prévu face au réel, marge finale | — | Prévu face au réel sur chaque ligne à la clôture ; le réel des travaux vient du chantier lié | **On améliore** | 5 |
| Indicateurs d'activité | Opérations étudiées et achetées, durée de portage, durée de commercialisation | — | Dans le tableau de bord de la direction et dans les **objectifs** (réalisé calculé) | **On reprend** | 5 |
| Planning global | Planning macro : une ligne par opération, couleurs par phase | — | Frise « portefeuille » dans Immobilier | **On reprend** | 5 |
| Agences et apporteurs | Annuaire de contacts filtrable | — | Fiche agence (statut, résultat, biens transmis, prochaine action), relance à J+3 | **À nous** | 2 |
| Estimation (données publiques DVF, INSEE, cadastre) | Comparables, prix au m², fiche quartier | — | Prix au m² simple en V1 | **On écarte** en V1 (plus tard possible : les données DVF sont gratuites) | après 6 |
| Multi-sociétés | Profils (SAS, SCI…) rattachés aux opérations | — | **Question Q4** | **On adapte** | 2 |
| Commercialisation (annonces, site web, newsletters, visites acquéreurs) | Oui, en options payantes | — | Seulement le statut « En vente » et les photos | **On écarte** (outil interne) | — |
| Trésorerie, synchronisation bancaire, comptabilité | Oui | — | Encaissements et dépenses saisis ; export CSV pour le comptable | **On écarte** (API bancaires payantes) | — |

## C. Rénovation (leads, visites, devis)

| Sujet | MaBrik | Réa | Nous | Décision | Phase |
|---|---|---|---|---|---|
| Pipeline de leads | — | — | Kanban en 9 étapes, **marge pondérée** en en-tête, compte à rebours de 72 h après la visite | **À nous** | 4 |
| Première estimation | — | **Estimatif en fourchette** pour qualifier le client | Budget estimé **min–max** sur le lead | **On reprend** | 4 |
| Visite technique | — | — | **23 points**, une rubrique par écran sur mobile, une photo par point, dictée vocale | **À nous** | 4 |
| Bibliothèque de prix | — | Bibliothèque de tâches, fournitures et ouvrages | `bibliotheque_prix` (lot, unité, coût, prix de vente) | **On reprend** | 4 |
| Chiffrage | — | 1 colonne (client) ou **2 colonnes coût / vente** ; modes au forfait, MO + fournitures, ouvrage, par la marge | 2 colonnes (prix HT + coût interne), **marge en direct**, alerte sous 20 % et confirmation avant l'envoi ; mode « prix par la marge » (coût + marge cible = prix) | **On reprend** + on améliore | 4 |
| Calcul en ouvrage (règles de quantités) | — | Oui (offres supérieures) | — | **On écarte** (trop complexe pour la V1) | — |
| Devis puis chantier | — | Chiffrage transformé en devis en 1 clic | Lead « Signé » : **chantier créé automatiquement** avec les lots et le budget du devis | **On améliore** | 4 |
| Avenants | — | Oui (bêta) | Devis de type « Avenant » relié au chantier ; le budget se met à jour | **On reprend** | 4 |
| Relances de devis | — | — | J+1, J+4 et J+10 automatiques, avec des modèles de message | **À nous** | 5 |

## D. Chantiers

| Sujet | MaBrik | Réa | Nous | Décision | Phase |
|---|---|---|---|---|---|
| Création du chantier | — | Manuelle | **Automatique** depuis une opération « Achetée » ou un lead « Signé », avec un lien réciproque | **À nous** | 3 et 4 |
| Lots et tâches | Tâches et échéances simples | Tâches groupées par lot, description, assignation | Lots ordonnés, tâches (statut, %, priorité, dépendance) | **On reprend** | 3 |
| Localisation | — | Pièce, étage, zone | Champ **pièce / zone** sur les tâches, photos et problèmes | **On reprend** | 3 |
| Checklist | — | Checklist par tâche | Petite liste cochable par tâche | **On reprend** | 3 |
| Planning (Gantt) | — | Glisser-déposer, dépendances, week-ends exclus, décalage en cascade, PDF | Gantt maison par lot : **week-ends exclus, décalage en cascade** ; édition sur ordinateur, consultation sur mobile | **On reprend** | 3 |
| Charge par personne | — | Planning des intervenants (bêta) | Avertissement au-delà de 2 chantiers « En cours » (règle de la section 5) | **On adapte** (vue par personne plus tard) | 5 |
| Photos | — | Import multiple, annotation libre, réduction avant l'envoi | Compression (1 600 px) + miniature, étiquettes Avant / Pendant / Après, comparateur, **hors ligne**, **annotation simple** | **On améliore** | 3 |
| Fil d'activité | — | Fil chronologique du chantier | **Un seul fil par chantier** : photos, notes, tâches, problèmes, dépenses | **On reprend** | 3 |
| Problèmes et réserves | — | Réserves pointées sur un plan, suivi de la levée | Gravité, photos, statut + **repère facultatif sur un plan** | **On améliore** | 4 |
| Rapport de chantier | — | Compte rendu pré-formaté, « depuis le dernier CR », présents et absents | Rapport hebdomadaire en PDF : avancement, photos **depuis le dernier rapport**, problèmes, budget (sans les marges pour l'exécution) | **On reprend** | 5 |
| Avancement | Barres par phase (opération) | Statut ou % par tâche | Avancement prévu (selon les dates) et réel (pondéré par la durée), écart, jours de retard | **On améliore** | 3 |
| Dépenses | Dépenses face au budget | Suivi des paiements | Engagé ou payé, justificatif photo, **double validation de la direction au-dessus de 1 500 € HT** | **On améliore** | 4 |
| Facturation | — | Acompte, situations, solde | Factures (acompte, situation, solde) et encaissements ; le démarrage est **bloqué tant que 30 % d'acompte n'est pas encaissé** | **On reprend** + **à nous** | 4 |
| Fournitures | — | Liste avec photo et fiche technique | — | **On écarte** en V1 (plus tard possible) | — |
| Accès client | — | Invités gratuits (clients, partenaires) | **Question Q5** | **On écarte** en V1 | — |
| Visibilité des notes | — | Destinataires choisis pour chaque commentaire | Note visible par l'« équipe » ou par la « direction seulement » | **On adapte** | 3 |

## E. Pilotage et outils transverses

| Sujet | MaBrik | Réa | Nous | Décision | Phase |
|---|---|---|---|---|---|
| Sous-traitants | — | Répertoire | Fiche notée (qualité, réactivité), métiers, **alerte d'expiration de l'assurance décennale**, statut | **À nous** | 4 |
| Compte rendu du soir et objectifs | — | — | Brouillon prérempli à 18 h, objectifs face au réalisé calculé | **À nous** | 5 |
| Règles métier | — | — | Table `parametres` modifiable (marges, seuils, délais), **jamais codée en dur** | **À nous** | 1 |
| Historique (audit) | Historique des envois d'emails | Fil d'activité | Journal de qui a modifié quoi, affiché en fil d'actualité | **On améliore** | 5 |
| Poser des questions à Claude | — | — | Serveur MCP : « état du chantier CH-002 », alertes, pipeline | **À nous** | 6 |
| Coût | 490 € HT par an + 290 € HT par utilisateur | 20 à 30 € par utilisateur et par mois | **0 €** (offres gratuites Supabase et Cloudflare) | — | — |

---

## Parcours terrain : leurs clics face à notre objectif

Les clics de MaBrik et de Réa sont **estimés** à partir de leurs tutoriels (voir les fichiers de recon). Notre objectif respecte la règle « 2 clics au maximum » pour toute action terrain.

| Parcours | MaBrik | Réa | Notre objectif |
|---|---|---|---|
| Ajouter une photo de chantier depuis le téléphone | impossible | 4 à 5, sans réseau impossible | **2** (« + » puis Photo, ou le gros bouton photo de l'accueil Exécution) ; fonctionne sans réseau |
| Signaler un problème | — | 4 (réserve sur plan) | **2** (« + » puis Problème) + saisie |
| Saisir une dépense avec son justificatif | 3 à 4 | — | **2** (« + » puis Dépense) + photo du ticket |
| Créer une opération et voir sa marge | 6 à 10, plus la création d'un profil | — | **3** (Nouvelle, 5 champs, la marge s'affiche en direct) |
| Changer le statut d'une opération | 2 à 3 | — | **1** (glisser dans le kanban) |
| Générer le dossier bancaire | 4 à 6 | — | **2** (bouton sur la fiche, puis télécharger) |
| Rapport de chantier hebdomadaire | — | 5 à 7 | **2** (bouton sur la fiche, puis télécharger) |

---

## Questions métier pour toi

Chaque question a une **réponse par défaut** : si tu réponds simplement « go », j'applique les défauts et je les note dans [`decisions.md`](decisions.md). Tu pourras changer d'avis plus tard : tous ces réglages restent modifiables.

| # | Question | Pourquoi je la pose | Défaut si tu ne réponds pas |
|---|---|---|---|
| **Q1** | Tes reventes sont-elles **sans TVA** (biens anciens) ou t'arrive-t-il de vendre avec **TVA sur marge** (terrain à bâtir) ou **sur le prix total** (rénovation lourde assimilée à du neuf) ? | MaBrik en fait un point central : la TVA peut réduire fortement la marge. Le CLAUDE.md n'en parle pas. | Un champ « Régime de TVA » sur l'opération, réglé sur **Aucune** par défaut. Les options « sur marge » et « sur prix total » calculent la TVA due et la retirent du bénéfice. |
| **Q2** | Quel **taux de frais de notaire** pré-remplir à l'achat ? | Frais réduits en marchand de biens (engagement de revendre sous 5 ans) contre droit commun (environ 7 à 8 %). | Paramètre `immo_frais_notaire_pct` = **3 %**, modifiable par opération (à confirmer avec ton notaire). |
| **Q3** | Faites-vous des **divisions** (un achat revendu en plusieurs lots) assez souvent pour suivre **chaque lot** (prix, statut, acheteur) ? | MaBrik gère des lots, avec la répartition des coûts. | **Non en V1** : une revente globale par opération. Le suivi par lot s'ajoute en phase 2 si tu réponds oui. |
| **Q4** | Utilisez-vous **plusieurs sociétés** (SAS, SCI…) pour porter les opérations et les chantiers ? | MaBrik rattache chaque opération à une société (trésorerie et dossier bancaire). | Un champ « Société » (liste gérée dans Paramètres) sur les opérations et les chantiers. |
| **Q5** | Veux-tu un jour donner à tes **clients de rénovation** un lien de suivi (photos et avancement, sans les prix) ? | Réa invite les clients gratuitement. | **Pas en V1** ; à reconsidérer après la phase 6. |
| **Q6** | La règle de dépense au-dessus du seuil exige **2 validations de la direction**. Êtes-vous bien **deux directeurs** ? | Les données de démonstration prévoient « 4 utilisateurs, un par rôle », donc un seul directeur : le test de la phase 4 serait impossible. | Les données de démo comptent **5 utilisateurs (2 directeurs)**. Si un seul directeur est actif, sa validation suffit, avec une mention « validation unique ». |

---

## Ce qu'on écarte (et pourquoi)

- **Annonces, multidiffusion, site vitrine, newsletters, réseaux sociaux** (MaBrik) : c'est un outil interne, pas un outil de commercialisation.
- **Synchronisation bancaire et comptabilité** (MaBrik) : les API bancaires sont payantes et le budget est de 0 €. Un export CSV pour le comptable suffit.
- **Calcul en ouvrage, fournitures avec fiches techniques, marque blanche, lien de paiement** (Réa) : complexité sans gain pour la V1.
- **Estimation automatique par les données publiques DVF** (MaBrik) : intéressant et gratuit, mais pas indispensable en V1. On peut l'ajouter après la phase 6.
- **Identité visuelle** des deux outils : aucune reprise. Nom, couleurs, textes et logo sont les nôtres.
