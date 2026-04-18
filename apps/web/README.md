# Web App

Le front du MVP est une application statique servie par le serveur principal a la racine `/`.

Objectif du slice actuel :

- lister les simulations existantes
- creer une simulation v1
- afficher le detail comparatif d'une simulation
- rendre visibles les hypotheses, deltas de metriques, scores et recommandations

Fichiers cles :

- `index.html` : shell de l'interface
- `styles.css` : styles de l'application
- `main.js` : orchestration UI et etat
- `api-client.js` : appels HTTP
- `presenters.js` : formatage et configuration de presentation
