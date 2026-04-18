# Comparaison de trajectoires v1

## 1. Les deux trajectoires comparees

La restitution v1 oppose deux lectures simples :

- `si rien ne change` : la situation actuelle continue sans correction structurelle notable
- `si le plan est applique` : les actions prioritaires sont mises en oeuvre progressivement

Cette comparaison ne remplace pas une simulation precise par produit ou par support. Elle sert a rendre visible la valeur concrete du passage a l'action.

## 2. Hypotheses utilisees

### Trajectoire inertielle

- revenus, charges et structure patrimoniale globalement stables
- une partie seulement de la marge mensuelle actuelle se transforme vraiment en progression patrimoniale
- pas d'amelioration structurelle sur dette, allocation ou discipline d'epargne

### Trajectoire avec action

- les actions les plus prioritaires du plan sont appliquees progressivement
- une part plus importante de la marge mensuelle est captee et redirigee
- certaines actions peuvent ameliorer modestement la croissance patrimoniale, les revenus passifs ou le score global

## 3. Indicateurs compares

La comparaison v1 affiche :

- patrimoine net projete
- revenus passifs projetes
- score global projete
- marge mensuelle structuree utilement

L'horizon de projection reprend celui du moteur de synthese globale du bilan.

## 4. Comment les actions influencent la projection

Chaque action du plan porte un `effectEstimate` simple et deterministe :

- gain mensuel potentiel
- gain de croissance annuelle
- gain de rendement passif
- gain de score
- capital potentiellement redirige vers des usages plus productifs

Le moteur ne prend pas toutes les actions a poids egal :

- les priorites hautes comptent plus que les priorites basses
- le court terme compte plus que le long terme
- des plafonds limitent les effets pour eviter les projections irreelles

## 5. Structure de restitution cote utilisateur

La restitution affiche :

- une synthese lisible de l'impact du plan
- deux cartes de trajectoire clairement opposees
- une grille de deltas entre inertie et action
- les hypotheses visibles pour chaque trajectoire

Objectif : comprendre en quelques secondes ce que coute l'inaction et ce que peut rapporter une execution serieuse du plan.

## 6. Limites v1

- projection encore heuristique et deterministe
- pas de fiscalite fine, de frais reels ni de macro-economie dynamique
- pas de verification effective que les actions ont reellement ete executees
- certaines actions peuvent se recouper partiellement, meme si des plafonds limitent le risque de surestimation
- la comparaison ne remplace pas une simulation detaillee de credit, d'enveloppe fiscale ou d'investissement
