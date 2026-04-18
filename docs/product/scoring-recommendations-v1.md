# Slice metier - Scoring et recommandations v1

## Objectif

Completer le premier bilan patrimonial avec :

- des scores transparents et decomposes
- des recommandations deterministes et justifiees
- une persistance separee des metriques de calcul

Le but est de transformer le constat en diagnostic actionnable, sans faire porter cette logique au conversationnel.

## Scores MVP retenus

### 1. Capacite d'endettement

Score sur 100 qui mesure la marge du foyer pour absorber une nouvelle mensualite.

Facteurs :

- taux d'endettement
- reste a vivre
- stabilite des revenus
- capacite d'epargne mensuelle

Sorties attendues :

- valeur globale
- bande de lecture
- decomposition par facteur
- contribution ponderee de chaque facteur

### 2. Preparation a l'investissement

Score sur 100 qui mesure si le foyer peut envisager un investissement sans fragiliser son equilibre de court terme.

Facteurs :

- reserve de securite
- surplus mensuel investissable
- clarte des objectifs
- coherence entre profil de risque et patrimoine actuel

## Recommandations MVP retenues

Le moteur v1 reste volontairement limite a quelques cas a forte valeur :

- prioriser l'epargne de securite
- redonner de la marge au budget
- ameliorer la capacite d'endettement
- comparer PEA et assurance-vie
- surveiller la concentration patrimoniale

## Structure des donnees

Les familles restent separees :

- `metric_results` : mesures calculees
- `score_results` : scores agreges et decomposition des facteurs
- `recommendation_results` : recommandations declenchees, preuves et actions

Le snapshot de bilan continue de jouer le role d'objet de lecture consolide, mais les donnees sources restent tracees dans des tables distinctes.

## Hypotheses MVP

1. Les scores sont des outils de diagnostic interne et non une notation bancaire ou reglementaire.
2. Les recommandations reposent sur des regles deterministes, pas sur des generations libres.
3. Les facteurs derives restent simples et lisibles a ce stade.
4. Les arbitrages complexes, fiscaux ou produits restent hors perimetre du v1.
