# Assistant patrimonial conversationnel

## Mission

Fournir des reponses patrimoniales pedagogiques, structurees et justifiees a partir :

- du profil reel de l'utilisateur
- des donnees calculees
- des regles parametrees
- des donnees externes disponibles
- d'une base documentaire versionnee

## Questions cibles

L'assistant doit etre capable d'orchestrer des reponses a des questions telles que :

- Comment augmenter ma capacite d'endettement ?
- Dois-je rembourser par anticipation ou investir ?
- Faut-il renegocier mon credit ?
- Dois-je passer un bien en SCI ?
- LMNP ou location nue ?
- PEA ou assurance-vie ?
- Arbitrage PER vs PEA ?
- Quelle allocation raisonnable en crypto ?
- Comment reduire mes charges mensuelles ?
- Quelle strategie de revenus passifs est adaptee a mon profil ?

## Principe cle

Le LLM ne doit pas etre la source de verite metier. Il doit etre un orchestrateur et un redacteur assiste par des briques deterministes.

## Pipeline de reponse recommande

```mermaid
flowchart TD
    Q["Question utilisateur"] --> I["Classification intention / risque"]
    I --> C["Assemblage de contexte"]
    C --> T["Appel outils metier"]
    T --> K["RAG documentaire si necessaire"]
    K --> G["Garde-fous et verification"]
    G --> A["Generation de reponse structuree"]
    A --> L["Journalisation et citations"]
```

## Contexte minimal a assembler

Avant toute generation, l'orchestrateur doit recuperer :

- la version courante du profil declaratif
- le dernier snapshot de bilan
- les metriques calculees pertinentes
- les scores pertinents et leur decomposition
- les recommandations actives deja generees
- la fraicheur des donnees externes mobilisables
- les documents de connaissance les plus pertinents et encore valides

## Outils metier que l'assistant doit pouvoir appeler

1. `get_profile_snapshot`
2. `get_latest_bilan`
3. `run_simulation`
4. `evaluate_rules`
5. `get_external_data_snapshot`
6. `retrieve_knowledge_documents`
7. `compare_scenarios`

## Structure de reponse attendue

Chaque reponse devrait suivre la meme logique :

1. Reponse courte
2. Pourquoi cette reponse
3. Donnees utilisees
4. Hypotheses et limites
5. Actions concretes ou scenarios a tester
6. Sources ou referentiels consultes

## Contrat de sortie conseille

```json
{
  "answer_summary": "string",
  "reasoning_steps": [
    {
      "title": "string",
      "explanation": "string",
      "evidence": ["metric:debt_ratio", "profile:monthly_income"]
    }
  ],
  "recommended_actions": [
    {
      "label": "string",
      "priority": "high|medium|low",
      "expected_effect": "string"
    }
  ],
  "assumptions": ["string"],
  "limits": ["string"],
  "sources": [
    {
      "type": "profile|calculation|rule|external|knowledge",
      "ref": "string",
      "version": "string"
    }
  ]
}
```

## Quand utiliser le RAG

Le RAG intervient surtout quand la question necessite :

- une doctrine ou un cadre explicatif
- une regle fiscale ou civile versionnee
- une connaissance produit
- un contenu pedagogique de support

Le RAG ne doit pas remplacer :

- le calcul de la capacite d'endettement
- les simulations d'arbitrage
- la production de scores
- l'evaluation des regles de recommandation

## Garde-fous indispensables

- refuser les affirmations excessives si les donnees sont incompletes
- signaler la date et la fraicheur des donnees externes
- distinguer fait, calcul, hypothese et interpretation
- journaliser les sources utilisees
- rediriger vers un professionnel humain sur les cas sensibles ou ambigus

## Memoire conversationnelle recommandee

Ne pas memoriser uniquement le texte brut des echanges. Conserver plutot :

- les questions posees
- les intentions detectees
- les scenarios deja testes
- les hypotheses explicites retenues
- les references deja montrees a l'utilisateur

## Securite du mode conversationnel

Le mode conversationnel doit integrer :

- controle d'acces par role
- filtrage des donnees personnelles non necessaires
- anonymisation pour observabilite si besoin
- protection contre la fuite de contexte entre utilisateurs
- registre d'audit des appels outils et sources exposees

## Regle de priorite

En cas de conflit entre :

- une intuition conversationnelle du LLM
- un resultat du moteur de calcul
- une regle parametree

la priorite doit etre :

1. donnees source valides
2. calculs et simulations deterministes
3. regles parametrees
4. reformulation conversationnelle
