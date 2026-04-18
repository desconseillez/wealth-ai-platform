# Slice metier - Bilan v1

## 1. Modele de donnees detaille du profil utilisateur enrichi

Le profil MVP enrichi reste volontairement agrege par grandes familles pour garder une saisie simple, tout en preparant une evolution vers des objets plus fins plus tard.

```json
{
  "household": {
    "maritalStatus": "single|married|civil_union|divorced|widowed",
    "taxResidency": "FR",
    "adultsCount": 1,
    "dependentsCount": 0,
    "housingStatus": "owner|tenant|free_lodging"
  },
  "employment": {
    "primaryStatus": "employee|self_employed|retired|mixed|other",
    "incomeStability": "stable|variable|transitional"
  },
  "incomes": {
    "salaryNetMonthly": 0,
    "selfEmployedNetMonthly": 0,
    "rentalNetMonthly": 0,
    "pensionNetMonthly": 0,
    "benefitsNetMonthly": 0,
    "otherNetMonthly": 0
  },
  "expenses": {
    "housingMonthly": 0,
    "livingMonthly": 0,
    "insuranceMonthly": 0,
    "transportMonthly": 0,
    "educationMonthly": 0,
    "taxesMonthly": 0,
    "leisureMonthly": 0,
    "subscriptionsMonthly": 0,
    "otherMonthly": 0
  },
  "assets": {
    "checkingBuffer": 0,
    "cashSavings": 0,
    "financialInvestments": 0,
    "retirement": 0,
    "realEstate": 0,
    "crypto": 0,
    "businessEquity": 0,
    "otherAssets": 0
  },
  "liabilities": {
    "mortgageBalance": 0,
    "consumerDebtBalance": 0,
    "otherDebtBalance": 0,
    "mortgagePaymentMonthly": 0,
    "consumerDebtPaymentMonthly": 0,
    "otherDebtPaymentMonthly": 0
  },
  "objectives": {
    "emergencyFundTargetMonths": 6,
    "investmentHorizonYears": 8,
    "targetMonthlySavings": 0,
    "priorities": []
  },
  "riskProfile": {
    "level": "prudent|balanced|dynamic"
  }
}
```

### Pourquoi ce modele est coherent pour le MVP

- Il separe clairement revenus, charges, actifs, passifs et objectifs.
- Il permet deja les indicateurs budgetaires et patrimoniaux de base.
- Il reste assez simple pour une saisie utilisateur raisonnable.
- Il pourra etre enrichi plus tard par des sous-objets plus fins sans casser la logique globale.

## 2. Premiers indicateurs calcules

Le moteur v1 calcule des indicateurs simples, deterministes et explicables.

### Budget et flux mensuels

- `total_monthly_income`
  Somme de tous les revenus nets mensuels declares.
- `total_monthly_expenses_excluding_debt`
  Somme des charges mensuelles hors remboursements de dettes.
- `total_monthly_debt_payments`
  Somme des mensualites de dettes.
- `total_monthly_outflows`
  Charges hors dette + mensualites de dettes.
- `monthly_savings_capacity`
  Revenus mensuels - sorties mensuelles.
- `monthly_savings_rate`
  Capacite d'epargne / revenus mensuels.

### Endettement et reste a vivre

- `debt_ratio`
  Mensualites de dettes / revenus mensuels.
- `essential_monthly_expenses`
  Charges essentielles retenues pour le MVP :
  logement + vie courante + assurances + transport + education + impots.
- `residual_income_after_debt`
  Revenus mensuels - mensualites de dettes.
- `living_remainder`
  Revenus mensuels - mensualites de dettes - charges essentielles.

### Patrimoine et securite

- `total_assets`
  Somme des actifs declares.
- `total_liabilities`
  Somme des encours de dettes declares.
- `net_worth`
  Actifs - passifs.
- `liquid_assets`
  Buffer de compte + epargne de precaution.
- `emergency_fund_months`
  Actifs liquides / sorties mensuelles.
- `asset_allocation`
  Repartition du patrimoine par grandes classes d'actifs.

## 3. Logique du premier moteur d'analyse v1

Le moteur d'analyse v1 est un moteur deterministe de diagnostic, pas encore un moteur de recommandations complet.

### Ce qu'il produit

- un `globalStatus`
- un `headline`
- des `strengths`
- des `watchpoints`
- des `focusAreas`
- des `assumptions`

### Regles principales

#### Budget

- si `monthly_savings_capacity < 0` : budget fragile
- si `monthly_savings_capacity >= 0` mais `monthly_savings_rate < 0.05` : budget sous tension
- si `monthly_savings_rate >= 0.15` : budget confortable

#### Endettement

- si `debt_ratio >= 0.35` : tension elevee
- si `debt_ratio >= 0.25` : vigilance
- sinon : endettement contenu

#### Epargne de securite

- si `emergency_fund_months < 1` : matelas critique
- si `emergency_fund_months < objective.emergencyFundTargetMonths` : matelas insuffisant
- sinon : matelas coherent

#### Concentration patrimoniale

- si une classe d'actifs depasse 70 % du patrimoine : alerte de concentration
- si la poche crypto depasse 10 % du patrimoine : vigilance diversification

### Principes d'explicabilite

Chaque constat doit etre rattache :

- a des metriques
- a une formule simple
- a une explication courte
- a des hypotheses explicites

## 4. Hypotheses retenues pour le MVP

1. Les montants sont saisis en net mensuel pour les revenus et les charges.
2. Les charges et revenus sont consideres comme stabilises sur une base mensuelle.
3. Le moteur v1 ne traite pas encore les specificites fiscales fines.
4. Le moteur v1 ne ventile pas encore les emprunts par ligne de credit detaillee.
5. Le moteur v1 ne traite pas encore les revenus irregulars par saisonnalite.
6. L'epargne de precaution est mesuree par rapport aux sorties mensuelles courantes.
7. Le premier moteur d'analyse produit des diagnostics, pas encore des arbitrages experts complexes.

## 5. Structure du snapshot de bilan

Le snapshot de bilan v1 doit etre historisable, rejouable et lisible.

```json
{
  "id": "bilan_snapshot_id",
  "householdId": "household_id",
  "profileVersionId": "profile_version_id",
  "calculationRunId": "calculation_run_id",
  "previousBilanSnapshotId": "optional_previous_snapshot_id",
  "createdAt": "ISO timestamp",
  "engineVersion": "bilan-v1",
  "label": "Bilan v1",
  "inputFingerprint": "profile_data_hash",
  "summary": {
    "globalStatus": "fragile|a_consolider|equilibre|solide",
    "headline": "synthese courte",
    "keyNumbers": {
      "netWorth": 0,
      "monthlyIncome": 0,
      "monthlyOutflows": 0,
      "monthlySavingsCapacity": 0,
      "debtRatio": 0,
      "livingRemainder": 0,
      "emergencyFundMonths": 0
    }
  },
  "metrics": [
    {
      "key": "metric_key",
      "label": "metric_label",
      "category": "budget|debt|wealth|liquidity|allocation",
      "unit": "eur|ratio|months|percent|breakdown",
      "value": 0,
      "formulaRef": "formula_identifier",
      "explanation": "explication courte",
      "inputs": {}
    }
  ],
  "analysis": {
    "globalStatus": "fragile|a_consolider|equilibre|solide",
    "headline": "synthese courte",
    "strengths": [],
    "watchpoints": [],
    "focusAreas": [],
    "assumptions": []
  },
  "restitution": {
    "cards": []
  }
}
```

## Objectif de conception

Le moteur v1 doit rester :

- simple a verifier
- facile a expliquer
- facile a enrichir
- compatible avec un futur scoring et un futur moteur de recommandations

## 6. Restitution enrichie "assistant de decision" v1

La restitution enrichie du bilan vient au-dessus du calcul, sans modifier les metriques source.

### Elements interpretes

- budget mensuel et capacite d'epargne
- taux d'endettement et reste a vivre
- reserve de securite et liquidite
- patrimoine net
- concentration patrimoniale et exposition crypto
- scores de capacite d'endettement et de preparation a l'investissement
- recommandations deterministes deja actives

### Recommandations generees

Le moteur de restitution metier ne cree pas de nouvelle logique opaque. Il priorise et reformule les recommandations existantes en :

- actions budgetaires
- actions de securisation court terme
- actions de reduction de pression d'endettement
- actions de structuration de l'investissement
- actions d'equilibrage patrimonial

### Structure cible

La restitution enrichie expose une structure stable exploitable par l'interface :

```json
{
  "decisionGuide": {
    "version": "bilan-decision-v1",
    "situationReading": "lecture simple de la situation actuelle",
    "globalSynthesis": {
      "headline": "lecture globale",
      "summary": "ce que cela signifie pour le foyer",
      "recommendedFocus": "priorite immediate"
    },
    "strengths": [],
    "weaknesses": [],
    "recommendedActions": [],
    "watchpoints": [],
    "nextSteps": [],
    "pedagogy": {
      "howToRead": "mode d'emploi simple",
      "assumptionsExplained": [],
      "calculationLimits": []
    }
  }
}
```

### Regles de decision v1

- si budget negatif, la stabilisation prime sur toute autre recommandation
- si reserve liquide trop faible, la constitution du matelas de securite devient prioritaire
- si endettement eleve, les conseils de flexibilite budgetaire et de reduction de pression de dette remontent avant les sujets d'investissement
- si le bilan est globalement sain, les recommandations se deplacent vers la structuration de l'epargne et l'investissement progressif
- si le patrimoine est tres concentre ou trop expose en crypto par rapport au profil declare, le moteur remonte une vigilance de diversification

### Limites v1

- lecture encore deterministe et basee sur des seuils
- pas de fiscalite fine ni de montage juridique detaille
- pas de donnees externes temps reel
- pas encore de personnalisation conversationnelle experte
