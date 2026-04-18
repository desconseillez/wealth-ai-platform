# ADR 0002 - Persistence Adapter

## Statut

Accepted

## Contexte

Le MVP doit rester executable localement sans dependance externe lourde, ce qui justifie l'usage de SQLite via `node:sqlite`.

En revanche, la cible produit reste PostgreSQL en production pour :

- la robustesse transactionnelle
- la capacite d'audit et d'historisation
- la montee en charge
- l'integration future avec des outils de migration ou un ORM

Sans garde-fou, le risque est de laisser les details SQLite remonter dans les services applicatifs et de rendre la migration plus couteuse plus tard.

## Decision

L'application adopte une couche `persistence` selectionnee par configuration (`WEALTH_DATABASE_DRIVER`).

Chaque driver doit exposer le meme contrat minimal :

- `repositories.household`
- `repositories.bilan`
- `migrate()`
- `getMigrationState()`
- `assertReady()`
- `getHealthDetails()`
- `close()`

Le code metier et les endpoints ne connaissent que ce contrat. Les details du moteur de stockage, des migrations et de la connectivite restent confines dans l'adapter.

## Decision de mise en oeuvre

- `sqlite` est le seul driver executable au MVP.
- `postgres` dispose deja d'un point d'entree dedie et d'un emplacement de migrations reserve.
- Un futur ORM pourra etre introduit a l'interieur de l'adapter PostgreSQL sans changer les services applicatifs, tant que le contrat de persistance reste stable.

## Consequences

Positives :

- la migration vers PostgreSQL devient un sujet d'infrastructure, pas une reecriture du metier
- les tests applicatifs restent majoritairement agnostiques au backend
- la composition technique gagne en lisibilite

Compromis :

- une petite couche d'indirection supplementaire est introduite des maintenant
- deux strategies de migration coexisteront temporairement tant que PostgreSQL n'est pas branche
