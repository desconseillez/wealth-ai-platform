# Architecture cible

## Positionnement

La plateforme doit inspirer confiance a un particulier exigeant tout en restant suffisamment solide pour etre reprise plus tard par des professionnels du patrimoine. Le bon compromis initial est un monolithe modulaire, fortement structure par domaines, avec des contrats internes explicites et des composants extractibles a terme.

## Invariants de conception

1. Le profil utilisateur est la source declarative de reference.
2. Les calculs sont produits par un moteur versionne, jamais saisis a la main.
3. Les recommandations proviennent d'un moteur de regles et, si besoin, d'un moteur de simulation.
4. L'assistant conversationnel assemble et explique ; il ne remplace pas la logique metier deterministe.
5. Chaque bilan utilisateur est un snapshot historise compose d'entrees, de calculs, de scores et de recommandations.

## Architecture logique

```mermaid
flowchart LR
    UI["Web / Mobile / Espace pro"] --> API["API metier"]
    API --> PROFILE["Domaine profil patrimonial"]
    API --> BILAN["Domaine bilans & snapshots"]
    API --> CALC["Moteur de calcul"]
    API --> RULES["Moteur de regles"]
    API --> SIM["Moteur de simulation"]
    API --> ASSIST["Orchestrateur conversationnel"]
    API --> CONNECT["Connecteurs externes"]
    ASSIST --> RAG["RAG documentaire versionne"]
    ASSIST --> CALC
    ASSIST --> RULES
    ASSIST --> SIM
    CALC --> DB["PostgreSQL"]
    RULES --> DB
    SIM --> DB
    PROFILE --> DB
    BILAN --> DB
    CONNECT --> DB
    RAG --> DB
    API --> QUEUE["Workers / jobs asynchrones"]
    QUEUE --> CALC
    QUEUE --> SIM
    QUEUE --> CONNECT
```

## Domaines a isoler des le depart

### 1. Profil patrimonial

Responsabilites :

- collecte des donnees declaratives
- menage fiscal et foyer
- revenus, charges, passifs, actifs, objectifs, tolerance au risque
- consentements, provenance et qualite des donnees

Sortie cle :

- une version de profil declaratif immutable

### 2. Bilans et snapshots

Responsabilites :

- assembler un bilan coherent a partir d'une version de profil, de donnees externes, de calculs et de recommandations
- historiser chaque bilan
- permettre la comparaison entre deux bilans

Sortie cle :

- un snapshot de bilan versionne

### 3. Moteur de calcul

Responsabilites :

- calculer les indicateurs patrimoniaux, budgetaires et de risque
- maintenir une trace des formules, des dependances et des versions
- supporter le recalcul cible lorsque certaines entrees changent

Sortie cle :

- des resultats calcules relies a une execution versionnee

### 4. Moteur de scoring

Responsabilites :

- produire des scores lisibles et non opaques
- exposer les composantes, poids, seuils et contributions

Sortie cle :

- score global + decomposition par facteur

### 5. Moteur de regles et recommandations

Responsabilites :

- transformer des faits et calculs en recommandations justifiees
- distinguer contraintes, opportunites, alertes et actions conseillees
- garder la trace de la regle appliquee et de sa version

Sortie cle :

- recommandations structurees, explicables et priorisees

### 6. Moteur de simulation

Responsabilites :

- tester des scenarios : remboursement anticipe, renego de credit, changement de regime locatif, arbitrage PEA/PER/AV, etc.
- comparer un scenario a un bilan de reference
- fournir des hypotheses claires et des limites

Sortie cle :

- resultats de scenario comparables et rejouables

### 7. Connecteurs externes

Responsabilites :

- taux de credit, donnees de marche, baremes, fiscalite, immobilier, produits financiers
- conservation de snapshots dates avec source, date de collecte et date d'expiration

Sortie cle :

- donnees externes fraiches, versionnees et sourcables

### 8. Assistant patrimonial conversationnel

Responsabilites :

- comprendre la question utilisateur
- assembler le bon contexte
- appeler les bons outils deterministes
- produire une reponse pedagogique, structuree, justifiee et prudente

Sortie cle :

- reponse explicable avec sources, hypotheses et limites

## Flux cle : changement d'une donnee utilisateur

```mermaid
sequenceDiagram
    participant U as Utilisateur
    participant API as API metier
    participant P as Profil versionne
    participant Q as Queue
    participant C as Calcul
    participant R as Regles
    participant B as Bilan

    U->>API: modifie un revenu, une charge ou un actif
    API->>P: cree une nouvelle version declarative
    API->>Q: publie un evenement ProfileVersionCreated
    Q->>C: recalcule les metriques impactees
    C->>R: expose les nouveaux faits calcules
    R->>B: produit un nouveau set de recommandations
    B->>API: cree un nouveau snapshot de bilan
    API-->>U: expose un bilan actualise et compare a l'ancien
```

## Choix de plateforme recommandes

- Base de donnees : PostgreSQL
- Queue / execution asynchrone : Redis + worker ou equivalent
- Recherche vectorielle : `pgvector` ou moteur equivalent
- Observabilite : OpenTelemetry, logs structures, traces metier
- Stockage documentaire : stockage objet + index versionne

Ces choix peuvent etre remplaces par des equivalents, mais les proprietes attendues ne doivent pas changer : versionnage, auditabilite, idempotence et securite.

## Pourquoi un monolithe modulaire d'abord

- Les calculs, regles, simulations et explications sont tres couples sur le plan fonctionnel.
- La priorite initiale est la coherence metier, pas la distribution reseau.
- Les frontieres de domaine peuvent etre extraites plus tard si le volume, les integrations ou les contraintes equipe l'exigent.

## Extraction future possible

Si la plateforme grossit, les premiers candidats a l'extraction sont :

- les connecteurs externes
- la base documentaire et le pipeline RAG
- le moteur conversationnel
- le moteur de simulation si les temps de calcul deviennent lourds
