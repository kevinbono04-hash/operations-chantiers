# CLAUDE.md : plateforme interne « Opérations & Chantiers »

> Tu es le lead developer de ce projet. Lis ce fichier en entier avant toute action.
> Langue de l'application et de tes échanges avec moi : **français**.
> Je ne suis pas développeur : explique simplement, décide seul des détails techniques, et demande-moi seulement ce qui relève du métier.

---

## 0. Mission

Construire **une seule application web + mobile (PWA)** qui pilote deux activités liées :

1. **Marchand de biens** : sourcing (agences, apporteurs), analyse financière, vérifications avant achat, achat, travaux, revente.
2. **Société de rénovation** : prospection, visite technique, devis, chantiers pour des clients externes ET pour nos propres opérations.

Tout est **corrélé** :
- une opération achetée crée automatiquement un chantier interne ;
- le budget travaux de l'opération se compare aux dépenses réelles du chantier ;
- les photos du chantier s'affichent dans la fiche de l'opération ;
- un contact (agence, client, sous-traitant) est relié à tout ce qu'il a touché.

Chaque membre de l'équipe se connecte par un lien, avec son identifiant, et voit **son propre tableau de bord** selon son rôle.

**Usage interne uniquement.** L'application n'est ni vendue ni publique.

---

## 1. Phase 0 : étude des outils de référence (skills et MCP)

Avant de coder, étudie deux outils du marché pour reprendre leurs meilleurs parcours et leur ergonomie :
- **MaBrik Immo** (gestion de l'activité de marchand de biens) : https://mabrik.immo
- **Réa** (suivi de chantier de rénovation) : application web et mobile

### 1.1 Installation des outils
1. Installe **replica-skill** :
   ```
   /plugin marketplace add Jakeschincariol/replica-skill
   /plugin install replica-skill@replica-skill
   ```
   Si l'installation en plugin échoue : `git clone https://github.com/Jakeschincariol/replica-skill.git`, puis `cp -r replica-skill/replica-* .claude/skills/`.
2. En option, si Rust ou l'installateur est disponible, installe **craft-anything** (https://github.com/storytold/craft-anything) et lance `craft-anything-cli setup --client claude_code --yes`. Il est encore en version alpha : s'il pose problème, continue avec replica-skill seul.
3. Liste les skills installés et explique-moi en 5 lignes la chaîne que tu vas utiliser (en principe recon → architect → build → test → diff).

### 1.2 Analyse (recon)
- Je me connecterai moi-même aux comptes (gratuits ou d'essai) quand tu me le demanderas. Ne me demande jamais mes mots de passe dans le chat.
- Pour chaque outil, produis `docs/recon/<outil>.md` avec :
  - la liste des écrans et la navigation ;
  - les parcours clés et le nombre de clics de chacun ;
  - les champs de chaque formulaire et les calculs affichés ;
  - les bonnes idées d'ergonomie ;
  - les points faibles.
- Analyse aussi le dossier `inspiration/` (mes captures d'écran et mes notes), s'il existe.

### 1.3 Fusion
Produis `docs/fusion.md`, un tableau qui croise trois colonnes : ce que fait MaBrik, ce que fait Réa, et ce que nous ajoutons (section 4 du présent fichier). Pour chaque ligne, indique la décision : on reprend / on adapte / on améliore.

La marque, les noms, les logos et les textes restent **les nôtres**. On s'inspire des parcours et de l'ergonomie, sans recopier l'identité visuelle.

➡️ **Arrête-toi après la phase 0.** Montre-moi `docs/fusion.md` et attends mon « go ».

---

## 2. Stack technique (budget V1 : 0 €)

| Brique | Choix |
|---|---|
| Front | Next.js (App Router) + TypeScript + Tailwind + shadcn/ui + lucide-react |
| Base de données / authentification / fichiers | Supabase (offre gratuite : 500 Mo de base, 1 Go de fichiers) |
| Sécurité | Row Level Security sur **toutes** les tables |
| Hébergement | Cloudflare (gratuit) via OpenNext ; en développement : `localhost` |
| Mobile | PWA installable, appareil photo natif via `<input capture>`, file d'attente hors-ligne pour les photos et les notes (IndexedDB) |
| Temps réel | Supabase Realtime (inclus dans l'offre gratuite) : dépenses proposées, photos, problèmes et alertes apparaissent sur les autres écrans sans recharger |
| Graphiques | Recharts |
| Planning | Gantt léger fait maison (pas de librairie payante) |
| PDF | `@react-pdf/renderer` |
| Tests | Vitest (calculs) + Playwright (parcours principaux, en mobile et en desktop) |

Contraintes liées au budget à 0 € :
- photos compressées dans le navigateur avant l'envoi (bord long de 1600 px, JPEG à 70 %), plus une miniature de 400 px ;
- jauge de stockage affichée dans Paramètres, avec une alerte à 80 % ;
- le projet Supabase gratuit se met en pause après 7 jours d'inactivité : ajoute une tâche planifiée gratuite (GitHub Actions) qui envoie une requête par jour ;
- aucune clé secrète dans le code : uniquement un fichier `.env.local` et un fichier `.env.example` documenté.

---

## 3. Rôles et droits (appliqués en RLS, pas seulement dans l'interface)

| Rôle | Voit | Peut faire |
|---|---|---|
| **direction** | Tout | Tout, dont la validation des dépenses au-dessus du seuil, les décisions d'achat et les paramètres |
| **developpement** | Prospection, opérations, leads, contacts ; chantiers en lecture seule, sans les marges | Créer et modifier des leads, agences, opérations et visites ; proposer des dépenses sur ses opérations ; remplir son compte rendu |
| **execution** | Uniquement **ses** chantiers ; aucune marge, aucun prix de vente | Photos, notes, tâches (statut), dépenses (proposition), signalement de problèmes, compte rendu |
| **sous_traitant** (phase 3) | Uniquement ses tâches et les documents partagés | Changer le statut de ses tâches, ajouter des photos |

Les invitations se font par email, depuis Paramètres, par la direction.

---

## 4. Modèle de données

Utilise des identifiants lisibles en plus des UUID : `IM-001` (opération), `RV-001` (lead de rénovation), `CH-001` (chantier), `AG-001` (agence), `ST-001` (sous-traitant).
Toutes les tables ont les colonnes `created_at`, `updated_at`, `created_by` et `archived_at` (suppression logique).

### Référentiel
- **profiles** : id, nom, rôle, téléphone, actif
- **parametres** : clé, valeur, unité, description (voir section 5)
- **villes** : nom, secteur. Données initiales : Théoule-sur-Mer, Mandelieu-la-Napoule, Cannes, Le Cannet, Mougins, Vallauris, Golfe-Juan, Antibes, Juan-les-Pins, Biot, Villeneuve-Loubet, Cagnes-sur-Mer, Saint-Laurent-du-Var, Villefranche-sur-Mer, Beaulieu-sur-Mer, Èze, Cap-d'Ail, Monaco, Roquebrune-Cap-Martin, Menton (secteur cible : de Théoule à Menton, hors Nice)

### Contacts et CRM
- **contacts** : type (agence, apporteur, vendeur, client, notaire, sous-traitant, fournisseur, banque, autre), société, nom, téléphone, email, ville, notes, tags
- **agences** : contact_id, réseau, ville, origine, date du premier appel, résultat, nombre de biens transmis, dernier contact, prochaine action, prochaine date, statut (À contacter / Contacté / Partenaire actif / Pas intéressé)
- **interactions** : contact_id, objet relié (polymorphe), type (appel, email, WhatsApp, visite, rendez-vous), date, résumé, résultat

### Immobilier
- **operations** : ref, ville, secteur, adresse, type (Appartement, Maison, Villa, Immeuble, Local, Terrain, Division), source, contact_source_id, lien de l'annonce, prix demandé, offre cible, surface en m², frais de notaire, travaux, financement, portage et autres frais, revente FAI, frais de vente, durée en mois, apport, montant emprunté, mode de revente (global ou par lots, au choix par opération), régime de TVA (sur marge ou sur prix total), documents complets (booléen), potentiel (Fort / Moyen / Faible), statut, décision, prochaine action, responsable, échéance, motif et notes
  - **champs calculés** (colonnes générées ou vue) :
    - prix au m² = prix demandé / surface
    - coût total = offre cible (ou prix demandé si l'offre est vide) + notaire + travaux + financement + portage
    - revente nette = revente FAI − frais de vente
    - bénéfice = revente nette − coût total
    - marge % = bénéfice / coût total
    - **double lecture sans TVA / avec TVA** (décision du 09/12/2026) : le bénéfice et la marge sont affichés dans les deux cas. Colonne « avec TVA » : régime au choix par opération, TVA sur marge (par défaut) ou TVA sur prix total, au taux `tva_taux` ; la TVA due est retirée du bénéfice. Les formules exactes sont dans `docs/decisions.md` (D-011).
    - capital nécessaire = apport (ou coût total − montant emprunté, si renseigné ; vide sinon)
    - en mode « lots » : revente FAI et frais de vente = somme des lots
  - **statuts** : Nouveau → À chiffrer → Analysé → Visité → Offre faite → Offre acceptée → Compromis → Acheté → En travaux → En vente → Vendu | Abandonné
- **lots_revente** (divisions, décision du 09/12/2026) : operation_id, nom, surface, revente FAI, frais de vente, statut (À vendre / En vente / Sous compromis / Vendu), acheteur (contact), date de vente, ordre d'affichage
- **verifications** : operation_id, catégorie, point à vérifier, statut (À vérifier / OK / Problème / Sans objet), responsable, document de preuve (media_id), notes. **Modèle de 39 points** créé automatiquement à la création d'une opération :
  - **Bien** : adresse exacte et références cadastrales ; surface Carrez et surface au sol ; plans cotés disponibles ; occupation et date de libération ; luminosité, vue, bruit et vis-à-vis ; parking, cave et annexes
  - **Copropriété** : règlement de copropriété ; trois derniers procès-verbaux d'assemblée ; charges annuelles ; travaux votés et travaux envisagés ; procédures et impayés
  - **Technique** : structure, fissures et planchers ; humidité et infiltrations ; toiture et façade ; électricité ; plomberie et évacuations ; chauffage, climatisation et ventilation ; menuiseries ; ascenseur et parties communes ; accès chantier et stockage
  - **Urbanisme** : destination actuelle ; possibilité de division ; possibilité de changement de destination ; autorisations nécessaires ; servitudes et risques
  - **Finance** : taxe foncière ; frais de notaire estimés ; devis travaux détaillé ; coût de financement et portage ; prix de revente net justifié
  - **Commercial** : motivation du vendeur ; historique du prix ; offres déjà reçues ; marge de négociation ; profil de l'acheteur final
  - **Documents** : diagnostics complets ; titre de propriété ; dernier appel de charges ; documents d'urbanisme
- **scenarios** : operation_id, nom (Prudent / Cible / Optimiste), mêmes champs financiers, pour comparer plusieurs hypothèses

### Rénovation
- **leads_renovation** : ref, date, segment (Particulier, Marchand de biens, Investisseur, Syndic, Professionnel), ville, client_id, besoin, budget estimé, date de visite prévue, matériaux, main-d'œuvre, sous-traitance, autres coûts, devis HT, probabilité (en %), étape (Nouveau → Qualifié → Visite planifiée → Visite faite → Devis en cours → Devis envoyé → Négociation → Signé | Perdu), prochaine action, responsable, échéance, motif de perte
  - **calculés** : coût direct = matériaux + main-d'œuvre + sous-traitance + autres ; marge brute = devis HT − coût direct ; marge % = marge brute / devis HT ; marge pondérée = marge brute × probabilité
- **visites_techniques** : lead_id ou chantier_id, date, réalisée par, conclusion (Devis / Étude complémentaire / Refus). Ses **lignes** (rubrique, point à contrôler, réponse ou mesure, photo, risque, action, responsable) suivent un **modèle de 23 points** :
  - Client : besoin exact, niveau de finition et exclusions
  - Client : budget annoncé et mode de décision
  - Planning : date de démarrage et date impérative de fin
  - Accès : stationnement, étage, ascenseur et horaires
  - Accès : zone de stockage et évacuation des gravats
  - Documents : plans, règlement, diagnostics et autorisations
  - Mesures : surfaces, hauteurs et métrés par pièce
  - Structure : murs porteurs, fissures et planchers
  - Électricité : tableau, puissance, réseau et conformité
  - Plomberie : arrivées, évacuations, pression et chauffe-eau
  - CVC : chauffage, climatisation et ventilation
  - Humidité : infiltrations, étanchéité et moisissures
  - Menuiseries : fenêtres, portes et dimensions
  - Finitions : sols, murs, plafonds et faïence
  - Cuisine : implantation, réseaux et équipements
  - Salles d'eau : étanchéité, réseaux et ventilation
  - Extérieurs : façade, toiture, terrasse, jardin ou piscine
  - Logistique : commandes longues et contraintes de livraison
  - Voisinage : nuisances, syndic et parties communes
  - Risques : inconnues nécessitant un sondage ou une réserve
  - Budget : coûts directs estimés par lot
  - Planning : durée estimée par lot et dépendances
  - Validation : documents manquants avant devis
- **devis** : ref, lead_id ou chantier_id, version, date, statut (Brouillon / Envoyé / Accepté / Refusé), taux de TVA, conditions de paiement, acompte %. **lignes_devis** : lot, désignation, quantité, unité, prix unitaire HT, coût unitaire (interne), total HT
- **bibliotheque_prix** : ouvrages types réutilisables, avec lot, unité, coût et prix de vente

### Chantiers
- **chantiers** : ref, nom, operation_id (nullable), client_id (nullable), adresse, coordonnées GPS, date de démarrage, date de fin prévue, date de fin réelle, budget des coûts, devis HT, responsable, équipe, statut (À préparer / Planifié / En cours / En pause / Réception / Réserves / Terminé)
  - **calculés** (vue) : dépensé, engagé, reste au budget = budget − dépensé − engagé, facturé TTC, encaissé, reste à encaisser, avancement prévu (selon les dates), avancement réel (moyenne des tâches pondérée par leur durée), écart, jours de retard
- **lots** : chantier_id, nom (Démolition, Gros œuvre, Plomberie, Électricité, Plâtrerie, Menuiserie, Carrelage, Peinture, Cuisine, Salle de bain, Extérieurs, Nettoyage…), ordre, budget
- **taches** : chantier_id, lot_id, titre, description, assigné à (profil ou sous-traitant), début, fin, dépend de (tache_id), statut (À faire / En cours / Bloquée / Terminée), % d'avancement, priorité
- **problemes** : chantier_id, tâche, gravité, description, photos, statut (Ouvert / En cours / Résolu), résolu le. Sert aussi aux réserves à la réception.
- **journal_chantier** : chantier_id, date, auteur, météo (optionnelle), personnes présentes, texte, photos. Il remplace le cahier de chantier.

### Sous-traitants
- **sous_traitants** : contact_id, métier(s), zone, assurance décennale reçue (booléen), date d'expiration de l'assurance, Kbis, base tarifaire, qualité (1 à 5), réactivité (1 à 5), disponibilité, statut (À qualifier / Validé / À éviter), notes

### Finances
- **depenses** : chantier_id ou operation_id, lot_id, fournisseur_id, date, libellé, montant HT, TVA, TTC, statut (Engagé / Payé), justificatif (media_id), proposée par (tout rôle, dans son périmètre), validation requise (si le montant dépasse le seuil), validée par (**une seule** personne de la direction, décision du 09/12/2026)
- **factures** : chantier_id, client_id, ref, type (Acompte / Situation / Solde), montant HT et TTC, émise le, échéance, statut
- **encaissements** : facture_id, date, montant, moyen de paiement

### Médias et documents
- **medias** : bucket path, miniature, type (photo, plan, PDF, autre), objet relié (polymorphe : opération, chantier, tâche, visite, problème, dépense), légende, pris le, auteur, GPS, tags (Avant / Pendant / Après)

### Pilotage
- **comptes_rendus** : profil, date, compteurs (appels, contacts utiles, biens reçus, analyses, visites, devis, relances, signatures), meilleure opportunité, blocages, priorités du lendemain (3 au maximum), texte libre
- **objectifs** : profil (ou équipe), période (date de début et date de fin), indicateur, cible. Le réalisé est calculé automatiquement à partir des données.
- **relances** : objet relié, date prévue, modèle (J+1, J+4, J+10 pour un devis ; J+3 pour une agence), statut, texte
- **modeles_messages** : nom, canal, texte avec variables `{prenom}`, `{ref}`, `{adresse}`
- **journal_activite** : audit de qui a modifié quoi et quand (via des triggers), affiché comme fil d'actualité

---

## 5. Règles de gestion (table `parametres`, modifiables, jamais codées en dur)

| Clé | Valeur | Effet |
|---|---|---|
| `immo_marge_min` | 15 % | Pastille rouge sur l'opération en dessous, et alerte |
| `immo_benefice_min` | 70 000 € | Alerte en dessous |
| `immo_duree_max_mois` | 12 | Alerte au-dessus |
| `immo_apport_max` | à définir | Alerte au-dessus |
| `immo_frais_notaire_pct` | 3 % du prix d'achat | Hypothèse par défaut : pré-remplit les frais de notaire, modifiable sur chaque opération |
| `immo_frais_vente_pct` | 3 % de la revente FAI | Hypothèse par défaut : pré-remplit les frais de vente, modifiable sur chaque opération |
| `immo_taux_credit_annuel` | à définir | Hypothèse par défaut du mini-calculateur de financement |
| `tva_taux` | 20 % | Taux utilisé pour la lecture « avec TVA » des opérations |
| `reno_marge_min` | 20 % | Alerte sur un devis en dessous ; l'envoi du devis exige une confirmation |
| `reno_delai_devis_h` | 72 | Compte à rebours sur le lead dès que la visite est faite ; alerte s'il est dépassé |
| `chantiers_simultanes_max` | 2 | Avertissement au passage d'un 3e chantier « En cours » |
| `seuil_validation_depense_ht` | 1 500 € | Une dépense proposée au-dessus reste « En attente » jusqu'à la validation de **la** direction (une seule validation) ; à 0 €, toutes les dépenses passent en validation |
| `acompte_min` | 30 % | Le démarrage d'un chantier est bloqué tant que l'acompte n'est pas encaissé (la direction peut forcer) |
| `assurance_alerte_jours` | 30 | Alerte quand l'assurance d'un sous-traitant arrive à expiration |

---

## 6. Automatisations (fonctions Postgres et triggers, ou cron Supabase)

1. Opération → « Acheté » : création du chantier `CH-xxx` (budget = travaux de l'opération, adresse copiée, lots par défaut) et lien réciproque.
2. Lead → « Signé » : création du chantier depuis le devis accepté (lots et budget repris des lignes de coût).
3. Création d'une opération : génération des 39 vérifications. Création d'une visite technique : génération des 23 points.
4. Devis « Envoyé » : création automatique des relances J+1, J+4 et J+10.
5. Chaque soir à 18 h : un brouillon de compte rendu prérempli avec l'activité du jour est créé pour chaque utilisateur actif.
6. Alertes recalculées en continu (vue `alertes`) : règles non respectées, échéances dépassées, tâches bloquées, assurances qui expirent, dépenses en attente, stockage presque plein.
7. Notifications dans l'application (cloche) ; les notifications push PWA viendront plus tard.
8. Mises à jour en temps réel (Supabase Realtime) : quand quelqu'un propose une dépense, ajoute une photo ou signale un problème, les écrans des personnes concernées se mettent à jour sans recharger.

---

## 7. Écrans

### 7.1 Navigation
- **Desktop** : barre latérale (Tableau de bord, Immobilier, Rénovation, Chantiers, Contacts, Sous-traitants, Finances, Comptes rendus, Paramètres) + recherche globale `Ctrl+K` sur les références, adresses et contacts.
- **Mobile** : barre d'onglets en bas (Accueil, Chantiers, + Ajouter, Tâches, Moi). Le bouton central « + » ouvre : Photo, Note, Problème, Dépense, Appel ou contact.

### 7.2 Tableau de bord (un par rôle)
- **Direction** :
  - cartes de chiffres clés : opérations actives, marge potentielle totale, capital engagé, pipeline de devis HT, marge pondérée, chantiers en cours, budget consommé, reste à encaisser ;
  - liste des alertes (cliquables) ;
  - carte des opérations et des chantiers ;
  - avancement de chaque chantier (prévu et réel) ;
  - objectifs face au réalisé du mois ;
  - dernières photos (mur de photos) ;
  - fil d'activité de l'équipe ;
  - dépenses à valider.
- **Développement** : relances du jour, agences à appeler, leads par étape, objectifs du jour et du mois (barres de progression), bouton « Mon compte rendu ».
- **Exécution** : mes chantiers du jour (adresse avec lien GPS), mes tâches, bouton photo géant, problèmes ouverts.

### 7.3 Immobilier
- Pipeline kanban par statut (glisser-déposer) + vue tableau filtrable et exportable en CSV.
- Fiche opération, en onglets :
  - Synthèse : calculateur en direct, curseurs sur l'offre et la revente, pastilles vertes ou rouges selon les règles ;
  - Scénarios ;
  - Vérifications (barre de progression) ;
  - Documents et photos ;
  - Chantier lié ;
  - Contacts ;
  - Historique.
- Bouton « Dossier bancaire PDF » : synthèse, chiffres, photos et vérifications.

### 7.4 Rénovation
- Pipeline des leads en kanban, avec marge pondérée totale en en-tête.
- Visite technique **en mode mobile** : une rubrique par écran, photo pour chaque point, saisie vocale possible (dictée native du clavier).
- Éditeur de devis : lots, lignes, bibliothèque de prix, marge en direct, export PDF à notre en-tête.

### 7.5 Chantiers
- Liste et carte.
- Fiche chantier, en onglets :
  - Vue d'ensemble : budget, dépensé, engagé, reste ; facturé, encaissé ; avancement ; retard ;
  - Planning : Gantt par lot, dépendances ;
  - Tâches : vue kanban ;
  - Photos : galerie filtrable par lot, par date et par étiquette Avant / Pendant / Après, avec comparateur avant / après ;
  - Journal ;
  - Problèmes et réserves ;
  - Dépenses ;
  - Factures ;
  - Documents et plans.
- Bouton « Rapport de chantier PDF » (hebdomadaire) : avancement, photos de la semaine, problèmes, budget.

### 7.6 Contacts, sous-traitants, finances, comptes rendus, paramètres
- **Contacts** : fiche unique avec tout l'historique (interactions, opérations, chantiers, devis).
- **Sous-traitants** : tableau noté, filtre par métier et disponibilité, alerte sur les assurances.
- **Finances** : dépenses en attente de validation, factures, encaissements, trésorerie des chantiers.
- **Comptes rendus** : formulaire du soir et historique ; la direction voit ceux de toute l'équipe.
- **Paramètres** : règles, utilisateurs et invitations, modèles de messages, villes, lots par défaut, jauge de stockage.

### 7.7 Design
- Ergonomie inspirée de `docs/fusion.md`. Interface sobre et professionnelle, mode clair et mode sombre.
- Chiffres en `font-variant-numeric: tabular-nums`, montants au format `1 234 567 €`, dates au format `09/12/2026`.
- Zones tactiles d'au moins 44 px. Toute action terrain doit se faire en **2 clics au maximum**.
- États vides avec un appel à l'action, squelettes de chargement, retours visuels (toasts) en français.

---

## 8. Serveur MCP (pour interroger la base avec Claude)

Dans `mcp/`, crée un serveur MCP en TypeScript (`@modelcontextprotocol/sdk`) qui se connecte à Supabase avec une clé en lecture seule par défaut. Il expose les outils suivants :
- `lister_operations(statut?, ville?)`
- `fiche_operation(ref)`
- `lister_chantiers(statut?)`
- `etat_chantier(ref)` : budget, avancement, retard, problèmes, dernières photos
- `alertes()`
- `pipeline_renovation()`
- `rechercher_contact(texte)`
- `resume_semaine()` : activité de la semaine et indicateurs face aux objectifs
- en écriture, protégée par une variable d'environnement : `ajouter_note(objet, texte)`, `creer_tache(chantier, titre, assigne, echeance)`

Documente dans le README comment l'ajouter à Claude Desktop et à Claude Code.

---

## 9. Données de démonstration

Script `supabase/seed.sql` avec des données **fictives** (personnes et sociétés inventées) :
- 4 utilisateurs, un par rôle ;
- 15 opérations réparties sur tous les statuts, dont 2 sous la marge minimale ;
- 20 agences ;
- 12 leads de rénovation ;
- 3 chantiers (un en avance, un en retard, un en dépassement de budget) ;
- 10 sous-traitants, dont un avec une assurance qui expire ;
- des dépenses, dont une en attente de validation ;
- des photos de remplacement ;
- 2 semaines de comptes rendus.

Le tableau de bord doit être spectaculaire dès le premier lancement.

---

## 10. Plan de livraison

| Phase | Contenu | Critère « terminé » |
|---|---|---|
| **0** | Étude des outils de référence et fusion (section 1) | J'ai validé `docs/fusion.md` |
| **1** | Socle : projet, Supabase, authentification, rôles, RLS, mise en page, navigation desktop et mobile, paramètres, données de démonstration | Je me connecte avec chacun des 4 rôles et je vois des menus différents |
| **2** | Immobilier : opérations, calculateur, kanban, vérifications, scénarios, contacts, agences | Je crée une opération et la marge se calcule en direct |
| **3** | Chantiers : chantiers, lots, tâches, Gantt, photos mobiles (compression et hors-ligne), journal, problèmes | Depuis mon téléphone, j'ajoute une photo en 2 clics, et elle apparaît sur le tableau de bord de la direction |
| **4** | Rénovation et finances : leads, visite technique, devis et PDF, dépenses avec validation, factures, encaissements | Une dépense de 2 000 € HT proposée depuis un téléphone attend la validation de la direction et apparaît aussitôt sur son écran |
| **5** | Pilotage : tableaux de bord par rôle, alertes, automatisations, relances, comptes rendus, objectifs, rapports PDF | Toutes les règles de la section 5 déclenchent une alerte |
| **6** | Serveur MCP, export CSV, déploiement sur Cloudflare, tâche planifiée qui empêche la pause, README | L'application est accessible par lien depuis un téléphone, et Claude répond à « état du chantier CH-002 » |

À la fin de **chaque** phase :
1. lancer les tests (Vitest + Playwright, en mobile 390 px et en desktop) ;
2. vérifier chaque nouvel écran en capture d'écran, en mobile et en desktop ;
3. faire un commit git clair ;
4. m'écrire un résumé en français simple : ce qui marche, comment le tester, ce qui reste ;
5. attendre mon « go » avant la phase suivante.

---

## 11. Règles de travail

- Migrations SQL versionnées dans `supabase/migrations/` ; développement local avec `supabase start` si Docker est disponible.
- Tests unitaires obligatoires sur tous les calculs financiers (sections 4 et 5).
- Accessibilité : labels, contraste, navigation au clavier.
- Données personnelles : export et suppression d'un contact possibles (RGPD), sauvegarde exportable en JSON depuis Paramètres.
- Si une décision métier n'est pas couverte ici, propose une option par défaut raisonnable, note-la dans `docs/decisions.md` et continue. Ne t'arrête que pour les décisions irréversibles.
