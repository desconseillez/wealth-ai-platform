# Roadmap produit et technique

## Vision de delivery

Le produit doit etre construit par couches metier stables, dans cet ordre :

1. socle technique et contrats de domaine
2. donnees declaratives versionnees
3. moteur de calcul et snapshots de bilan
4. scoring explicable et recommandations
5. simulations rejouables
6. experience utilisateur MVP
7. assistant conversationnel v0 branche sur les briques deterministes
8. extensions post-MVP pour donnees externes, RAG avance et espace pro

L'objectif est d'eviter deux erreurs classiques :

- construire une belle interface avant d'avoir une verite metier fiable
- brancher un assistant IA avant d'avoir des calculs, regles et traces exploitables

## Milestones

### Milestone 0 - Cadrage et architecture de reference

Objectif :
Aligner produit, metier et technique sur un modele de donnees, des invariants et un perimetre MVP clairs.

Livrables :

- architecture cible
- modele de donnees et de tracabilite
- schema SQL de fondation
- exemples de modeles de score
- exemples de regles de recommandation
- catalogue initial de base de connaissances versionnee
- presente roadmap

Criteres de validation :

- les familles de donnees sont clairement separees : declaratif, calcule, externe, recommandation
- le bilan est defini comme un snapshot historise et non comme un simple etat courant
- le recalcul cible et la tracabilite sont explicitement prevus
- le perimetre MVP est valide

Statut :
Realise

### Milestone 1 - Socle applicatif exploitable

Objectif :
Mettre en place un socle applicatif propre, runnable, teste et pret a accueillir les domaines metier.

Livrables :

- structure de projet cible
- application API
- application Web
- configuration d'environnement
- systeme de migrations
- outillage qualite : lint, format, tests, CI
- healthcheck, logging et observabilite minimale

Criteres de validation :

- le projet se lance localement avec une seule procedure documentee
- la base peut etre creee puis migree proprement
- un pipeline CI execute au minimum lint + tests unitaires + migrations
- les conventions de modules et de dossiers sont posees

### Milestone 2 - Profil patrimonial versionne

Objectif :
Permettre la creation et la modification d'un profil patrimonial versionne, historise et auditable.

Livrables :

- gestion du foyer et de l'utilisateur
- modele de profil declaratif
- versionnement des modifications
- journal de changement
- API CRUD de profil
- ecrans de saisie MVP

Criteres de validation :

- toute modification cree une nouvelle version de profil
- l'etat courant et l'historique sont consultables
- chaque version conserve son auteur, sa date et sa raison de changement
- les donnees minimales requises pour produire un premier bilan sont couvertes

### Milestone 3 - Bilan et moteur de calcul v1

Objectif :
Produire un premier bilan patrimonial fiable, recalculable et explicable.

Livrables :

- moteur de calcul versionne
- definitions de metriques prioritaires
- execution de calcul tracee
- stockage des resultats et de leur lineage
- creation d'un snapshot de bilan
- vue de synthese du bilan

Criteres de validation :

- un profil complet genere un bilan sans intervention manuelle
- les metriques essentielles sont explicables par formule ou par regle de calcul
- un changement de parametre declenche un nouveau calcul et un nouveau snapshot
- l'ancien bilan reste consultable

### Milestone 4 - Scoring transparent et recommandations v1

Objectif :
Transformer les calculs en diagnostics actionnables et defendables.

Livrables :

- moteur de scoring
- decomposition des scores par facteur
- moteur de regles
- recommandations prioritaires avec justifications
- vue utilisateur des preuves et facteurs de score

Criteres de validation :

- chaque score expose ses composantes, poids et contributions
- chaque recommandation est reliee a une regle, des metriques et des hypotheses
- le systeme produit au moins un ensemble de recommandations utiles sur un cas standard
- les recommandations changent de facon coherente si les donnees changent

### Milestone 5 - Simulations v1

Objectif :
Permettre a l'utilisateur de comparer des scenarios patrimoniaux simples mais a forte valeur.

Livrables :

- moteur de simulation rejouable
- stockage des hypotheses de scenario
- comparaison scenario vs bilan de base
- interface de lecture des ecarts

Criteres de validation :

- un scenario peut etre rejoue a l'identique
- les hypotheses utilisees sont visibles
- la comparaison au bilan de base est lisible et tracee
- au moins deux cas d'usage sont couverts

### Milestone 6 - Experience MVP particulier

Objectif :
Rendre le produit exploitable par un particulier exigeant, de bout en bout.

Livrables :

- parcours de creation de profil
- tableau de bord de bilan
- vue historique des bilans
- vue recommandations
- vue score et details
- vue simulations

Criteres de validation :

- un utilisateur peut aller de la saisie initiale a un bilan interpretable sans aide humaine
- il comprend ce qui vient de ses donnees, des calculs et des recommandations
- il peut comparer au moins deux bilans dans le temps
- l'experience est utilisable sur desktop et mobile

### Milestone 7 - Assistant patrimonial conversationnel v0

Objectif :
Ajouter un assistant conversationnel utile, limite, securise et justifie.

Livrables :

- orchestrateur conversationnel
- outillage de recuperation du profil, du bilan, des scores, des recommandations et des scenarios
- contrat de reponse structuree
- garde-fous de generation
- journalisation des sources et appels outils
- base documentaire initiale branchee en RAG simple

Criteres de validation :

- l'assistant repond a des questions cibles a partir du profil reel
- chaque reponse cite les donnees, calculs, regles ou documents utilises
- l'assistant ne produit pas de conseil non justifie quand des donnees manquent
- les reponses sont coherentes avec le bilan courant et les simulations disponibles

### Milestone 8 - Post-MVP : industrialisation et ouverture pro

Objectif :
Etendre le produit vers les donnees externes dynamiques, le RAG avance et les usages professionnels.

Livrables :

- connecteurs API externes
- snapshots externes dates et monitorage de fraicheur
- base documentaire versionnee plus riche
- RAG avec gouvernance documentaire
- gestion des roles pro
- audit d'acces renforce
- espaces CGP / courtier / fiscaliste

Criteres de validation :

- les donnees externes peuvent etre integrees sans casser la tracabilite
- les droits d'acces sont differencies selon les profils d'usage
- l'assistant peut exploiter des sources documentaires versionnees et fraiches
- la plateforme reste coherente entre usage particulier et usage professionnel

## Organisation du projet pour un developpement incremental propre

### Principes d'organisation

1. Un monolithe modulaire au debut, avec des domaines explicites.
2. Les moteurs de calcul, regles, simulation et conversation restent separes.
3. La base documentaire et les configurations metier vivent en dehors du code applicatif autant que possible.
4. Chaque increment doit produire une valeur visible sans casser les contrats precedents.

### Structure cible du depot

```text
.
|-- apps/
|   |-- api/
|   `-- web/
|-- packages/
|   |-- domain/
|   |-- calculation-engine/
|   |-- scoring-engine/
|   |-- rules-engine/
|   |-- simulation-engine/
|   |-- assistant-orchestrator/
|   `-- shared-kernel/
|-- db/
|   |-- migrations/
|   `-- seeds/
|-- config/
|   |-- rules/
|   |-- scores/
|   `-- feature-flags/
|-- knowledge/
|   |-- catalog/
|   `-- documents/
|-- docs/
|   |-- adr/
|   `-- product/
|-- tests/
|   |-- unit/
|   |-- integration/
|   `-- e2e/
`-- scripts/
```

### Ordre de construction recommande

1. `apps/api` + `db/migrations`
2. `packages/domain`
3. `packages/calculation-engine`
4. `packages/scoring-engine` + `packages/rules-engine`
5. `apps/web`
6. `packages/simulation-engine`
7. `packages/assistant-orchestrator`
8. connecteurs externes et enrichissements RAG

### Regles de delivery

- une migration par changement de modele persistant
- une suite de tests unitaires par moteur
- une suite de tests d'integration par cas metier
- une validation e2e sur les parcours MVP critiques
- aucun usage du LLM pour contourner une logique metier non encore implementee

## Perimetre du MVP

### Ce que le MVP doit absolument couvrir

Le MVP doit permettre a un particulier de :

1. creer son profil patrimonial
2. generer un premier bilan patrimonial historise
3. comprendre les indicateurs cle et les scores associes
4. lire des recommandations explicables
5. relancer un calcul apres modification d'un parametre
6. comparer au moins un nouveau bilan au precedent
7. lancer quelques simulations prioritaires
8. poser quelques questions conversationnelles sur la base de son bilan reel

### Metriques MVP prioritaires

- patrimoine net
- revenus mensuels
- charges mensuelles
- reste a vivre
- taux d'endettement
- capacite d'epargne
- epargne de precaution en mois
- allocation patrimoniale par grande classe d'actifs
- score de capacite d'endettement
- score de preparation a l'investissement

### Recommandations MVP prioritaires

- amelioration de la capacite d'endettement
- priorisation d'une epargne de securite
- arbitrage simple entre remboursement anticipe et investissement
- orientation simple PEA vs assurance-vie
- alerte sur desequilibre budgetaire ou concentration patrimoniale

### Simulations MVP prioritaires

- impact d'une reduction de charges sur la capacite d'endettement
- remboursement anticipe partiel vs investissement regulier
- alimentation PEA vs assurance-vie sur un horizon simple

### Assistant conversationnel MVP

Le mode conversationnel du MVP doit etre volontairement cadre :

- base sur le profil et le dernier bilan
- capable de repondre aux questions les plus frequentes du produit
- appuye sur les calculs, scores, regles et simulations disponibles
- capable de dire clairement ce qu'il ne sait pas
- capable de citer ses sources internes

### Hors perimetre MVP

- espace professionnel multi-entites
- connecteurs bancaires et agreagation temps reel
- moteur fiscal complet
- comparateurs produits avances
- RAG documentaire massif multi-sources
- workflows complexes de validation conseiller
- allocation automatisee tres fine multi-enveloppes
- couverture exhaustive de tous les cas immobiliers et societaires

### Definition d'un MVP exploitable

Le MVP sera considere comme exploitable si un particulier exigeant peut :

- saisir son profil sans blocage majeur
- obtenir un bilan credible et comprehensible
- verifier d'ou viennent les chiffres
- voir pourquoi une recommandation existe
- modifier une hypothese et observer l'impact
- obtenir une reponse conversationnelle utile et justifiee sur quelques questions centrales

### Priorite de demarrage implementation

Si ce plan est valide, l'implementation doit commencer par ce sous-ensemble :

1. socle applicatif
2. profil versionne
3. bilan et moteur de calcul v1
4. scoring et recommandations v1

L'assistant conversationnel MVP doit arriver apres l'existence d'un premier bilan fiable.
