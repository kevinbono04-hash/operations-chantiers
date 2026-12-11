# Reprendre le travail dans une nouvelle session

À lire en premier par Claude au début d'une session (avec CLAUDE.md, docs/decisions.md et docs/phase7.md).

## Démarrer en local
```bash
npm install && (cd mcp && npm install)
# Docker : lancer dockerd s'il ne tourne pas, attendre `docker info`
npx supabase start          # relancer une fois si besoin
npm run dev                 # http://localhost:3000, comptes fictifs *@example.com / demo-2026
```

## Tester
- Petite retouche : seulement les tests concernés (`npx playwright test <fichier> --trace off --reporter=line`).
- Avant une mise en ligne : `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run test:rls`, `npm run test:mcp`, `npx playwright test --trace off`.
- Le premier `connexion.setup` sur un serveur froid peut expirer : relancer.

## Mettre en ligne (démo)
- Site : https://operations-chantiers.gd-913a2d.workers.dev (Cloudflare Workers, projet Supabase `jegxcufhpysqqekhvavv`).
- Les accès Cloudflare et Supabase sont des « Network secrets » de l'environnement cloud « operations-chantiers » (api.cloudflare.com et api.supabase.com), injectés par le proxy : aucune clé à demander. Le jeton Cloudflare expire le 10/03/2027 : en recréer un (modèle « Modifier Cloudflare Workers ») avant cette date.
- Hôtes autorisés dans cet environnement : api.supabase.com, api.cloudflare.com, jegxcufhpysqqekhvavv.supabase.co, operations-chantiers.gd-913a2d.workers.dev.
- Clé publique Supabase : API de gestion `GET https://api.supabase.com/v1/projects/jegxcufhpysqqekhvavv/api-keys`.
- SQL en ligne : `POST https://api.supabase.com/v1/projects/jegxcufhpysqqekhvavv/database/query` ; après une migration, l'enregistrer dans `supabase_migrations.schema_migrations`.
- Déploiement : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `CLOUDFLARE_API_TOKEN=proxy-injected`, `CLOUDFLARE_ACCOUNT_ID`, puis `npm run deploy`.
- Le mot de passe des comptes de démo en ligne n'est jamais écrit dans le dépôt : le demander n'est pas nécessaire pour déployer.

## Règles de travail
- Utilisateur non développeur : expliquer simplement, en français ; décider des détails techniques.
- Pas de captures envoyées ni lues ; réponses courtes.
- Commits en français sur `main`, poussés après validation des tests.
- Ne jamais supprimer de lignes de `journal_activite` en ligne.
- Offre gratuite Supabase : emails par défaut non modifiables (voir D-068).

## Phase 7 (groupe et associés)
- 7a à 7f terminées et en ligne le 10/12/2026 (migrations 18 à 23 appliquées, plus les exemples fictifs des sections 12 à 16 du seed). Reste 7g : les vraies données du questionnaire, saisies en ligne uniquement (D-074).
- Plan : `docs/phase7.md` (étapes 7a à 7g). Questionnaire de démarrage, rempli par les associés : https://claude.ai/artifact/X7tNXna79Lp9xryq6qk4nr (réécrit le 10/12/2026 d'après 7a à 7f et D-096 ; parties 13 « avis sur l'application » et 14 « optimisation » ajoutées)
- Sites de l'associé dont on reprend les catégories : https://gestion-chantiers-cargnoni-2026.goldenmandrill17.chatgpt.site et https://pilotage-immobilier-cargnoni-2026.goldenmandrill17.chatgpt.site
- L'environnement cloud « operations-chantiers » autorise ces deux sites. Pour déployer, il faudra peut-être y ajouter les adresses de Supabase et de Cloudflare.
