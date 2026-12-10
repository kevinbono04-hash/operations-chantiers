# Phase 7 : le groupe et les associés

Objectif : réunir deux visions dans une seule application, simple et agréable à utiliser.
- **Celle de l'associé**, avec deux sites de pilotage (« Gestion Chantiers » et « Pilotage Immobilier ») qui regardent le **groupe** : les sociétés, l'argent, les associés, les investisseurs et les décisions.
- **La nôtre** (phases 0 à 6), qui regarde le **terrain** : le détail de chaque opération, de chaque devis et de chaque chantier.

On ne juge pas les sites de l'associé : on reprend leurs catégories et leurs bonnes idées. Ensuite, on simplifie ce qui existe déjà et on range le tout dans une navigation plus courte.

Statut : **plan à valider** (voir D-072). Les vraies données arriveront par le questionnaire de démarrage (D-075).

---

## 1. Les principes

1. **Le groupe d'abord.** Chaque opération, chantier, dépense, facture et financement appartient à une société. En haut de l'écran, un sélecteur « Toutes les sociétés ▾ » filtre toute l'application. Chaque société a sa couleur.
2. **Moins d'étapes, plus de repères.** Le suivi des opérations passe de 12 statuts à 6 étapes. Le détail (offre faite, compromis signé, acte signé…) devient une liste de jalons à cocher dans l'étape.
3. **Un montant inconnu n'est jamais un zéro.** Il s'affiche « à renseigner » en orange, et le total qui l'inclut est marqué « partiel ».
4. **Moins d'entrées dans le menu** : 7 au lieu de 10. Les pages proches sont regroupées en onglets.
5. **Créer à partir d'un modèle** : « Nouvelle opération » propose un modèle (achat-rénovation-revente, SPV investisseurs ou accompagnement Club) qui prépare les bons onglets et les bonnes listes.
6. **Le même soin pour l'affichage** : grands chiffres alignés, pastilles de couleur, barres de progression, états vides avec un bouton d'action, mode clair et sombre, 2 clics au maximum pour toute action sur le terrain.

## 2. La nouvelle navigation

| Avant (10 entrées) | Après (7 entrées) | Ce que contient la page |
|---|---|---|
| Tableau de bord | **Ma semaine** | Les 3 priorités, la revue de la semaine (points traités, par exemple 4 sur 7), les décisions à prendre, les dépenses à valider, les alertes, l'agenda des 7 jours, les chiffres clés par société. Onglets : Vue d'ensemble · Décisions · Alertes. |
| Immobilier | **Opérations** | Pipeline en 6 étapes, tableau filtrable, fiche de l'opération. |
| Rénovation + Chantiers + Tâches | **Chantiers** | Onglets : En cours (internes et extérieurs) · Clients et devis (leads, visites, devis) · Planning et agenda · Tâches. |
| Finances | **Argent** | Onglets : Trésorerie · Financements · Dépenses · Factures et encaissements. |
| Contacts + Sous-traitants | **Partenaires** | Un seul carnet, filtré par catégorie : investisseurs et prêteurs, banques, agences, notaires, apporteurs, clients, sous-traitants, fournisseurs. |
| Comptes rendus (+ Objectifs) | **Équipe** | Onglets : Qui fait quoi · Comptes rendus · Objectifs · Charge de travail. |
| Paramètres | **Paramètres** | Sociétés, utilisateurs, règles, modèles, villes, données. |

La barre d'onglets du téléphone ne change pas : Accueil, Chantiers, ＋, Tâches, Moi.

## 3. Ce qui s'ajoute

### Le groupe et l'argent (repris de « Pilotage Immobilier »)
- **Sociétés** : AM INVEST, Cargnoni Immobilier, la société de rénovation et le Club (D-070). Pour chacune : la couleur, les mentions légales des documents PDF et le régime de TVA habituel.
- **Trésorerie** : le solde de chaque compte bancaire avec sa date, signalé « à actualiser » après 7 jours. Les sorties et les entrées prévues sur 30 jours, avec une courbe par société. Les comptes de sociétés différentes ne se compensent jamais.
- **Registre des financements** : apports, comptes courants d'associés, dettes et investisseurs. Pour chaque ligne : le taux, l'échéance, l'ordre de remboursement et le statut (à vérifier, connu ou signé).
- **Prévu, réel et écart sur toute l'opération** : achat, travaux, frais, revente et marge. La marge réelle est figée à la clôture.
- **Onglet « Financement » de la fiche opération** : qui finance quoi et combien ça coûte.

### Les partenaires (repris de « Pilotage Immobilier »)
- **Investisseurs et prêteurs** : le montant évoqué, le taux, la prochaine étape et le niveau d'engagement (Intention → Accord verbal → Contrat signé), dans une petite colonne par niveau. On affiche le total « signé » à part du total « évoqué ».
- **Conformité des sous-traitants** : Kbis, RC Pro, décennale et attestation URSSAF, chacun avec sa date de fin et une pastille verte, orange ou rouge (repris de « Gestion Chantiers »).

### L'organisation entre associés
- **Registre des décisions** : la décision à prendre, le périmètre (société), qui tranche, l'échéance, l'impact, le statut (ouverte ou décidée) et la décision prise. Il est relié à l'opération ou au chantier concerné.
- **Qui fait quoi** : une matrice qui croise les activités et les personnes (R réalise, A arbitre, C consulté), modifiable par la direction.
- **Revue de la semaine** : les 3 priorités et une liste de points à passer en revue chaque semaine, avec leur progression.
- **Validation des dépenses** : **une seule** personne valide (D-069), comme aujourd'hui.

### Les nouvelles activités
- **SPV investisseurs** (modèle d'opération) : un onglet « Investisseurs » avec les apports de chacun, le rendement prioritaire et le partage du surplus. À la revente, la répartition des gains par investisseur est calculée automatiquement, et un compte rendu PDF peut leur être envoyé.
- **Accompagnement Club** (modèle d'opération) : le membre accompagné, les honoraires ou la participation, les étapes et ce qui est remis à chacune.

### Les chantiers (repris de « Gestion Chantiers »)
- **Provision pour imprévus** : un pourcentage par défaut dans les Paramètres, ajouté au coût du chantier et du devis.
- **Prix conseillé** dans l'éditeur de devis : le prix à facturer pour atteindre la marge minimale.
- **Échéancier de facturation type** (acompte, démarrage, avancement, réception), qui prépare les factures d'un chantier signé.
- **Agenda** à la semaine et au mois (réunions, visites, rendez-vous à heure fixe) et **charge de travail** de chaque personne.

## 4. Ce qui se simplifie

| Aujourd'hui | Demain |
|---|---|
| 12 statuts d'opération | 6 étapes et des jalons à cocher (voir ci-dessous) |
| Fiche opération en 7 onglets | 6 onglets : Synthèse (avec les scénarios) · Financement · Vérifications · Chantier · Documents et photos · Journal |
| Contacts et sous-traitants sur deux pages | Un seul carnet « Partenaires » |
| Rénovation, chantiers et tâches sur trois pages | Une seule page « Chantiers » à onglets |
| Liste fermée de villes (de Théoule à Menton) | N'importe quelle ville, ajoutée à la volée (D-071) |
| Création d'une opération avec un formulaire vide | Création à partir d'un modèle |

**Les 6 étapes** (D-073) et leur correspondance avec les statuts actuels :

| Étape | Statuts actuels repris | Jalons à cocher | Pour passer à l'étape suivante |
|---|---|---|---|
| 1. Opportunité | Nouveau, À chiffrer | — | Prix et surface renseignés |
| 2. Analyse | Analysé, Visité, Offre faite | Visite faite · Offre envoyée | Offre acceptée |
| 3. Financement | Offre acceptée, Compromis | Compromis signé · Financement obtenu · Acte signé | Acte signé |
| 4. Travaux | Acheté, En travaux | Chantier démarré · Réception faite | Réception faite ou mise en vente décidée |
| 5. Commercialisation | En vente | Mandat signé · Compromis de vente · Vente signée | Tout est vendu |
| 6. Clôturée | Vendu | Marge réelle figée | — |

Une opération peut être abandonnée à tout moment. Si une condition de passage manque, l'application prévient, mais la direction peut passer outre. L'automatisme existant suit le jalon : quand « Acte signé » est coché, le chantier interne est créé.

## 5. L'ordre de construction

Chaque étape se termine par les tests (ordinateur et téléphone), un enregistrement dans l'historique et un résumé en français simple.

| Étape | Contenu | Critère « terminé » |
|---|---|---|
| **7a** | Sociétés et sélecteur, nouvelle navigation, 6 étapes et jalons, villes libres, « à renseigner » partout | Je choisis « AM INVEST » en haut de l'écran : opérations et chiffres ne montrent plus que cette société |
| **7b** | Argent : soldes, financements, 30 jours avec courbe, prévu / réel / écart, onglet Financement | Je saisis les soldes et je vois la trésorerie de chaque société et ses sorties des 30 prochains jours |
| **7c** | Partenaires : carnet unique, investisseurs et niveaux d'engagement, conformité des sous-traitants | Je passe un investisseur de « Accord verbal » à « Contrat signé » : le total signé se met à jour |
| **7d** | Équipe et semaine : « Ma semaine », registre des décisions, qui fait quoi, agenda et charge | Le lundi matin, « Ma semaine » montre les 3 priorités, les décisions à prendre et l'agenda des 7 jours |
| **7e** | Modèles, SPV et Club | Je crée une opération SPV depuis son modèle et je vois la part de chaque investisseur à la revente |
| **7f** | Chantiers : imprévus, prix conseillé, échéancier de facturation | Dans un devis, le prix conseillé pour atteindre la marge minimale s'affiche |
| **7g** | Vraies données (après le questionnaire) : saisie en ligne, rôles réels, invitations | Chaque associé se connecte et retrouve ses vraies opérations |

Les données de démonstration sont adaptées à chaque étape (4 sociétés fictives aux noms inventés, financements, investisseurs, décisions), pour que chaque écran soit parlant dès son ouverture.

## 6. Ce qui ne change pas
- Les 4 rôles et leurs droits en base (RLS). Les rôles réels de chacun seront réglés à l'étape 7g, d'après le questionnaire.
- Le calculateur, la double lecture sans TVA / avec TVA, les 39 vérifications, la visite technique en 23 points, les devis en PDF, les photos (même sans réseau), le temps réel, la cloche, le serveur MCP.
- Le budget à 0 € (Supabase et Cloudflare gratuits).
