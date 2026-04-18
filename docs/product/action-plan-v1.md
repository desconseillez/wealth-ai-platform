# Plan d'action personnalise v1

## 1. Comment les actions sont generees

Le plan d'action v1 est une couche deterministe construite au-dessus :

- du bilan courant
- de la lecture experte du bilan
- des recommandations actives
- des simulations recentes coherentes avec le dernier bilan

Le moteur ne cree pas d'actions opaques. Il reformule et ordonne :

- les recommandations du bilan
- les leviers valides par les simulations
- quelques actions de pilotage minimal pour assurer le suivi

## 2. Types d'actions proposes

- budget : reduire certaines charges, redonner de la marge, ajuster l'objectif d'epargne
- epargne de securite : reconstruire ou proteger la reserve liquide
- dette : desserrer la pression d'endettement, arbitrer un remboursement anticipe
- investissement : choisir une enveloppe, structurer l'effort d'investissement
- allocation : reduire une concentration patrimoniale excessive
- pilotage : suivre les effets reels et recalculer au bon moment

## 3. Structure du plan

Le plan est organise en 3 horizons :

- court terme : 0 a 30 jours
- moyen terme : 1 a 6 mois
- long terme : 6 a 24 mois

Chaque action expose :

- un titre clair
- une justification
- un effet attendu
- des etapes concretes
- des points de vigilance
- une priorite
- les scores de priorisation utilises

## 4. Regles de priorisation

La priorisation repose sur 3 criteres simples :

- impact : potentiel d'amelioration sur budget, securite, dette ou trajectoire patrimoniale
- urgence : besoin de traiter rapidement le sujet au regard du bilan courant
- faisabilite : capacite a agir simplement sans dependances externes lourdes

Chaque critere prend un niveau `high`, `medium` ou `low`.

La priorite finale est derivee de la somme de ces 3 dimensions.

## 5. Principes d'horizon

- court terme : stabiliser et proteger
- moyen terme : structurer et confirmer
- long terme : construire et diversifier

## 6. Limites v1

- plan encore deterministe et base sur des seuils
- pas de personnalisation conversationnelle fine
- pas de dependance a des donnees de marche temps reel
- pas de verification d'execution reelle des actions
- pas encore de gestion d'historique de progression du plan
