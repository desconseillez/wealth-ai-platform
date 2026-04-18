# Mise en ligne Railway

## Architecture choisie

Choix retenu : **un monolithe Node deploye sur Railway + une base PostgreSQL Railway**.

Pourquoi ce choix :

- l'application sert deja le front et l'API depuis le meme processus Node
- Railway accepte nativement ce mode de fonctionnement, avec URL publique, variables d'environnement et base PostgreSQL geree
- cela evite une separation front/back prematuree et donc une mise en ligne plus complexe
- Railway convient mieux ici qu'un hebergement serverless pur, car le projet repose sur un serveur HTTP classique et des migrations au demarrage

## Ce qui est pret dans le code

- `WEALTH_DATABASE_DRIVER=postgres` active PostgreSQL en production
- `WEALTH_DATABASE_URL` et `WEALTH_DATABASE_SSL` pilotent la connexion
- `railway.toml` prepare le demarrage, la migration et le healthcheck
- `GET /api/v1/demo-household` expose un foyer de demonstration pret a charger
- le front ouvre la demonstration sans manipulation API manuelle
- les endpoints de bootstrap manuel peuvent etre bloques en public via `WEALTH_PROTECT_ADMIN_ENDPOINTS=true`

## Parcours ultra simple

### 1. Pousser le projet sur GitHub

Dans le dossier du projet :

```powershell
npm install
npm run check
git add .
git commit -m "Prepare production deployment on Railway"
git push
```

### 2. Creer le projet Railway

1. Ouvrir [Railway](https://railway.app/)
2. Cliquer sur `New Project`
3. Choisir `Deploy from GitHub repo`
4. Connecter GitHub si Railway le demande
5. Selectionner le repository de ce projet

### 3. Ajouter PostgreSQL

1. Dans le projet Railway, cliquer sur `New`
2. Choisir `Database`
3. Choisir `PostgreSQL`
4. Railway cree automatiquement la base et sa variable `DATABASE_URL`

### 4. Configurer les variables d'environnement du service web

Dans le service Node deploye depuis GitHub, ouvrir l'onglet `Variables` puis ajouter :

- `NODE_ENV=production`
- `WEALTH_DATABASE_DRIVER=postgres`
- `WEALTH_DATABASE_URL=${{Postgres.DATABASE_URL}}`
- `WEALTH_DATABASE_SSL=require`
- `WEALTH_AUTO_MIGRATE=true`
- `WEALTH_PROTECT_ADMIN_ENDPOINTS=true`
- `WEALTH_ADMIN_TOKEN=choisir-un-secret`
- `WEALTH_BOOTSTRAP_DEMO=true`
- `WEALTH_DEMO_REFERENCE=DEMO-FR-001`
- `WEALTH_DEMO_LABEL=Foyer de demonstration`
- `WEALTH_DEMO_OWNER_EMAIL=demo@example.com`

Si Railway injecte deja `PORT`, il ne faut rien ajouter pour ce point.

### 5. Lancer le deploiement

1. Railway detecte `railway.toml`
2. Le build lance `npm install`
3. Le predeploy execute `npm run migrate`
4. Le service demarre avec `npm start`
5. Le healthcheck passe sur `/health`

### 6. Recuperer l'URL publique

1. Ouvrir le service Node
2. Aller dans `Settings`
3. Ouvrir `Networking`
4. Cliquer sur `Generate Domain` si Railway ne l'a pas deja fait
5. Copier l'URL publique generee

### 7. Verification fonctionnelle

Une fois l'URL ouverte :

1. La page d'accueil doit s'afficher
2. Le bouton principal doit permettre d'ouvrir directement la demonstration
3. Le score global, le positionnement, la projection et le plan d'action doivent apparaitre
4. La colonne de droite doit permettre de lancer une simulation sans terminal

## Commandes utiles

Localement avant mise en ligne :

```powershell
npm install
npm run check
```

Localement avec PostgreSQL, si besoin :

```powershell
$env:WEALTH_DATABASE_DRIVER="postgres"
$env:WEALTH_DATABASE_URL="postgresql://..."
$env:WEALTH_DATABASE_SSL="require"
npm run migrate
npm start
```

## Limites de cette premiere mise en ligne

- le mode public est pense pour la demonstration produit, pas encore pour des comptes utilisateur securises
- les endpoints de creation manuelle sont proteges par token simple, pas encore par une vraie authentification
- le foyer de demonstration est partage tant qu'un systeme multi-comptes n'est pas en place
