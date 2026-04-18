# Modele de donnees et tracabilite

## Separation stricte des natures de donnees

La plateforme doit maintenir quatre familles de donnees bien distinctes :

1. Donnees declaratives
   Ce que l'utilisateur, un conseiller ou un import declare.
2. Donnees calculees
   Ce que le moteur derive a partir des donnees declaratives et externes.
3. Donnees externes
   Ce que des API, baremes ou referentiels fournissent a un instant donne.
4. Recommandations
   Ce que le moteur de regles et de simulation propose a partir des faits disponibles.

Cette separation est essentielle pour :

- prouver d'ou vient une conclusion
- recalculer correctement un bilan
- expliquer ce qui est stable et ce qui depend d'un contexte externe
- eviter qu'un LLM ne melange un fait source et une interpretation

## Un bilan n'est pas un formulaire

Un bilan patrimonial doit etre modele comme un assemblage versionne :

- `profile_version`
- `external_data_snapshot`
- `calculation_run`
- `score_results`
- `recommendation_run`
- `bilan_snapshot`

Un bilan reste consultable meme si les donnees sources evoluent ensuite.

## Objets metier fondamentaux

### Profil declaratif

Contient notamment :

- composition du foyer
- situation maritale et fiscale
- revenus et regularite
- charges fixes et variables
- credits et passifs
- actifs immobiliers, financiers, de diversification
- objectifs de vie et horizon
- tolerance au risque

Chaque modification cree une nouvelle version immutable.

### Snapshot externe

Contient notamment :

- source
- date de collecte
- perimetre
- date de peremption
- charge utile brute
- donnees normalisees

Exemples :

- taux de credit
- rendement sans risque de reference
- fiscalite applicable
- donnees de marche immo ou produits

### Execution de calcul

Contient :

- version du moteur
- version des formules
- version du jeu de regles
- hash des entrees
- liste des dependances
- journaux techniques

Chaque metrique calculee doit conserver :

- sa formule ou son identifiant de formule
- ses entrees source
- ses valeurs intermediaires si necessaire
- son unite
- son explication courte

### Score

Un score transparent doit exposer :

- son modele
- sa version
- ses facteurs
- le poids de chaque facteur
- la valeur brute du facteur
- la normalisation appliquee
- la contribution finale

Le score n'est jamais un simple nombre sans decomposition.

### Recommandation

Une recommandation doit stocker :

- la regle ou strategie qui l'a produite
- les faits observes
- les metriques mobilisees
- les hypotheses eventuelles
- le texte de justification
- la priorite
- les risques, limites et points de vigilance

## Trajectoire de recalcul

Lorsqu'un parametre change, la plateforme ne doit pas refaire aveuglement tous les calculs. Elle doit :

1. creer une nouvelle version declarative
2. identifier les noeuds de calcul impactes via un graphe de dependances
3. recalculer uniquement les metriques necessaires
4. rejouer les scores impactes
5. rejouer les recommandations impactees
6. produire un nouveau snapshot de bilan
7. conserver le lien de comparaison avec le bilan precedent

## Historisation utile, pas cosmetique

L'historisation doit permettre :

- de revoir un bilan a la date X
- de comparer deux bilans
- d'expliquer pourquoi une recommandation a change
- de rerun un calcul avec une nouvelle version de moteur ou de bareme
- de verifier quel jeu de donnees externes a ete utilise

## Strategie de versionnage recommandee

Versionner au minimum :

- le schema de profil
- les formules de calcul
- les modeles de scoring
- les regles de recommandation
- les snapshots externes
- les documents de connaissance
- les prompts et politiques conversationnelles critiques

## Journal d'explicabilite

Pour qu'une reponse soit defendable face a un particulier ou a un professionnel, chaque recommandation et chaque reponse conversationnelle doit pouvoir remonter a un journal lisible :

- ce que nous savons
- ce que nous avons calcule
- quelles regles ont ete appliquees
- quelles sources externes ont ete consultees
- quelles hypotheses ont ete retenues
- ce qui manque pour etre plus affirmatif

## Donnees sensibles et gouvernance

Le modele doit aussi prevoir :

- consentement par source et par usage
- masquage des donnees sensibles
- conservation minimale
- audit d'acces
- distinction entre usage client final et usage professionnel

Le besoin de securite est natif, pas accessoire.
