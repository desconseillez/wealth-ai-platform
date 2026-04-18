# ADR 0001 - Bootstrap technique du Milestone 1

## Statut

Accepte

## Date

2026-04-15

## Contexte

Le produit doit demarrer sur une base propre, runnable localement et independante d'un acces reseau externe. Le depot est vide, mais la cible metier est deja exigeante : versionnement des profils, historisation, calculs tracables et evolution vers PostgreSQL, un moteur de regles, des simulations et un assistant conversationnel.

## Decision

Pour le Milestone 1, nous retenons les hypotheses de travail suivantes :

1. Le runtime local utilise Node.js 24 en ESM, sans dependances externes obligatoires.
2. L'API HTTP utilise les modules natifs de Node afin de rester executable sans installation reseau.
3. La persistance locale exploite SQLite via `node:sqlite` pour disposer de vrais endpoints relies a une base.
4. PostgreSQL reste la cible d'architecture pour la suite et le schema de reference du produit reste conserve dans `db/0001_foundations.sql`.
5. Le premier noyau de domaine couvre le foyer, l'utilisateur proprietaire et les versions de profil declaratif.
6. L'interface web est volontairement minimale a ce stade ; le Milestone 1 est API-first.

## Consequences

- Le projet est executable immediatement avec Node 24.
- Les premiers endpoints fonctionnent sans dependance a un service externe.
- La couche d'acces aux donnees doit rester remplacable pour faciliter la transition vers PostgreSQL.
- Les contrats de domaine et d'API sont poses avant d'attaquer les bilans, scores et recommandations.

## Reversibilite

Cette decision est reversible. La structure modulaire choisie doit permettre de remplacer :

- l'adaptateur SQLite local par un adaptateur PostgreSQL
- le serveur HTTP natif par un framework specialise si la complexite le justifie
- l'application web minimale par une interface produit plus riche au Milestone 6
