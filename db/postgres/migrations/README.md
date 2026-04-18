Ce dossier est reserve aux migrations PostgreSQL de production.

Le MVP local continue de s'appuyer sur `node:sqlite`, mais la structure est deja preparee pour accueillir :

- des migrations SQL PostgreSQL ecrites a la main
- ou des migrations generees par un futur ORM, tant qu'elles restent compatibles avec le contrat de persistance

Le schema `001_mvp_runtime_schema.sql` aligne maintenant PostgreSQL sur le runtime effectif du MVP :

- foyers, utilisateurs et profils versionnes
- calculs, bilans, scores et recommandations
- simulations historisees

Le choix du driver reste gouverne par `WEALTH_DATABASE_DRIVER`.
