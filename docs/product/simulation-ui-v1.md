# Slice front - Restitution des simulations v1

## Objectif

Rendre les simulations v1 :

- comprehensibles
- comparables
- exploitables sans surcharger l'experience

## Sections UI ajoutees

1. Contexte du foyer et du bilan courant
2. Creation d'une simulation v1
3. Liste des simulations existantes
4. Detail comparatif d'une simulation

## Donnees affichees

Pour le contexte :

- foyer charge
- version du profil courant
- statut du bilan
- epargne mensuelle
- patrimoine net

Pour chaque simulation :

- libelle
- scenario
- date
- headline
- decision hint
- ce que cela signifie pour l'utilisateur
- option recommandee
- pourquoi cette option est preferee
- pour quel profil elle est adaptee
- hypotheses
- entrees utilisees
- limites de calcul

Pour chaque option simulee :

- statut global du bilan simule
- interpretation de l'option
- cas ou l'option est pertinente
- avantages
- inconvenients
- risques
- projections simples si presentes
- deltas des metriques
- deltas des scores
- impact sur les recommandations
- actions prioritaires remontees par la restitution du bilan simule

## Structure de comparaison

- une carte par option
- dans chaque carte :
  - projection simple
  - tableau avant / apres / delta pour les metriques
  - cartes de score
  - synthese des recommandations ajoutees, retirees, maintenues

## Hypotheses visibles cote utilisateur

- chaque simulation rappelle ses hypotheses de calcul
- le formulaire de creation expose aussi les hypotheses principales du scenario choisi
- l'interface rappelle implicitement qu'un bilan courant est la base de comparaison
- l'interface explicite aussi les limites du calcul pour eviter les faux signaux de certitude

## Limites v1

- pas de navigation multi-pages
- pas de creation de foyer ou de bilan depuis le front
- pas de visualisations graphiques avancees
- pas d'authentification ni de multi-utilisateur
- pas encore de comparaison multi-simulations simultanee
- pas encore de personalisation linguistique ou conversationnelle du niveau d'explication
