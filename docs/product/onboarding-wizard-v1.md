# Onboarding Wizard v1

## Objectif

Faire du parcours guide de saisie du profil le point d'entree principal du produit, avec :

- une experience pas a pas pour un utilisateur non technique
- une aide contextuelle claire a droite
- une sauvegarde locale temporaire
- un recapitulatif final avant generation
- une creation automatique du foyer, du profil et du bilan

## Structure du wizard

Le wizard v1 comporte 8 etapes :

1. Situation personnelle
2. Situation professionnelle
3. Revenus mensuels
4. Charges mensuelles
5. Patrimoine et actifs
6. Dettes et credits
7. Objectifs patrimoniaux
8. Recapitulatif final

## Champs par etape

### 1. Situation personnelle

- `ownerEmail`
- `householdLabel`
- `household.maritalStatus`
- `household.adultsCount`
- `household.dependentsCount`
- `household.housingStatus`
- `household.taxResidency`

### 2. Situation professionnelle

- `employment.primaryStatus`
- `employment.incomeStability`

### 3. Revenus mensuels

- `incomes.salaryNetMonthly`
- `incomes.selfEmployedNetMonthly`
- `incomes.rentalNetMonthly`
- `incomes.pensionNetMonthly`
- `incomes.benefitsNetMonthly`
- `incomes.otherNetMonthly`

### 4. Charges mensuelles

- `expenses.housingMonthly`
- `expenses.livingMonthly`
- `expenses.insuranceMonthly`
- `expenses.transportMonthly`
- `expenses.educationMonthly`
- `expenses.taxesMonthly`
- `expenses.leisureMonthly`
- `expenses.subscriptionsMonthly`
- `expenses.otherMonthly`

### 5. Patrimoine et actifs

- `assets.checkingBuffer`
- `assets.cashSavings`
- `assets.financialInvestments`
- `assets.retirement`
- `assets.realEstate`
- `assets.crypto`
- `assets.businessEquity`
- `assets.otherAssets`

### 6. Dettes et credits

- `liabilities.mortgageBalance`
- `liabilities.mortgagePaymentMonthly`
- `liabilities.consumerDebtBalance`
- `liabilities.consumerDebtPaymentMonthly`
- `liabilities.otherDebtBalance`
- `liabilities.otherDebtPaymentMonthly`

### 7. Objectifs patrimoniaux

- `objectives.emergencyFundTargetMonths`
- `objectives.targetMonthlySavings`
- `objectives.investmentHorizonYears`
- `riskProfile.level`
- `objectives.priorities`

### 8. Recapitulatif final

- total revenus mensuels
- total charges mensuelles
- total actifs
- total dettes
- synthese personnelle / professionnelle / objectifs

## Aide contextuelle a droite

Chaque etape affiche :

- un bloc `Pourquoi cette etape`
- un bloc `Champ en cours` base sur le champ focalise

Pour chaque champ, l'aide suit toujours la meme structure :

- `Ce que cela signifie`
- `Pourquoi on le demande`
- `Exemple simple`

## Navigation

- bouton `Precedent`
- bouton `Suivant`
- bouton `Generer mon bilan` sur le recapitulatif final
- sauvegarde locale automatique dans le navigateur
- restauration du brouillon si present

## Generation finale

La validation finale appelle un endpoint public d'onboarding qui :

1. cree le foyer
2. enregistre la premiere version du profil
3. genere le bilan
4. calcule le plan d'action
5. renvoie directement le workspace pour affichage

## Hypotheses v1

- les montants sont saisis en net mensuel ou en valeur estimee actuelle
- les champs non renseignes restent a `0` pour garder une saisie simple
- l'email est demande des la premiere etape pour rattacher clairement le foyer
- le mode demo reste disponible, mais secondaire par rapport au wizard

## Limites v1

- pas encore de reprise multi-appareils
- pas encore de comptes utilisateurs ou d'authentification forte
- pas encore de validations metier avancees par poste
- pas encore de suggestions intelligentes pendant la saisie
