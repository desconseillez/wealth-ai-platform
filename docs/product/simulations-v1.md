# Slice metier - Simulations v1

## Objectif

Permettre a l'utilisateur de comparer quelques scenarios simples mais utiles, a partir de son dernier bilan de reference.

Le moteur v1 doit rester :

- deterministe
- rejouable
- lisible pour l'interface
- coherent avec les metriques, scores et recommandations existants

## Scenarios couverts

1. Reduction de charges
2. Remboursement anticipe versus investissement
3. PEA versus assurance-vie

## Entrees

### Reduction de charges

- poste de charge cible
- reduction mensuelle souhaitee

### Remboursement anticipe versus investissement

- capital disponible
- horizon d'analyse
- dette cible optionnelle
- rendement attendu cote investissement

### PEA versus assurance-vie

- versement initial
- effort mensuel
- horizon d'investissement
- rendements annuels optionnels

## Sorties

Chaque simulation retourne :

- un resume court
- une lecture metier de ce que le resultat signifie
- une option recommandee avec justification
- les cas dans lesquels chaque option est pertinente
- les avantages, inconvenients et risques
- les hypotheses retenues
- les limites de calcul a garder en tete
- un comparatif avant/apres sur quelques metriques cles
- l'evolution des scores
- l'impact sur les recommandations
- pour les scenarios a deux options, un comparatif cote a cote

## Hypotheses v1

1. Le dernier bilan doit correspondre a la version courante du profil.
2. Les projections restent pedagogiques et simples.
3. Aucun calcul fiscal fin n'est integre.
4. Le remboursement anticipe reduit la mensualite proportionnellement au capital rembourse.
5. Les enveloppes d'investissement utilisent des rendements types et non des produits reels.

## Limites v1

- pas de tableau d'amortissement detaille
- pas de frais ou penalites de remboursement
- pas de fiscalite reelle par enveloppe
- pas de donnees de marche externes
- pas encore de moteur d'explication conversationnelle expert, seulement une lecture metier deterministe
