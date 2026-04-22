# Wealth Management Platform

Base de conception pour une plateforme patrimoniale credible, tracable et explicable, pensee pour :

- des particuliers exigeants
- une extension future vers des CGP, courtiers, fiscalistes et reseaux immobiliers
- un assistant patrimonial conversationnel securise

## Principes non negociables

1. Toute recommandation doit etre justifiable.
2. Tout calcul doit etre tracable, versionne et recalculable.
3. Les donnees declaratives, calculees, externes et recommandees doivent etre separees.
4. Un bilan n'est jamais ecrase : il est historise.
5. Le scoring doit etre transparent jusque dans ses composantes.
6. Le conversationnel ne doit pas contourner les moteurs deterministes.

## Choix d'architecture recommandes

- Demarrer en monolithe modulaire pour accelerer la mise sur le marche sans sacrifier les frontieres de domaine.
- Garder une couche de persistance abstraite : SQLite pour le developpement local et le MVP executable, PostgreSQL comme cible de production.
- Ajouter une file de traitement asynchrone pour les recalculs, simulations, connecteurs externes et workflows conversationnels.
- Garder un moteur de regles et un moteur de simulation separes du LLM.
- Construire l'assistant conversationnel comme une couche d'orchestration au-dessus du profil, des calculs, des regles, des simulations et d'une base documentaire versionnee.

## Arborescence posee dans ce depot

```text
.
|-- apps/
|   |-- api/
|   `-- web/
|-- README.md
|-- config/
|   `-- rules/
|       |-- recommendations.example.yaml
|       `-- score_models.example.yaml
|-- db/
|   |-- 0001_foundations.sql
|   `-- sqlite/
|       `-- migrations/
|-- docs/
|   |-- adr/
|   |-- architecture-cible.md
|   |-- assistant-patrimonial-conversationnel.md
|   |-- product/
|   |-- roadmap-mvp.md
|   `-- modele-de-donnees-et-tracabilite.md
|-- packages/
|   |-- calculation-engine/
|   |-- domain/
|   |-- rules-engine/
|   |-- simulation-engine/
|   |-- scoring-engine/
|   `-- shared-kernel/
|-- scripts/
|-- tests/
`-- knowledge/
    `-- catalog.example.yaml
```

## Ce que couvrent les fichiers

- `docs/architecture-cible.md` : architecture cible, domaines, flux et principes d'evolution.
- `docs/modele-de-donnees-et-tracabilite.md` : separation des donnees, historique des bilans, scoring, recommandations et recalcul.
- `docs/assistant-patrimonial-conversationnel.md` : architecture de l'assistant, garde-fous, RAG et structure de reponse.
- `docs/roadmap-mvp.md` : milestones, perimetre MVP et organisation incremental du developpement.
- `docs/adr/0001-milestone-1-bootstrap.md` : hypotheses techniques retenues pour demarrer sans bloquer l'implementation.
- `docs/adr/0002-persistence-adapter.md` : contrat de persistance pour garder SQLite localement et migrer proprement vers PostgreSQL.
- `docs/product/bilan-v1-slice.md` : contrat metier du premier moteur de bilan, indicateurs et snapshot.
- `docs/product/action-plan-v1.md` : logique de generation et de priorisation du plan d'action personnalise v1.
- `docs/product/global-overview-v1.md` : score global, positionnement, projection et opportunites detectees du bilan v1.
- `docs/product/onboarding-wizard-v1.md` : structure du parcours guide, champs, aides contextuelles et generation automatique du bilan.
- `docs/product/scoring-recommendations-v1.md` : definition du scoring transparent et des recommandations deterministes v1.
- `docs/product/simulations-v1.md` : scenarios MVP, hypotheses et restitution attendue pour les simulations.
- `docs/product/simulation-ui-v1.md` : sections UI, niveau de detail et limites du front simulations v1.
- `docs/product/trajectory-comparison-v1.md` : comparaison pedagogique entre trajectoire inertielle et trajectoire avec mise en oeuvre du plan d'action.
- `docs/deployment-railway.md` : architecture de deploiement retenue, variables d'environnement et pas a pas Railway.
- `db/0001_foundations.sql` : schema PostgreSQL initial pour rendre la conception concretable.
- `db/postgres/migrations/001_mvp_runtime_schema.sql` : schema PostgreSQL executable pour la mise en ligne du MVP.
- `db/sqlite/migrations/001_milestone1_bootstrap.sql` : schema executable localement pour le Milestone 1.
- `db/sqlite/migrations/002_bilan_engine_v1.sql` : persistance du moteur de calcul et des snapshots de bilan v1.
- `db/sqlite/migrations/003_scoring_and_recommendations_v1.sql` : persistance separee des scores et recommandations du MVP.
- `db/sqlite/migrations/004_simulations_v1.sql` : persistance rejouable des simulations du MVP.
- `config/rules/*.yaml` : exemples de modeles de score et de recommandations explicables.
- `config/simulations/scenario-catalog.js` : catalogue des scenarios disponibles.
- `config/scoring/score-models.js` : modeles de score actifs pour le MVP.
- `config/rules/recommendation-rules.js` : regles de recommandation actives pour le MVP.
- `knowledge/catalog.example.yaml` : exemple de catalogue de base de connaissances versionnee pour le RAG.

## Milestone 1 - bootstrap runnable

Hypothese de travail :

- PostgreSQL reste la cible d'architecture du produit.
- SQLite est utilise localement au Milestone 1 pour disposer d'une base executable sans dependances externes.
- Le choix du driver de persistance passe par `WEALTH_DATABASE_DRIVER`, ce qui laisse les services metier stables quand on branchera PostgreSQL en production.
- Le premier noyau de domaine couvre le foyer, l'utilisateur proprietaire et le profil declaratif versionne.

Commandes utiles :

```bash
npm install
npm run migrate
npm start
npm run test
npm run lint
```

Variables d'environnement utiles :

- `WEALTH_DATABASE_DRIVER=sqlite` pour le runtime local actuel.
- `WEALTH_DATABASE_FILE=./data/wealth-mvp.sqlite` pour le fichier SQLite local.
- `WEALTH_DATABASE_URL=` pour brancher PostgreSQL en production.
- `WEALTH_DATABASE_SSL=disable|require|auto` pour la politique SSL PostgreSQL.
- `WEALTH_PROTECT_ADMIN_ENDPOINTS=true` pour bloquer les endpoints de bootstrap manuel en public.
- `WEALTH_ADMIN_TOKEN=` pour garder un acces operateur aux endpoints proteges.
- `WEALTH_BOOTSTRAP_DEMO=true` pour creer automatiquement un foyer de demonstration.

Endpoints disponibles :

- `GET /health`
- `GET /api/v1/info`
- `GET /api/v1/demo-household`
- `POST /api/v1/onboarding/intake`
- `POST /api/v1/households`
- `GET /api/v1/households/:householdId`
- `GET /api/v1/households/:householdId/current-profile`
- `GET /api/v1/households/:householdId/profile-versions`
- `POST /api/v1/households/:householdId/profile-versions`
- `GET /api/v1/households/:householdId/bilans`
- `GET /api/v1/households/:householdId/bilans/latest`
- `POST /api/v1/households/:householdId/bilans`
- `GET /api/v1/households/:householdId/simulations`
- `GET /api/v1/households/:householdId/simulations/:simulationId`
- `POST /api/v1/households/:householdId/simulations`
- `GET /api/v1/households/:householdId/action-plan`

Interface web :

- `GET /` : parcours guide principal de saisie du profil, generation du bilan, lecture du plan d'action et creation des simulations v1

## Mise en ligne rapide

Architecture retenue : **Railway + PostgreSQL**, sans separer le front et le back a ce stade.

Pourquoi :

- l'application sert deja l'UI et l'API depuis le meme processus Node
- Railway fournit une URL publique et une base PostgreSQL geree sans configuration lourde
- cela permet une mise en ligne rapide et credible pour la demonstration produit

Fichiers de production ajoutes :

- `railway.toml`
- `.env.production.example`
- `db/postgres/migrations/001_mvp_runtime_schema.sql`
- `docs/deployment-railway.md`

Parcours conseille :

1. `npm install`
2. `npm run check`
3. pousser le depot sur GitHub
4. connecter le repo a Railway
5. ajouter un service PostgreSQL Railway
6. definir les variables d'environnement de `docs/deployment-railway.md`
7. ouvrir l'URL publique et cliquer sur `Ouvrir la demo`

## Prochaines etapes recommandees

1. Valider les objets metier prioritaires du premier bilan patrimonial.
2. Affiner le profil declaratif si certains postes doivent devenir plus granulaires.
3. Etendre le bilan v1 vers un scoring transparent et un moteur de recommandations.
4. Ajouter les premieres simulations comparatives.
5. Brancher ensuite l'assistant conversationnel sur ces briques deterministes.
