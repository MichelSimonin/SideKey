# Dossier de projet — SideKey

## Boutique en ligne de clés de licence de jeux vidéo

| Élément | Valeur |
|---|---|
| Titre visé | Concepteur Développeur d'Applications (CDA) — REAC TP-01281 v04 du 24/05/2023 |
| Activité type couverte | **AT2** — Concevoir et développer une application sécurisée organisée en couches · **AT3** (partie DevOps : CI/CD) |
| Projet | SideKey, projet de formation en binôme (MSP) |
| Auteurs | [Michel Simonin] · [Benjamin Nativel] |
| Version du dossier | **v1 — 24/11/2026**, mise à jour le **02/12/2026** (première version rédigée en cours de projet ; mises à jour : conception C-03 et modèle de données le 24/11, puis à chaque feature livrée jusqu'à F-10, PR #55, l'intégration de la maquette, PR #68, les tests de sécurité et de bout en bout, PR #70 et #71, et le déploiement continu, T-04) |
| Dépôt | `MichelSimonin/SideKey` sur GitHub |

> **Comment lire cette version.** Le dossier est rédigé au fil du projet, comme le prévoit la définition de « terminé » du backlog. Chaque section porte un état :
> ✅ rédigé à partir de livrables existants · 🟡 partiellement rédigé · ⏳ à rédiger quand la fonctionnalité sera livrée.
> Le récapitulatif complet est au [§13](#13-état-davancement-de-la-v1).
>
> **Dossier individuel.** Chaque membre du binôme présente son propre dossier. Cette v1 est une **base commune** : chacun la reprend, met en avant les features qu'il a menées de bout en bout (§4.3) et rédige seul les §10 et §11.

---

## Sommaire

1. [Compétences du référentiel couvertes](#1-compétences-du-référentiel-couvertes)
2. [Résumé du projet / Project summary](#2-résumé-du-projet--project-summary)
3. [Contexte et expression des besoins](#3-contexte-et-expression-des-besoins)
4. [Gestion de projet](#4-gestion-de-projet)
5. [Spécifications fonctionnelles](#5-spécifications-fonctionnelles)
6. [Spécifications techniques](#6-spécifications-techniques)
7. [Sécurité](#7-sécurité)
8. [Réalisations : extraits de code commentés](#8-réalisations--extraits-de-code-commentés)
9. [Plan de tests et jeu d'essai](#9-plan-de-tests-et-jeu-dessai)
10. [Veille sur les vulnérabilités](#10-veille-sur-les-vulnérabilités)
11. [Situation de travail : recherche anglophone](#11-situation-de-travail--recherche-anglophone)
12. [Conclusion et perspectives](#12-conclusion-et-perspectives)
13. [État d'avancement de la v1](#13-état-davancement-de-la-v1)
14. [Annexes](#14-annexes)

---

## 1. Compétences du référentiel couvertes

| Compétence (AT2) | Ce qui la démontre dans SideKey | Section | État |
|---|---|---|---|
| **C5** — Analyser les besoins et maquetter une application | 7 personas, besoins BX-01 à BX-24, user stories MoSCoW, **maquettes interactives et wireframes des 19 écrans dans Penpot**, schéma d'enchaînement, exigences RGAA, RGPD et éco-conception, maquette intégrée dans le front | §3, §5 | ✅ · ⏳ revue persona à deux |
| **C6** — Définir l'architecture logicielle d'une application multicouche répartie | Architecture SPA ↔ API REST en couches ↔ PostgreSQL + Redis, matrice de justification de la stack, 11 ADR, diagrammes de composants et de déploiement, DICP, patrons de conception et de sécurité | §6, §7 | ✅ conception · ✅ implémentation de l'API : couches, voters (RBAC, propriété des clés), A2F, chiffrement, commande transactionnelle, paiement simulé (Strategy) et back-office (catalogue, commandes, audit) livrés · ✅ front : tunnel E04 à E08, espace client E09 et E10, back-office E11 à E16, avis (C-02, #68) |
| **C7** — Concevoir et mettre en place une base de données relationnelle | MCD (20 entités), MLD (21 tables), MPD PostgreSQL 17 ; rôles SGBD, jeu d'essai, sauvegarde et restauration | §6.4, §8.1, annexe A.7 | ✅ conception · ✅ schéma, rôles, jeu d'essai (T-01) · ✅ PL/pgSQL (T-02) |
| **C8** — Développer des composants d'accès aux données SQL et NoSQL | Repositories Doctrine, PL/pgSQL défensif, `FOR UPDATE SKIP LOCKED`, verrouillage optimiste, Redis (panier, réservations, jetons, limitation de débit) | §6.6, §6.7, §7.4, §8 | ✅ PL/pgSQL et `SKIP LOCKED` (T-02, F-10), Redis (F-05, F-03, F-01, F-07), repositories DBAL dont le chiffrement des clés (F-08), la commande transactionnelle prouvée en concurrence réelle (F-06), le verrouillage optimiste (F-09) et la décision du back-office tracée dans la même transaction (F-10) |
| **AT3 (partie DevOps)** — Préparer et automatiser le déploiement | Environnement Docker de développement, CI GitHub Actions bloquante, protection de `main`, images de production, déploiement par SSH vers une recette à chaque fusion, production sur tag avec approbation, retour arrière et restauration chronométrés | §4.4, §6.9, §7.9, annexes A.1 et A.11 | ✅ CI complète (T-03) · ✅ CD : pipeline, scripts, retour arrière, essai local complet (T-04) · ✅ déploiement réel sur la machine de recette · ✅ livraison en production sur tag avec approbation et test de restauration (L-02) |

---

## 2. Résumé du projet / Project summary

### 2.1 Résumé (français)

SideKey est une boutique en ligne **fictive** de **clés de licence** de jeux vidéo (Steam, PlayStation, Xbox, Nintendo). Le client choisit un jeu, paie (paiement **simulé**) et récupère sa clé immédiatement dans son espace. Un back-office permet aux gestionnaires d'importer des clés en lot, de gérer le catalogue, de traiter les commandes suspectes et de modérer les avis.

La difficulté du projet tient à la nature du produit : **une clé est un bien unique et sensible**. Elle ne doit jamais être vendue deux fois, même si deux clients achètent la dernière en même temps, et elle ne doit jamais fuiter, y compris aux yeux des employés. Le projet répond à ces contraintes par une architecture en couches (React, API Symfony, PostgreSQL, Redis), un verrouillage des lignes en base, le chiffrement AES-256-GCM des clés, une authentification JWT avec A2F et un journal d'audit immuable. L'application est bilingue français / anglais, conçue pour l'accessibilité (RGAA) et l'éco-conception, et livrée par une chaîne CI/CD GitHub Actions.

### 2.2 Summary (English)

SideKey is a **fictional** online store selling video game **licence keys** (Steam, PlayStation, Xbox, Nintendo). Customers pick a game, pay through a **simulated** payment provider and get their key instantly in their account. A back office lets staff import keys in bulk, manage the catalogue, review suspicious orders and moderate reviews.

The main challenge comes from the product itself: **a key is a unique and sensitive asset**. It must never be sold twice, even when two customers buy the last one at the same time, and it must never leak, not even to employees. The project addresses this with a layered architecture (React, Symfony API, PostgreSQL, Redis), row-level locking in the database, AES-256-GCM encryption of keys, JWT authentication with two-factor authentication, and an append-only audit log. The application is bilingual (French / English), designed for accessibility and low environmental impact, and delivered through a GitHub Actions CI/CD pipeline.

---

## 3. Contexte et expression des besoins

### 3.1 Contexte et objectifs ✅

| # | Objectif | Indicateur de réussite |
|---|---|---|
| O1 | Acheter un jeu en moins de 5 écrans | Tunnel catalogue → fiche → panier → paiement → confirmation |
| O2 | Une clé n'est attribuée qu'à une seule commande | 0 doublon au test de concurrence |
| O3 | Protéger les clés et les données personnelles | Clés chiffrées, A2F back-office, tests OWASP passés |
| O4 | Outiller les gestionnaires | Catalogue, import de clés, commandes, modération |
| O5 | Application bilingue FR / EN | 100 % des libellés traduits |
| O6 | Livrer en continu de façon fiable | Pipeline CI/CD vert, déploiement automatisé en recette |

**Périmètre v1** : catalogue, recherche et filtres, fiche jeu, panier, compte client (A2F facultative), commande, paiement simulé, livraison des clés dans l'espace client, avis, back-office, FR / EN, CI/CD.
**Hors périmètre** : jeux d'occasion et stock physique (périmètre limité aux clés de licence), paiement réel, autres langues, application mobile native, autre base NoSQL que Redis.


### 3.2 Une démarche guidée par les personas ✅

Règle que nous nous sommes fixée, en cohérence avec le REAC : **chaque outil et chaque technologie doit être justifié par un besoin exprimé par un persona fictif**. Sept personas ont été définis ; chacun porte des besoins numérotés (`BX-nn`) qui sont repris dans les user stories, les écrans et la matrice de justification de la stack.

| Persona | Profil | Besoins clés |
|---|---|---|
| P1 Léa | 23 ans, étudiante, achète sur mobile | Recherche rapide (BX-01), clé immédiate (BX-02), confiance (BX-03), tunnel court (BX-04) |
| P2 Marcus | Anglophone installé en France | Application entièrement en anglais (BX-05, BX-06), A2F (BX-07) |
| P3 Sophie | Malvoyante, lecteur d'écran | Navigation clavier (BX-08), PEGI lisible (BX-09), erreurs claires (BX-10) |
| P4 Karim | Gestionnaire catalogue | Import en lot (BX-11), stock bas (BX-12), clés jamais en clair (BX-13), pas d'écrasement (BX-14) |
| P5 Nathalie | Gérante, administratrice | Anti-fraude (BX-15), traçabilité (BX-16), RGPD et UE (BX-17), A2F obligatoire (BX-18), restauration (BX-19) |
| P6 Thomas | Modérateur | Modérer sans accès aux commandes ni aux clés (BX-20) |
| P7 Hugo | Développeur qui reprendra le projet | Installation en une commande (BX-21), tests et qualité (BX-22), déploiements réversibles (BX-23), historique lisible (BX-24) |

### 3.3 User stories et règles de gestion ✅

Les besoins sont traduits en **user stories priorisées MoSCoW**, avec critères d'acceptation : catalogue (US-01 à US-05), panier (US-10 à US-13), compte (US-20 à US-25), commande et paiement (US-30 à US-36), avis (US-40 à US-42), back-office (US-50 à US-58). Elles sont accompagnées de règles de gestion numérotées, dont :

- **RG-04** — cycle de vie d'une clé : `DISPONIBLE` → `RESERVEE` → `VENDUE` ; une clé vendue ne peut plus être modifiée ;
- **RG-11** — le montant est toujours calculé côté serveur ;
- **RG-12** — les clés sont réservées 15 minutes pendant le paiement ;
- **RG-14** — anti-fraude de niveau « Équilibré » : 5 clés par offre et par commande, 10 clés par client sur 24 h, blocage d'1 h après 3 échecs de paiement, commande mise « à vérifier » si le compte a moins de 24 h et le montant dépasse 150 €, ou si la première commande dépasse 200 €.

Le niveau anti-fraude a été **choisi par comparaison** de trois niveaux (Souple, Équilibré, Strict) selon leur effet sur Léa (fluidité) et sur Nathalie (maîtrise du risque).

Source : CDC §5 et §6.

**Couverture du cahier des charges.** Chaque exigence du CDC est reliée à ce qui la réalise et à ce qui la prouve ; le tableau sert aussi de contrôle de périmètre.

| Exigence du CDC | Réalisée par | Écrans | État |
|---|---|---|---|
| Catalogue US-01 à US-05 | F-01 | E01, E02, E03 | ✅ |
| Panier US-10, US-11, US-13 | F-05 | E04 | ✅ |
| Panier US-12 (fusion du panier visiteur) | P-10 | E04 | 🟡 partiel |
| Compte US-21, US-24, US-25 | F-03, P-05 | E05, E10 | ✅ |
| Compte US-20 (inscription) | F-03 | E05 | 🟡 sans e-mail de vérification (aucun envoi d'e-mail en v1) |
| A2F US-22 | F-04, P-06 | E05, E10 | ✅ |
| Mot de passe oublié US-23 | P-04 | — | ⏳ |
| Commande et paiement US-30 à US-32, US-34 à US-36 | F-06, F-07, F-08 | E06 à E09 | ✅ |
| Confirmation US-33 | F-07 | E08 | 🟡 page faite, e-mail non envoyé |
| Avis US-40 à US-42 | P-01 | E03, E15 | ✅ |
| Back-office US-50 à US-52, US-54 à US-58 | F-08, F-09, F-10, P-11, P-12 | E11 à E16 | ✅ (import synchrone, 1 000 lignes) |
| Alerte de stock bas US-53 | P-09 | E11 | 🟡 liste au tableau de bord, sans alerte |
| Règles de gestion RG (CDC §6) | Services, Voters, PL/pgSQL | — | ✅ testées (§9.2) |
| Écrans E01 à E16 (CDC §7) | C-02 | tous | ✅ (annexe D) |
| ENF-04 navigateurs, ENF-05 langues, ENF-06 portabilité, ENF-07 couverture, ENF-09 sécurité, ENF-12 traçabilité | P-03, CI, T-03, P-02 | — | ✅ vérifiées en CI |
| ENF-03 concurrence | F-06 | — | 🟡 prouvée à 8 processus ; k6 à 50 en recette (T-04) |
| ENF-08 qualité (Sonar), ENF-10 (Lighthouse), ENF-11 éco-conception (EcoIndex) | P-07, P-08 | — | 🟡 PHPStan, oxlint et axe en place ; mesures Sonar, Lighthouse et EcoIndex à faire |
| ENF-01, ENF-02, ENF-13 (performance, délai de livraison) | T-04 | — | ⏳ recette |
| ENF-14 restauration | T-01 | — | 🟡 restauration testée en CI ; exercice RPO / RTO en L-02 |

---

## 4. Gestion de projet

### 4.1 Méthode ✅

- **Durée** : 2 à 3 semaines, soutenance en semaine 3 ; planning de 13 jours.
- **Sprints journaliers**, adaptés à la durée courte du projet : planification de 15 min, point de mi-journée, démo du soir sur la recette, rétrospective express, compte rendu.
- **Le binôme porte le rôle de Product Owner** ; les personas servent de voix de l'utilisateur.
- **Gestion par feature** : chaque membre mène des features de bout en bout (front, API, base, tests), pour pouvoir défendre seul toutes les compétences.

### 4.2 Outils ✅

| Besoin | Outil | Justification |
|---|---|---|
| Backlog, Kanban, jalons | GitHub Projects | Lié aux issues, PR et CI au même endroit |
| Code et revues | GitHub, PR obligatoires | Relecture croisée systématique |
| CI/CD | GitHub Actions | Bloque la fusion si un contrôle échoue |
| Modélisation | PlantUML | Diagrammes en texte, versionnés et relus en PR |
| Maquettes | Penpot | Outil libre et open source, sans limite de pages : maquettes interactives et wireframes des 19 écrans |
| Environnement | Docker Compose + Makefile | Installation identique sur chaque poste (BX-21) |

### 4.3 Backlog et répartition ✅

Le backlog compte **36 éléments**, importés dans GitHub Projects par un script (`scripts/import_backlog.py`) qui crée les issues, labels, jalons et champs (Priorité, Attribution, Estimation, Jour, ID) :

- **Conception et socle (S1)** : C-01 à C-03, T-00 à T-04, F-02 à F-05. Attribution : ensemble, M1, M2.
- **Features prioritaires (S2)** : F-01, F-06 à F-10, T-03. Attribution : M1 / M2.
- **Pool (J10+)** : P-01 à P-13, classées par rang. Attribuées au fil de l'avancement.
- **Livraison (S3)** : L-01 à L-05. Attribution : ensemble.

Règles d'attribution du pool : le premier membre libre prend la feature la mieux classée ; une seule feature en cours par personne ; une feature en retard est réattribuée à la revue du soir ; aucune nouvelle feature après le J10.

**Répartition réelle au 01/12/2026** (auteur de la PR fusionnée, d'après GitHub) :

- **M1 — Michel Simonin** (PR #38, #40, #44, #47, #48, #50, #52, #53, #54)
  - T-01 schéma, rôles SGBD, jeu d'essai, sauvegarde
  - F-03 authentification JWT et RBAC
  - F-01 catalogue et cache Redis
  - F-04 A2F du back-office
  - F-09 back-office du catalogue
  - F-07 paiement simulé et anti-fraude
  - T-03 CI complète
  - Conception : modèle de données, ADR, DICP (C-03), maquettes desktop FR (C-02, #40)
- **M2 — Benjamin Nativel** (PR #37, #39, #41, #42, #43, #45, #46, #49, #51, #55, #67, #68)
  - T-00 CI
  - F-02 internationalisation
  - T-02 PL/pgSQL défensif
  - F-05 panier et réservation
  - F-08 clés de licence
  - F-06 commande et concurrence
  - F-10 back-office des commandes et journal d'audit
  - Conception : inventaire des écrans, enchaînement et premières maquettes desktop (C-02, #39), décisions du modèle de données, première version du dossier (L-03)
  - **Intégration de la maquette** (C-02) : tunnel, espace client, back-office et, pris dans le pool, P-01 avis et modération, P-05 droits RGPD, P-06 A2F client, P-11 écran du journal, P-12 tableau de bord
  - Dossier complété (L-03)

Toutes les features prioritaires (S2) sont livrées, ainsi que cinq éléments du pool (P-01, P-05, P-06, P-11, P-12) et l'intégration de la maquette. Reste attribué : M2 → T-04 (déploiement continu : pipeline, images, scripts, retour arrière et essai local livrés dans sa PR ; le premier déploiement sur la machine de recette a réussi le 3 décembre 2026). Le reste du pool (P-02 à P-04, P-07 à P-10, P-13) se répartit selon les règles ci-dessus.

> ⏳ **À compléter par chaque candidat** : dans son propre dossier, mettre en avant ses features (ci-dessus) et ce qu'il en défendra seul à l'oral.

### 4.4 Conventions Git et protection de `main` ✅

- **Une branche par tâche**, nommée `<type>/<ID>-<description>` (ex. `ci/T-00-ci-et-tests-unitaires`, `docs/C-02-maquettes-enchainement-ecrans`), créée depuis un `main` à jour.
- **Conventional Commits** ; le titre de la PR devient le message du commit (squash merge) et il est vérifié en CI (`pr-title`).
- **Protection de `main`** : PR obligatoire, approbation de l'autre membre, contrôles `ci-success` et `pr-title` exigés, historique linéaire, pas de push forcé, aucune exception même pour les administrateurs ; tags `v*` protégés.
- **Sécurité du dépôt** : A2F sur les comptes, Dependabot, secret scanning et push protection, aucun `.env` versionné (seuls les `.env.example`).

### 4.5 Historique réel ✅

Les PR qui ont structuré le projet (l'historique complet des 24 PR et l'avancement jour par jour sont en [annexe E](#annexe-e--historique-complet)) :

| PR | Contenu | Issue |
|---|---|---|
| #37 | CI GitHub Actions et premiers tests unitaires | T-00 (#2) |
| #38 | Modélisation des données, architecture, 8 ADR, analyse DICP | C-03 (#4, fermée) |
| #44 | Schéma PostgreSQL, contraintes, comptes SGBD, jeu d'essai, sauvegarde et restauration | T-01 (#5, fermée) |
| #45 | Fonctions et triggers PL/pgSQL défensifs, test de concurrence sur la dernière clé | T-02 (#8, fermée) |
| #47 | Authentification JWT, jeton de rafraîchissement rotatif et RBAC | F-03 (#9, fermée) |
| #49 | Clés de licence : import CSV, chiffrement AES-256-GCM, empreinte HMAC, révélation journalisée | F-08 (#13, fermée) |
| #51 | Commande transactionnelle : réservation des clés, annulation, historique, test de concurrence sur la dernière clé | F-06 (#15, fermée) |
| #53 | Paiement simulé (Strategy), idempotence, anti-fraude « Équilibré » (RG-14) | F-07 (fermée) |
| #54 | CI complète : PHPStan niveau 8, Semgrep, couverture à seuil bloquant, audits | T-03 (#14, fermée) |
| #68 | Intégration de la maquette : thème sobre, tunnel E04 à E08, espace client E09 et E10 (profil, A2F facultative, export et suppression du compte), back-office E11 à E16 (tableau de bord, import de clés, modération des avis, comptes et rôles, journal), avis sur la fiche jeu ; API correspondantes | C-02 (#3), P-01, P-05, P-06, P-11, P-12 |
| #70 | Tests de sécurité des nouvelles routes, en-têtes de sécurité, scan OWASP ZAP en CI sur une stack « type recette » | P-02 (#20, fermée) |
| #71 | Tests de bout en bout Playwright (achat FR / EN, A2F, import de clés) sous Chromium, Firefox et WebKit, audit axe ; corrections relevées par ces tests | P-03 (#21, fermée) |
| #72 | Déploiement continu : images de production, déploiement en recette à chaque fusion, production sur tag, sauvegarde, retour arrière | T-04 (#6) |

Les comptes rendus quotidiens prévus au CDC §16.1 sont dans [`docs/cr/`](../cr/) : objectif du jour, PR fusionnées, difficultés et décisions, suite prévue. N'ayant pas été tenus au jour le jour, ils ont été **reconstitués le 02/12** à partir des PR et des décisions consignées ici ; ils sont tenus à jour depuis.

---

## 5. Spécifications fonctionnelles

### 5.1 Acteurs et cas d'utilisation ✅

| Acteur | Persona | Rôle |
|---|---|---|
| Visiteur | P1, P2, P3 | Consulte le catalogue |
| Client | P1, P2, P3 | Commande, révèle ses clés, dépose des avis |
| Gestionnaire | P4 | Catalogue, offres, import de clés |
| Modérateur | P6 | Modération des avis |
| Administrateur | P5 | Comptes et rôles, audit, commandes suspectes |
| PSP simulé, serveur SMTP | — | Systèmes externes |

Diagrammes : [cas d'utilisation global](../uml/exports/uc-global.svg), [front-office](../uml/exports/uc-front-office.svg), [back-office](../uml/exports/uc-back-office.svg).

### 5.2 Maquettes et enchaînement des écrans ✅

16 écrans (E01 à E16) sont spécifiés ; chacun est relié aux user stories, aux besoins et aux personas qui le justifient, avec ses points RGAA ([inventaire](../maquettes/ecrans.md)).

- **Schéma d'enchaînement** en PlantUML ([source](../maquettes/enchainement-ecrans.puml), [SVG](../maquettes/enchainement-ecrans.svg)) :

![Enchaînement des écrans de SideKey](../maquettes/enchainement-ecrans.png)

- **Maquettes interactives et wireframes dans Penpot**, outil libre et open source. La page « Maquettes interactives » relie les **19 écrans** (les 16 écrans du CDC, plus les sous-écrans du profil et de la sécurité) par **180 liens** et deux parcours jouables : « Parcours d'achat » (E01 → E08) et « Back-office » (connexion A2F → E11 → E16). La page « Wireframes » reprend les mêmes 19 écrans en gris, sans style, pour valider la structure avant le visuel.
- **Thème sobre** : fond clair, un seul accent bleu (#3346C8), états écrits en texte et en couleur ; chaque couleur de texte vérifiée à au moins 4,5:1 sur son fond (RGAA 3.2). Le choix d'un thème plus vif, inspiré des sites de vente de clés, a été écarté : il dégradait les contrastes et chargeait l'écran.
- **Contrôle de périmètre** : la maquette a été relue écran par écran contre le MPD et le CDC ; elle n'ajoute **aucun champ en base ni aucune fonctionnalité** hors backlog (les écrans du pool, comme E11 ou E15, correspondent à P-12 et P-01).
- 📝 Préparés : [spécification des écrans mobiles](../maquettes/mobile.md) (E02, E03, E04, E07), [textes FR → EN](../maquettes/traduction-en.md) du parcours E01 → E08, [grille de revue persona](../maquettes/revue-persona.md).
- ⏳ Reste : la **revue persona** à deux avec la grille.

- ✅ **Réalisé dans le front** : **E05** connexion / inscription (F-03), `front/src/features/auth/` ; routes `/connexion` et `/inscription`. Accessibilité : étiquettes visibles reliées aux champs, `autocomplete` adapté (`username`, `current-password`, `new-password`, `given-name`, `family-name`, `email`), erreurs reliées par `aria-describedby` et `aria-invalid`, résumé des erreurs annoncé (`role="alert"`) et focalisé, vue active signalée par `aria-current`, décompte de caractères annoncé poliment, aucune limite de temps, mot de passe affichable. FR et EN complets.
- ✅ **E05, seconde étape (F-04)** : saisie du code (TOTP ou code de secours, `autocomplete="one-time-code"`), **enrôlement** obligatoire pour le back-office (QR code avec texte alternatif, clé de saisie manuelle pour qui ne peut pas scanner, instructions numérotées), **dix codes de secours montrés une seule fois** ; le titre de chaque étape reçoit le focus, les erreurs sont reliées au champ, aucune limite de temps côté utilisateur. Le jeton intermédiaire, le secret et les codes ne vivent qu'en mémoire du composant.

- ✅ **Réalisés dans le front** : **E02** catalogue (`/catalogue`) et **E03** fiche jeu (`/jeux/:slug`), F-01, `front/src/features/catalogue/`. E02 : grille paginée par 20, filtres plateforme / genre / prix / PEGI / recherche / tri regroupés en `fieldset` + `legend`, **critères reflétés dans l'URL** (lien partageable, bouton « précédent »), nombre de résultats annoncé dans une région `aria-live`, message explicite si aucun résultat, pagination en vrais liens. E03 : jaquette, description FR / EN, éditeur, **PEGI écrit en texte**, offres par plateforme avec prix et **stock en toutes lettres** (« 12 clés disponibles »), note moyenne, ajout au panier (API F-05). FR et EN complets.

- ✅ **Réalisé dans le front** : **E12** « Jeux et offres » (F-09), `front/src/features/admin/` ; routes `/admin/jeux`, `/admin/jeux/nouveau`, `/admin/jeux/:id`, `/admin/editeurs` et `/admin/plateformes`. La liste des jeux (inactifs compris) est un **tableau avec légende et en-têtes de colonnes**, recherche et statut reflétés dans l'URL, pagination en vrais liens. Le formulaire du jeu porte les descriptions **FR et EN**, les genres dans un `fieldset` + `legend`, et relie les erreurs de l'API (422) à leurs champs dans une alerte qui reçoit le focus. **Jaquette** : sélecteur limité au WebP, contraintes écrites dans l'aide du champ, refus immédiat d'un autre type ou d'un fichier trop lourd. **Offres** : tableau par plateforme, prix affiché sans calcul, et, si un collègue a enregistré avant, un **message de conflit explicite (409)** « Offre modifiée par un collègue » avec l'action proposée **« Recharger l'offre »**, la saisie en cours restant visible. La suppression et la désactivation se font **en deux temps** (question posée, focus déplacé sur « Confirmer », Échap annule) plutôt que par une boîte de dialogue du navigateur. Le lien « Administration » n'apparaît qu'avec la permission ; la garde du front **masque** l'interface sans rien autoriser (l'API répond 403). FR et EN complets.

- ✅ **Réalisé dans le front** : **E14** « Commandes et file « à vérifier » » (F-10), `front/src/features/admin/` ; routes `/admin/commandes` et `/admin/commandes/:reference`. Liste en **tableau avec légende**, recherche par début de référence et filtre de statut dans un formulaire de recherche étiqueté, reflétés dans l'URL ; le nombre de commandes « à vérifier » est annoncé en tête, et ce filtre trie les plus anciennes d'abord (premier arrivé, premier traité), statut écrit en texte dans un badge (pas seulement une couleur). Détail : client, lignes, paiement (quatre derniers chiffres seuls), **historique des statuts** avec auteur, et, pour l'administrateur, « Valider » et « Refuser et rembourser » **confirmés en deux temps**, la question rappelant l'effet (« clés livrées au client » ou « remboursée, clés remises en stock »). Le gestionnaire voit la même page **en lecture seule** : les boutons n'existent pas pour lui (l'API répondrait 403). La navigation du back-office n'affiche que les entrées permises par les droits de la session. FR et EN complets.

- ✅ **Maquette intégrée dans le front (C-02, #68)** : le thème sobre s'applique à tout le site (en-tête avec recherche et panier, accueil E01 avec sélections « Nouveautés » et « Les mieux notés »). Écrans ajoutés :
  - **E04** panier (`/panier`) : quantités modifiables, retrait annoncé, total relu par l'API ;
  - **E06 à E08** tunnel (`/commande`, `/commande/:reference/paiement`, `/commande/:reference/confirmation`), derrière la connexion avec retour à la page demandée : étapes numérotées, case « 18 ans ou plus » proposée **seulement si l'API la réclame** (PEGI 18), minuteur de réservation lisible et annoncé à 5 et 1 minute, bandeau « paiement fictif » et cartes de test, erreurs reliées aux champs, clé d'idempotence par tentative ; la confirmation distingue « payée » et « à vérifier » ;
  - **E09** Mes clés (`/compte/cles`) : clé révélée à la demande, masquable, copiable, et lien « Donner un avis » vers la fiche du jeu ;
  - **E10** profil (`/compte/profil`) : nom, e-mail (mot de passe actuel exigé pour le changer), langue ; A2F facultative (P-06 : enrôlement, codes de secours, retrait par mot de passe **et** code) ; export de ses données en JSON et suppression du compte par anonymisation (P-05), confirmée par le mot de passe ;
  - **E03** complétée par les **avis** (P-01) : avis publiés, formulaire réservé à l'acheteur (note en boutons radio étiquetés, compteur de caractères, statut et motif de refus visibles par l'auteur) ;
  - **E11** tableau de bord (P-12) : quatre indicateurs écrits en texte, ventes sur 7 jours en barres **avec leur tableau de données** (RGAA 1.8), offres sous leur seuil ;
  - **E13** import de clés : choix du jeu puis de l'offre, fichier CSV, rapport ligne à ligne sans aucune valeur de clé ;
  - **E15** modération des avis (P-01) : file par statut avec compteurs, plus anciens d'abord, publication, refus ou masquage **avec motif obligatoire** ;
  - **E16** comptes et rôles, et journal d'audit (P-11) : recherche, rôle changé par une liste (son propre rôle n'est pas modifiable), A2F « requise à la connexion » signalée pour un rôle du back-office ; journal filtrable par action, auteur et dates.

  Le menu du back-office ne montre que les sections permises par la session ; `/admin` ouvre le tableau de bord pour qui peut consulter les commandes. FR et EN complets.

Deux écrans représentatifs, capturés dans l'application en fonctionnement (les autres sont en [annexe D](#annexe-d--captures-décran)) :

![E03 : fiche jeu, offres par plateforme avec stock écrit, PEGI et avis](captures/E03-fiche-jeu.png)

![E07 : paiement, étapes du tunnel, minuteur de réservation et carte de test](captures/E07-paiement.png)

### 5.3 Exigences transverses ✅

| Domaine | Exigences principales |
|---|---|
| **Accessibilité (RGAA 4)** | Contrastes AA, navigation clavier, focus visible, labels et erreurs reliés aux champs, `lang` mis à jour, PEGI et stock écrits en texte |
| **RGPD** | Minimisation (pas d'adresse, pas de date de naissance), durées de conservation (anonymisation après 3 ans d'inactivité, 10 ans pour les pièces comptables, 6 mois à 1 an pour les journaux), export et suppression du compte, hébergement UE |
| **Éco-conception (RGESN)** | Images WebP en différé, pagination, cache Redis, une seule police ; cible page < 1 Mo et EcoIndex B |
| **Multilingue** | FR / EN uniquement ; interface, erreurs de l'API, e-mails et contenus du catalogue traduits ; test CI si une clé manque |

**Éco-conception mise en œuvre (F-01, RGESN)** : choix faits pour que le catalogue pèse peu, côté réseau comme côté serveur.

| Levier | Mise en œuvre | Effet |
|---|---|---|
| Images | `loading="lazy"`, `decoding="async"`, `width` et `height` déclarés sur chaque jaquette ; format WebP ; aucune image décorative ; une jaquette absente ou en erreur est remplacée par un bloc de texte | Une image hors écran n'est pas téléchargée ; pas de décalage de mise en page ; zéro octet pour un jeu sans jaquette |
| Pagination | 20 jeux par page, jamais le catalogue entier ; une page au-delà du dernier résultat n'exécute pas la requête de lecture | Charge réseau et SQL bornées, quelle que soit la taille du catalogue |
| Cache | Redis côté serveur (5 min) ; `Cache-Control: public, max-age=60` (liste, fiche) et 300 s (filtres) avec `Vary: Accept-Language` côté HTTP | Une lecture répétée ne touche ni PostgreSQL ni le serveur d'application quand un cache intermédiaire s'en charge |
| Charge de calcul | Pas de bibliothèque de recherche ni de requête plein texte : un `LIKE` sur quelques dizaines à quelques milliers de titres ; recherche déclenchée à la validation du formulaire, pas à chaque frappe | Aucune requête par touche pressée |
| Données transférées | DTO de sortie minimaux (une carte = 9 champs), prix et libellés déjà calculés par le serveur, aucun champ inutilisé | Réponses de liste de l'ordre de quelques ko |
| Front | Une seule dépendance ajoutée par F-03 pour le routage (`react-router-dom`) ; F-01 n'en ajoute aucune ; police système, pas de bibliothèque de composants (bundle : 112 ko compressés) | Page légère, rendu rapide sur mobile |

---

## 6. Spécifications techniques

### 6.1 Stack et justification ✅

| Couche | Choix | Besoins couverts | Alternative écartée |
|---|---|---|---|
| API | **Symfony 7.4 LTS**, PHP 8.4 | BX-03, BX-15, BX-16, BX-18, BX-22 | Laravel : couches moins explicites |
| ORM | Doctrine ORM + Migrations | BX-03, BX-14, BX-21 | SQL écrit à la main partout |
| Front | **React 19** + Vite + TypeScript | BX-01, BX-04, BX-08 | Rendu serveur Twig |
| SGBDR | **PostgreSQL 17** | BX-03, BX-19 | MySQL : rôles et PL moins riches |
| NoSQL | **Redis 8** (clé/valeur) | BX-01, BX-04, BX-15 | MongoDB : pas de besoin identifié |
| Authentification | JWT + jeton de rafraîchissement + A2F TOTP | BX-03, BX-07, BX-18 | Session serveur, A2F par SMS |
| Conteneurs | Docker Compose | BX-21, BX-23 | Installation locale |
| CI/CD | GitHub Actions | BX-22, BX-23 | GitLab CI |

Chaque décision structurante est tracée dans un **ADR** (contexte, options étudiées, décision, conséquences) : [index des 11 ADR](../adr/README.md) (l'ADR-0009, ajouté par T-03, justifie les outils de la CI complète ; l'ADR-0010, ajouté par T-04, justifie l'hébergement de la recette ; l'ADR-0011, ajouté par L-02, celui de la production de la v1).

### 6.2 Architecture en couches ✅

```text
Navigateur (SPA React)
   │  HTTPS, JSON, jeton d'accès en mémoire
   ▼
API REST Symfony
   ├── Présentation : contrôleurs, DTO validés, codes HTTP
   ├── Métier       : services, Voters (RBAC, propriété), transactions, anti-fraude, audit
   └── Données      : repositories Doctrine, appels PL/pgSQL, client Redis, chiffrement
   ▼                         ▼
PostgreSQL (référence)     Redis (paniers, réservations, jetons, compteurs, cache)
```

Chaque couche ne dépend que de la couche inférieure ; les règles de dépendance sont vérifiées en revue. Détail, cycle de vie d'une requête et contrat d'erreurs : [architecture en couches](../architecture/architecture-couches.md) · diagrammes [composants](../uml/exports/archi-couches.svg) et [déploiement](../uml/exports/deploiement.svg).

**Rôle de chaque couche et stratégie de sécurité.** La défense est en profondeur : chaque couche a ses propres contrôles et ne fait pas confiance à la précédente.

| Couche | Rôle | Ce qu'elle ne fait pas | Contrôles de sécurité |
|---|---|---|---|
| SPA React | Affichage, routage, i18n, accessibilité | Aucun prix calculé, aucune règle, aucun secret | Échappement JSX, jeton d'accès en mémoire seulement, aucun secret dans le bundle |
| Proxy Nginx | TLS, routage, fichiers statiques | Aucune logique applicative | HTTPS, CSP stricte, COOP / CORP / COEP, taille des requêtes bornée, rien d'exécutable sous `/media/` |
| Présentation | Routes, DTO, codes HTTP | Aucune règle, aucun accès direct aux données | Authentification JWT, validation des DTO, limitation de débit, erreurs sans détail technique |
| Métier | Règles de gestion, transactions, audit | Aucune connaissance de HTTP | Voters (RBAC et propriété, anti-IDOR), A2F exigée pour le back-office, anti-fraude, journal d'audit |
| Accès aux données | SQL, PL/pgSQL, Redis, chiffrement | Aucune décision d'autorisation | Requêtes paramétrées, compte `sk_app` à moindre privilège, chiffrement AES-GCM des clés |
| SGBD | Persistance, intégrité | — | Contraintes, triggers défensifs, droits par rôle, sauvegardes |

Les deux règles de dépendance essentielles (un contrôleur n'appelle jamais un repository ; un service ne connaît pas HTTP) sont **vérifiées par Semgrep en CI** : une PR qui les viole est bloquée.

**Patrons de conception** : Repository, DTO, Service Layer, Strategy (fournisseur de paiement), Factory, Observer (événements Symfony), Command (Messenger).

### 6.3 Modélisation UML ✅

17 diagrammes PlantUML versionnés (`docs/uml/src/`), exportés en PNG et SVG par `make uml` : cas d'utilisation, classes du domaine, états (commande, clé de licence), séquences (achat concurrent, paiement, connexion JWT, révélation de clé, import de clés). Index : [docs/uml](../uml/README.md).

### 6.4 Base de données relationnelle ✅

- **MCD** de 20 entités et 26 associations, **MLD** de 21 tables, **MPD** PostgreSQL 17 avec types, contraintes, index partiels et triggers : [modèle de données commenté](../architecture/modele-donnees.md), [MCD](../uml/exports/mcd.svg), [MLD](../uml/exports/mld.svg), [MPD](../uml/exports/mpd.svg).
- **Contraintes clés** : empreinte HMAC unique par clé, une seule offre active par couple jeu × plateforme (index unique partiel), `CHECK (quantite BETWEEN 1 AND 10)`, colonne `version` pour le verrouillage optimiste.
- **Comptes SGBD à moindre privilège** : `sk_owner` (migrations), `sk_app` (API, sans `DELETE` sur les clés, commandes, paiements et audit), `sk_reporting` (lecture de vues sans données personnelles), `sk_backup`.
- **Objets PL/pgSQL défensifs** (T-02) : `fn_reserver_cles`, `fn_valider_commande` (idempotente), `fn_liberer_reservations_expirees`, `fn_annuler_commande` (F-06), `fn_refuser_commande` (F-10 : clés remises en stock, paiement `REMBOURSE`, commande `REMBOURSEE`, d'un bloc) ; triggers de transitions de statut (§6.4 du CDC), d'historique, de protection des clés vendues et d'immuabilité du journal d'audit et de l'historique. Paramètres vérifiés, `SECURITY INVOKER`, `search_path` figé, `EXECUTE` pour `sk_app` seulement, codes d'erreur `SK001` à `SK005` traduits en HTTP 409 par l'API ([modèle de données §4.4](../architecture/modele-donnees.md), extrait §8.1).
- **Règles du relationnel** : le modèle est en **3ᵉ forme normale** : aucune valeur multivaluée (genres et rôles passent par des tables de jointure), toutes les dépendances fonctionnelles partent de la clé. Deux dénormalisations sont **assumées** : `commande.montant_total`, figé au moment de la commande (RG-11), et `cle_licence.statut`, donnée de concurrence lue et écrite sous verrou sans jointure ; des triggers et des `CHECK` empêchent les incohérences.
- **Règles de nommage** (CDC §9.1) : `snake_case` au singulier, `id` pour la clé primaire, `<table>_id` pour une clé étrangère, préfixes `pk_`, `fk_`, `uq_`, `ck_`, `ix_`, `trg_` et `fn_`, colonnes `cree_le` et `modifie_le`. Les noms sont en français, comme le domaine métier ; les tests SQL de la CI échouent si une contrainte attendue manque.
- **Jeu d'essai** (T-01) : 40 jeux FR / EN, 60 offres, 500 clés dans tous les états, 20 utilisateurs de tous rôles, commandes dans chaque statut ; sauvegarde `pg_dump -Fc` et restauration `pg_restore --clean`.

- **Preuves automatisées** (job CI « database ») : migrations sur base vide, tests SQL des contraintes, des droits, des fonctions et des triggers (cas d'erreur et cas nominaux), sauvegarde puis restauration comparée table par table, scénario de concurrence à deux sessions, annulation complète des migrations.

### 6.5 Validation de la conception (C-03) ✅

La conception (issue C-03, #4) a été livrée par la PR #38, relue et approuvée, CI verte. Ses critères d'acceptation ont été revérifiés dans le dépôt le 24/11/2026 :

| Critère | Vérification |
|---|---|
| Sources PlantUML versionnées avec leurs exports | ✅ 17 sources, chacune avec son export PNG et SVG |
| MCD, MLD et MPD cohérents | ✅ jeu, éditeur, plateforme, utilisateur, commande, ligne de commande et clé de licence présents aux trois niveaux |
| Séquence de l'achat concurrent | ✅ `seq-achat-concurrent`, avec `FOR UPDATE SKIP LOCKED` |
| ADR des choix structurants | ✅ 8 ADR au statut « Accepté » (Symfony + React, PostgreSQL + Redis, JWT, chiffrement, hébergement UE, couches, PlantUML, paiement simulé) |
| DICP et patrons de sécurité | ✅ [dicp.md](../securite/dicp.md), [security-patterns.md](../securite/security-patterns.md) |

**Décisions prises par le binôme le 24/11/2026** sur les points restés ouverts (détail : [modèle de données §7](../architecture/modele-donnees.md)) :

| # | Point | Décision |
|---|---|---|
| 1 | Langue d'un avis | Détectée automatiquement à partir du commentaire, côté serveur et sans service externe ; à défaut, langue de l'utilisateur (P-01) |
| 2 | Langue de la commande | Conservée : langue au moment de l'achat, utilisée pour l'e-mail et la preuve (F-06) |
| 3 | Purge du journal d'audit | Conservation 12 mois (RGPD, recommandation CNIL) ; purge automatisée en v2 |
| 4 | Codes de secours A2F | 10 codes régénérés en bloc à chaque activation de l'A2F, anciens supprimés (F-04) |

Aucune de ces décisions ne change la structure des tables : T-01 peut démarrer.

Les points de la définition de terminé liés au code (tests, FR / EN, validation par couche, déploiement en recette) ne s'appliquent pas à un ticket de conception.

### 6.6 NoSQL : Redis ✅ conception · ✅ implémentation (F-05, F-03, F-01, F-04, F-06, F-07)

| Usage | Clé | TTL |
|---|---|---|
| Panier | `cart:{userId}` / `cart:anon:{uuid}` | 7 j / 24 h |
| Réservation des clés | `resa:{commandeId}` | 15 min |
| Jetons de rafraîchissement | `refresh:{jti}` → `userId:familleId` ; `refresh:used:{jti}` → `familleId` ; `refresh:family:{familleId}` (ensemble) | 7 j |
| Révocation des jetons d'accès | `jwt:deny:{jti}` ; `jwt:deny:fam:{familleId}` | durée restante / 15 min |
| Limitation de débit, anti-fraude | `rl:login:{ip}`, `rl:register:{ip}`, `rl:a2f:{userId}`, `rl:pay:{userId}`, `fraud:keys24h:{userId}` (ensemble trié), `fraud:fails:{userId}`, `fraud:block:{userId}` | 15 min / 1 h / 15 min / 1 h / 24 h / 1 h / 1 h |
| Idempotence du paiement | `idem:{empreinte}` (SHA-256 du client et de sa clé) | 24 h |
| Code TOTP déjà utilisé | `a2f:used:{userId}:{pas}` | 120 s |
| Cache catalogue | `cache:jeu:{slug}:{langue}`, `cache:jeux:v{n}:{langue}:{empreinte}`, `cache:filtres:v{n}:{langue}`, `cache:jeux:version` | 5 min (le compteur de version n'expire pas) |

Principe : **aucune donnée de référence dans Redis** ; sa perte coûte des paniers et des sessions, jamais une commande ni une clé.

**Réalisé (F-05)** :
- **Panier** (`RedisPanierStore`) : un hash par panier (offre → quantité). Écriture et expiration partent dans une même transaction `MULTI` / `EXEC`, et chaque écriture repousse l'expiration : un panier abandonné disparaît seul, sans tâche de purge. Le panier ne contient que des identifiants et des quantités ; prix, titres et stock sont relus dans PostgreSQL à chaque affichage, et le total est calculé côté serveur (RG-11).
- **Règles** (`PanierService`) : 5 clés au plus par offre (RG-14), jamais plus que le stock disponible, 20 offres au plus ; une offre retirée de la vente ou en rupture disparaît du panier et le client en est informé.
- **Visiteur** : panier identifié par un cookie opaque (uuid aléatoire), `HttpOnly`, `Secure`, `SameSite=Strict` ; une valeur forgée est ignorée et ne peut pas désigner une autre clé Redis.
- **Réservation** : minuteur `resa:{commandeId}` aligné sur l'échéance de la commande ; l'expiration réelle reste en base, appliquée chaque minute par une tâche planifiée (Symfony Scheduler, service `worker`) qui appelle `fn_liberer_reservations_expirees`.
- **Tests** : composant Redis contre un vrai serveur (TTL, expiration réelle, transaction), accès SQL sur la base de test, API de bout en bout ; PostgreSQL et Redis tournent dans la CI.

**Réalisé (F-06)** :
- **Minuteur de commande** : `resa:{commandeId}` est posé **après** le `COMMIT` de la commande, avec l'échéance de la base ; il donne les secondes restantes au client et il est supprimé à l'annulation. Si Redis ne répond pas, la commande reste valable et l'échéance en base fait foi : Redis ne décide jamais d'une vente.
- **Panier vidé et cache invalidé** après validation (stock modifié), pour que le catalogue n'affiche pas une clé déjà réservée.

**Réalisé (F-04)** :
- **Code TOTP à usage unique** (`RedisUsageUniqueTotp`) : `a2f:used:{userId}:{pas}` posé avec `SET NX EX 120` : le contrôle et l'écriture sont un seul ordre atomique, donc deux requêtes simultanées avec le même code ne passent pas toutes deux. 120 s couvrent la fenêtre de ±1 pas (90 s).
- **Limitation** `rl:a2f:{userId}` : même compteur à fenêtre fixe que `rl:login:{ip}` (5 tentatives par 15 min), par compte puisque le jeton intermédiaire identifie l'utilisateur.

**Réalisé (F-01)** :
- **Cache du catalogue** (`RedisCatalogueCache`, interface `CatalogueCache`) : lecture directe (*cache-aside*), valeurs en **JSON** (jamais de `serialize()` PHP) avec TTL de 5 minutes. Une fiche = une clé par langue (`cache:jeu:{slug}:{langue}`). Une liste filtrée = `cache:jeux:v{n}:{langue}:{empreinte}` où `{empreinte}` est le SHA-256 des critères normalisés (ordre des cases, casse et espaces ignorés) : seules des valeurs validées (slug conforme, langue de l'énumération, empreinte) entrent dans une clé.
- **Invalidation** : `invaliderJeu(slug)` supprime la fiche dans les deux langues ; `invaliderListes()` **incrémente** `cache:jeux:version` : toutes les listes et valeurs de filtres deviennent caduques en une opération O(1), les anciennes entrées expirant seules par TTL (aucun `SCAN` ni `DEL` en masse). Toute écriture du catalogue appelle les deux ; c'est le cas du back-office depuis F-09 (jeu, éditeur, plateforme, offre, jaquette, y compris l'**ancienne adresse** d'un jeu dont le slug change), prouvé par un test qui lit la fiche publique avant et après chaque écriture avec un vrai Redis ; le TTL de 5 minutes n'est qu'un filet de sécurité. Documenté dans `architecture-couches.md` §7.
- **Disponibilité d'abord** : si Redis ne répond pas, les lectures renvoient « absent », les écritures sont ignorées et l'incident est journalisé ; le catalogue se lit alors directement en base. À l'inverse de l'authentification (qui refuse), le cache n'est qu'une optimisation de données publiques.
- **Un 404 n'est jamais mis en cache**, et un slug mal formé ne touche ni la base ni Redis : un client ne peut pas inonder Redis de clés.
- **Tests** : composant Redis contre un vrai serveur (clés, TTL réel, invalidation, entrée corrompue ou à objet sérialisé, Redis arrêté), API de bout en bout (la fiche reste celle du cache malgré une modification en base, puis se rafraîchit après invalidation).

**Réalisé (F-03)** :
- **Jetons de rafraîchissement** (`RedisStockRefresh`) : le jeton opaque n'est **jamais** une clé Redis, seule son empreinte SHA-256 l'est (`{jti}` ci-dessus) : un export de Redis ne livre aucune session utilisable. La rotation est un **script Lua** exécuté d'un bloc par Redis : le jeton actif est supprimé, un marqueur `refresh:used:{jti}` le remplace, son successeur hérite du compte et de la famille. Deux requêtes simultanées avec le même jeton ne peuvent donc pas réussir toutes les deux.
- **Réutilisation d'un jeton consommé** : le marqueur `used` le trahit ; le script supprime alors tous les jetons actifs de la famille (`refresh:family:{id}`) et le service pose `jwt:deny:fam:{id}`, de sorte que les jetons d'accès déjà émis pour cette session sont refusés eux aussi (15 min au plus).
- **Révocation des jetons d'accès** (`RedisRevocationJwt`) : `jwt:deny:{jti}` pour la durée restante du jeton (déconnexion), sans trace une fois le jeton expiré. Si Redis ne répond pas, le jeton est refusé (Fail Securely, ADR-0003).
- **Limitation de débit** (`RedisLimiteurDebit`) : compteur à fenêtre fixe, `INCR` et `EXPIRE` dans un script Lua (jamais de compteur sans expiration), 10 connexions par fenêtre de 15 min et par adresse (`rl:login:{ip}`), 5 créations de compte par heure (`rl:register:{ip}`). Au-delà : 429 avec `Retry-After`. Une adresse qui n'est pas une IP valide ne devient jamais une clé.
- **Tests** : trois classes d'intégration contre un vrai Redis (TTL de 7 j, expiration réelle, rotation, réutilisation, famille, entrées forgées refusées avant toute clé).

### 6.7 Concurrence et transactions ✅ conception · ✅ implémentation (F-06)

**Cas de référence : deux clients achètent la dernière clé en même temps.**

```sql
SELECT id FROM cle_licence
 WHERE offre_id = $1 AND statut = 'DISPONIBLE'
 ORDER BY id LIMIT $2
 FOR UPDATE SKIP LOCKED;
-- moins de lignes que demandé → exception → ROLLBACK « stock insuffisant »
```

`SKIP LOCKED` fait ignorer à la seconde transaction les lignes déjà verrouillées par la première : un seul client obtient la clé, sans doublon ni interblocage. Diagramme : [séquence de l'achat concurrent](../uml/exports/seq-achat-concurrent.svg). Pour deux gestionnaires qui modifient la même offre, un **verrouillage optimiste** (colonne `version`) refuse la seconde sauvegarde avec un HTTP 409. Le PSP simulé est appelé **hors transaction** pour ne pas garder de verrous pendant un appel externe.

**Mise en œuvre (F-06).** `POST /api/commandes` transforme le panier en commande dans **une seule transaction** (`CommandeRepository::creer`) :

| Étape | Instruction | Pourquoi |
|---|---|---|
| 1 | `SET TRANSACTION ISOLATION LEVEL READ COMMITTED` | Niveau choisi et écrit explicitement (CDC §10.3) |
| 2 | `SELECT … FROM utilisateur … FOR UPDATE` | Deux requêtes du même client (double clic, deux onglets) passent l'une après l'autre : la seconde voit la commande en attente et reçoit un 409 |
| 3 | `SELECT … FROM offre … FOR SHARE` | Le prix lu est celui qui est enregistré dans la ligne (RG-05) ; le montant est calculé ici, en centimes (RG-11) |
| 4 | `INSERT` commande et lignes, puis `fn_reserver_cles` par ligne, offres triées | `FOR UPDATE SKIP LOCKED` sur les clés ; offres verrouillées toujours dans le même ordre, donc sans interblocage |
| 5 | `COMMIT`, ou `ROLLBACK` de tout au premier `SK001` | Tout ou rien : aucune ligne sans clé, aucune clé réservée pour une commande annulée |

**Pourquoi READ COMMITTED et pas SERIALIZABLE.** Chaque décision repose sur une ligne verrouillée, que PostgreSQL relit à jour après l'attente : la sérialisation n'apporterait rien ici, sinon des échecs de sérialisation à rejouer côté application pour des transactions qui ne se gênent pas. Les effets dans Redis (minuteur de 15 min, panier vidé, cache du catalogue invalidé) n'ont lieu qu'après le `COMMIT` ; s'ils échouent, la commande reste valable.

**Preuve.** `AchatDerniereCleTest` lance **8 processus PHP indépendants** (noyau Symfony et connexion PostgreSQL chacun) qui commandent la dernière clé au même instant, derrière une barrière (verrou consultatif PostgreSQL) : 1 commande, 1 clé réservée, 0 doublon, 0 ligne sans clé. Sur quatre exécutions, 6 ou 7 perdants ont été refusés à la réservation (`SK001`) et 0 ou 1 en relisant son panier après la vente : la course a bien lieu dans la transaction. Un second test, déterministe, tient la clé sous verrou sur une connexion et montre que la seconde ne l'attend pas (`SKIP LOCKED`) et n'écrit rien.

### 6.8 Environnement de développement ✅

`make init` lance toute la stack : PHP 8.4-FPM, Nginx, PostgreSQL 17 (bases `sidekey` et `sidekey_test`), Redis 8 avec mot de passe, Node 24 pour Vite. Les ports ne sont ouverts que sur `127.0.0.1`. Le front appelle `/api` sur sa propre origine et Vite relaie vers Nginx : pas de CORS en développement.

### 6.9 Déploiement continu en recette (T-04) et livraison en production (L-02) ✅

**Choix d'hébergement.** [ADR-0005](../adr/0005-hebergement-dans-l-ue.md) a fixé le principe (VPS dans l'UE) et écarté « le poste du binôme » faute d'URL stable. [ADR-0010](../adr/0010-recette-sur-la-machine-du-binome.md) le reprend pour la **recette seulement** : la machine du binôme est en France, sans adresse publique (connexion mobile) mais accessible par un réseau privé Tailscale, qui lui donne un nom stable : la recette n'est donc visible que depuis ce réseau, sans port ouvert sur Internet. Un runner auto-hébergé est écarté (le dépôt est public : un tiers pourrait y faire exécuter du code) ; la production de la v1 est la même machine ([ADR-0011](../adr/0011-production-v1-sur-la-machine-du-binome.md), voir ci-dessous), le temps que le projet n'a ni client ni budget d'hébergement.

**Chaîne.** Une fusion sur `main` dont `ci-success` est vert construit deux images (PHP-FPM sans Composer ni Xdebug ; Nginx avec la SPA compilée), les publie dans GHCR **étiquetées par le SHA**, puis déploie par SSH (à travers le réseau privé Tailscale que le runner GitHub rejoint le temps du job (nœud éphémère, accès limité aux trois ports de la machine ; `deploy-staging.yml` → `deploy.yml`). Sur la machine, `infra/scripts/deploy.sh` enchaîne : rôles SQL, **sauvegarde**, migrations Doctrine (compte `sk_owner`), jeu d'essai de recette, relance, puis des **tests de fumée** sur l'URL publique ; s'ils échouent, le workflow revient à la version précédente. Un tag `vX.Y.Z` (`release-production.yml`) reprend **les mêmes images** (aucune reconstruction) et attend l'approbation de l'autre membre (environnement `production`). Les secrets sont propres à chaque environnement GitHub (liste et générateur : [mode d'emploi](../exploitation/deploiement-et-retour-arriere.md)). Schéma : [diagramme de déploiement](../uml/exports/deploiement.svg).

**Essai local complet** (images construites localement, base vierge, Docker Desktop), 02/12/2026 :

| Opération | Mesure | Cible |
|---|---|---|
| Déploiement complet : base vierge, 12 migrations, jeu d'essai | 19 à 27 s | < 10 min après la fusion (ENF-13) |
| **Réel, sur la machine de recette** : fusion → application en ligne (3 décembre 2026) | 1 min 38 s | < 10 min après la fusion (ENF-13) |
| Retour arrière vers la version précédente (`rollback.sh`) | 10 s | — |
| Restauration de la base après destruction d'une table (`restore.sh`) | 12 s | RTO 1 h (ENF-14) |

**Ce que l'essai a révélé.** Cinq migrations Doctrine échouaient sur une base vide (SQLSTATE 42601 : `addSql()` passe par une requête préparée, que PostgreSQL limite à une commande) : jusque-là, seuls les fichiers SQL étaient joués, par `psql`. Corrigé, et verrouillé par un contrôle de CI qui rejoue toute la chaîne sur une base vide et compare l'empreinte du schéma (colonnes, contraintes, index, fonctions, triggers, droits) à celle des fichiers SQL. L'image de production a aussi montré des fichiers de dépendances de développement copiés par une règle `.dockerignore` trop large et un fichier de réglages PHP resté vide : un contrôle de l'image (ni Composer, ni Xdebug, ni PHPUnit, `display_errors` coupé) est désormais dans la CI.

**Limites assumées** (détail dans l'ADR-0010) : disponibilité d'un poste personnel, sauvegardes sur le même disque, Docker Desktop masque l'adresse des clients (la limitation de débit voit une seule adresse).

**Livraison en production (L-02).** Un tag `vX.Y.Z` sur un commit de `main` déclenche `release-production.yml` : le commit doit appartenir à `main` et ses images doivent déjà exister (construites par la recette pour ce commit), elles sont seulement étiquetées `vX.Y.Z`, **sans reconstruction**. L'environnement GitHub `production` attend l'**approbation de l'autre membre** avant tout déploiement. Le choix d'hébergement est tracé dans l'[ADR-0011](../adr/0011-production-v1-sur-la-machine-du-binome.md) : la production de la v1 est la pile de la machine de recette (aucun client réel, aucun budget d'hébergement), ce qui conserve la chaîne complète (tag, approbation, mêmes images, retour arrière). Conséquence assumée : recette et production ne sont pas séparées, les secrets restent dans le `.env` de la machine (`ENV_SUR_LA_MACHINE=true` : le workflow n'en envoie aucun) et une variable de dépôt `RECETTE_EN_PAUSE=true` suspend les déploiements automatiques pour figer la version livrée. **Restauration prouvée** : après chaque livraison, `scripts/test-restauration.sh` sauvegarde la base en service, la restaure dans une base temporaire du même serveur, compare le nombre de lignes de chaque table (version de migration comprise) et les droits, puis supprime la base temporaire, sans toucher à la base en service ; le résultat est dans le résumé de l'exécution. Notes de version : [v1.0.0](../versions/v1.0.0.md).

**Livraison réelle de la v1.0.0 (4 décembre 2026).** Tag posé sur le commit de la fusion de L-02, approbation de l'autre membre, puis (exécution n° 47285434030) : images étiquetées `v1.0.0` sans reconstruction, sauvegarde avant migration, migrations déjà à jour, application en service en **22 s**, sept tests de fumée verts, et **test de restauration réussi** : sauvegarde de 161 720 octets restaurée dans une base temporaire en **1 s** (3 s pour le test complet), **21 tables identiques**, droits conservés. Du démarrage du travail (après approbation) à sa fin : 1 min 8 s, très en deçà des 10 minutes de l'ENF-13. La base ne contenait que le jeu d'essai : le temps de restauration sur une base réelle serait plus long, la cible d'une heure (ENF-14) restant très largement tenable.

---

## 7. Sécurité

### 7.1 Analyse DICP ✅

| Critère | Niveau | Biens principaux | Mesures |
|---|---|---|---|
| Disponibilité | 2/4 | Catalogue, tunnel | Cache, sauvegardes, contrôles de santé, retour arrière |
| Intégrité | 3/4 | Commandes, clés, prix | Contraintes, triggers, transactions, montants calculés côté serveur |
| Confidentialité | **4/4** | **Clés**, identifiants, données personnelles | AES-256-GCM, argon2id, A2F, Voters, TLS |
| Preuve | 3/4 | Révélations, actions admin, paiements | Journal d'audit immuable, historique des commandes |

Analyse complète (biens, scénarios de menace, risque résiduel accepté) : [dicp.md](../securite/dicp.md).

### 7.2 Mesures par menace (OWASP Top 10) ✅

| Menace | Parade retenue |
|---|---|
| A01 Contrôle d'accès, IDOR | Voters Symfony (rôle et propriété), références UUID, back-office réservé aux rôles avec A2F |
| A02 Cryptographie | TLS, AES-256-GCM, argon2id, secrets hors dépôt |
| A03 Injection, XSS | Requêtes paramétrées (**règle Semgrep bloquante** contre le SQL concaténé), échappement JSX, CSP, HTML refusé dans les avis |
| A04 Conception | Anti-fraude, réservation avec TTL, idempotence du paiement |
| A05 Configuration | En-têtes de sécurité, aucune trace technique renvoyée, conteneurs sans root |
| A06 Composants vulnérables | Dependabot (Composer, npm, actions, Docker), `composer audit` et `npm audit` **bloquants en CI** pour la production, actions GitHub épinglées par empreinte de commit |
| A07 Authentification | JWT de 15 min, rotation du jeton de rafraîchissement, limitation de débit, A2F TOTP |
| A09 Journalisation | Audit sans mot de passe, clé ni carte |

Patrons de sécurité retenus (Authenticator, Authorization Enforcer, Input Validator, Encrypted Storage, Limited View, Fail Securely…) : [security-patterns.md](../securite/security-patterns.md).

### 7.3 Authentification ✅ conception · ✅ implémentation (F-03, F-04)

- **Jeton d'accès** JWT **RS256** de 15 min, gardé **en mémoire** dans la SPA (jamais dans `localStorage`, lisible en cas de XSS). Revendications : `sub` (UUID du compte), `jti`, `fam` (session), `typ` (portée), `iat`, `exp`, `roles` ; ni e-mail ni nom dans le jeton. La clé privée vit hors dépôt (`api/config/jwt/*.pem`, générée par `make jwt-keys`).
- **Jeton de rafraîchissement** opaque (256 bits tirés de `random_bytes`) de 7 jours, à usage unique avec rotation, dans un cookie `HttpOnly; Secure; SameSite=Strict; Path=/api/token/refresh`, stocké (empreinte SHA-256) et révocable dans Redis ; la réutilisation d'un jeton déjà utilisé révoque toute la famille, jetons d'accès compris.
- **CSRF** : les appels à l'API passent par l'en-tête `Authorization`, que le navigateur n'envoie pas tout seul ; seule la route de rafraîchissement, à cookie, reçoit une protection dédiée à trois barrières : `SameSite=Strict`, en-tête `Origin` obligatoire et conforme à `CORS_ALLOW_ORIGIN`, et **double soumission signée** (l'en-tête `X-CSRF-Token` doit égaler le cookie `sk_csrf`, et cette valeur doit être le HMAC-SHA256 du jeton de rafraîchissement présenté : un cookie injecté par un tiers ne passe pas). Une requête refusée **ne consomme pas** le jeton : un attaquant ne peut pas déconnecter la victime.
- **Mots de passe** : 12 à 128 caractères, tous caractères acceptés, liste locale de mots de passe triviaux, refus de l'identité du titulaire, hachage **argon2id**, pas d'expiration forcée (recommandations ANSSI et CNIL). Constat d'implémentation : l'algorithme `auto` de Symfony 7.4 produit du **bcrypt** (`$2y$13$…`), contrairement à ce que supposait le CDC ; il est donc nommé explicitement dans `security.yaml`, et un test d'intégration vérifie le préfixe `$argon2id$`. Les comptes du jeu d'essai (bcrypt) migrent vers argon2id à leur première connexion.
- **Limitation de débit** : 10 tentatives de connexion par 15 min et par adresse (`rl:login:{ip}`), 429 avec `Retry-After`.
- **Anti-énumération** : e-mail inconnu, compte désactivé et mauvais mot de passe renvoient le même 401 ; un hachage factice est toujours vérifié pour égaliser le temps de réponse.
- **Autorisation (RBAC)** : matrice du CDC §11.5 portée par l'énumération `Permission` et décidée par `RbacVoter` ; les rôles sont **relus en base à chaque requête** (un rôle retiré ou un compte désactivé perd l'accès immédiatement, sans attendre les 15 min). Refus par défaut (`access_control`) ; accès refusé = 403 générique.
- **A2F TOTP** (F-04) obligatoire pour GESTIONNAIRE, MODERATEUR et ADMIN, facultative pour les clients. Connexion **en deux étapes** : le mot de passe ne donne qu'un **jeton intermédiaire** (JWT de portée `a2f`, 5 min, `a2f: false`), sans refresh ni jeton d'accès. Il n'ouvre **que** `/api/connexion/a2f…` : le pare-feu refuse le jeton d'accès sur ces routes et le jeton intermédiaire partout ailleurs (`JwtSubscriber`, portée déduite de la route). Il est **révoqué après usage** (`jwt:deny:{jti}`) : pas de seconde session. Un rôle du back-office **sans A2F configurée** n'obtient qu'un jeton d'**enrôlement** : QR code (SVG en URI de données, affiché dans un `<img>`) et clé en texte, premier code pour confirmer, puis **10 codes de secours** montrés **une seule fois** ; la session n'est ouverte qu'à la fin.
- **Back-office fermé sans second facteur** : le jeton d'accès porte la revendication `a2f`, vraie seulement après vérification du code (ou renouvellement d'une session qui l'a passée). `RbacVoter` exige cette revendication pour **toute** permission du back-office (`Permission::estBackOffice()`, vrai par défaut pour toute nouvelle permission) : le rôle ne suffit plus. Les routes F-08 (`/api/admin/**`) en bénéficient sans modification.
- **Secret et codes** : secret TOTP de 160 bits chiffré en **AES-256-GCM lié au compte** (clé `TOTP_ENC_KEY`, distincte de celles des clés de licence) ; codes de secours de 50 bits (alphabet base32, `random_int`) **hachés en argon2id**, à usage unique (UPDATE conditionnel atomique), régénérés en bloc à l'activation. Un secret illisible (donnée factice du jeu d'essai, altération) compte comme un code faux, jamais comme un succès.
- **Tentatives limitées** : 5 par compte et par 15 min (`rl:a2f:{userId}`, 429 + `Retry-After`), codes de secours compris : un code à 6 chiffres ne se force pas. Un code TOTP **ne sert qu'une fois** (`a2f:used:{userId}:{pas}`, `SET NX`, 120 s) : un code intercepté puis rejoué dans sa fenêtre de ±1 pas est refusé. Journal d'audit : `A2F_ACTIVATION`, `A2F_ECHEC`, `A2F_CODE_SECOURS_UTILISE`, jamais une valeur secrète.
- **Constats d'implémentation** : (1) la taille de secret par défaut d'`otphp` est de 1024 bits (103 caractères), trop longue pour une saisie à la main : fixée à 160 bits (RFC 4226 §4) ; (2) une clé Redis de limitation `rl:a2f:…` était rejetée par la validation de F-03 (chiffre dans le préfixe) : corrigée avant tout usage.
- **Décisions de mise en œuvre** (une ligne chacune) : inscription avec e-mail déjà pris → 409, avec limitation par adresse (`rl:register:{ip}`) ; consentement exigé par le DTO mais non stocké (le schéma T-01 n'a pas de colonne dédiée) ; e-mail non vérifié à la création (l'envoi relève du ticket des e-mails) ; seul `a2f_active` déclenche la seconde étape dans F-03.
- Diagramme : [séquence de connexion JWT](../uml/exports/seq-connexion-jwt.svg) · décision : [ADR-0003](../adr/0003-jwt-et-jeton-de-rafraichissement.md) (§ « Mise en œuvre »).

### 7.4 Protection des clés de licence ✅ conception · ✅ implémentation (F-08)

Chiffrement **AES-256-GCM** avec IV aléatoire, clé maître dans un secret d'environnement ; unicité vérifiée par une **empreinte HMAC-SHA256** (le chiffré ne le permet pas, puisqu'il change à chaque chiffrement) ; déchiffrement uniquement pour le propriétaire d'une commande payée, et journalisé. Décision : [ADR-0004](../adr/0004-chiffrement-des-cles-de-licence.md) · séquence : [révélation d'une clé](../uml/exports/seq-revelation-cle.svg).

**Mise en œuvre (F-08).**

| Mesure | Où |
|---|---|
| Chiffré « version, IV, étiquette GCM, chiffré », lié à son offre (données associées) : altéré, tronqué ou recopié sur une autre offre, il est refusé | `Infrastructure/Crypto/ChiffreurClesAesGcm` |
| Deux secrets distincts de 32 octets (`LICENSE_KEY_ENC_KEY`, `LICENSE_KEY_HMAC_KEY`), vérifiés au démarrage du service | `config/services.yaml`, environnements GitHub |
| Empreinte HMAC de la forme canonique (majuscules, sans tirets) : « abcde-12345 » et « ABCDE12345 » sont un doublon | `Service/Cles/CleNormalisee` |
| Import CSV de 1 000 clés au plus, par lots de 500, doublons du fichier et du stock rejetés ligne à ligne, rapport sans aucune valeur de clé | `Service/Cles/ImportClesService`, `POST /api/admin/offres/{offreId}/cles` |
| Seuls les 4 derniers caractères sont gardés en clair (colonne `suffixe`), pour l'affichage masqué du back-office : choix du binôme | `api/sql/schema/004_cle_suffixe.sql` |
| Révélation : la requête SQL ne lit que les clés de l'utilisateur, puis le Voter exige CLIENT, commande `PAYEE` et clé `VENDUE`. Une clé d'autrui répond comme une clé inexistante (404) | `Service/Cles/LicenceService`, `Security/Voter/CleLicenceVoter` |
| Chaque affichage journalisé (`REVELATION_CLE`), adresse IP hachée ; réponse `Cache-Control: no-store` | `Repository/JournalAuditRepository`, `POST /api/cles/{id}/revelation` |
| Aucune clé dans les traces : paramètres `#[\SensitiveParameter]`, objets sans valeur dans `var_dump` | `Service/Cles/*` |

Un test de sécurité de bout en bout importe des clés, en révèle une, provoque une erreur de déchiffrement, puis cherche chaque clé (telle quelle, sans tirets, en minuscules, en hexadécimal) dans la base, les journaux de l'application et les réponses de l'API : elle ne doit apparaître que dans la réponse de révélation, pour son acheteur.

### 7.5 Paiement simulé ✅

Choix du binôme, justifié : la compétence évaluée porte sur la conception et l'accès aux données, pas sur l'intégration bancaire ; manipuler de vraies cartes imposerait la norme PCI DSS. Le patron **Strategy** permettra de brancher un vrai prestataire en v2 sans toucher au métier. Décision : [ADR-0008](../adr/0008-paiement-simule-et-anti-fraude.md).

**Réalisé (F-07)** : `POST /api/commandes/{reference}/paiement`, `api/src/Service/Paiement/`.

- **Strategy** : `FournisseurPaiement` (le `PaymentProviderInterface` du CDC) et un prestataire simulé **déterministe**, `Infrastructure/Payment/FournisseurPaiementSimule` : `4242…` accepté, `4000…0002` refusé, `4000…9995` fonds insuffisants, `4000…0119` délai dépassé, toute autre carte valide « inconnue ».
- **Aucune donnée de carte conservée** : `CartePaiement` est un objet à vie courte (Luhn et expiration contrôlés, champs privés, jamais sérialisé, affichage réduit aux quatre derniers chiffres, paramètres `#[\SensitiveParameter]` absents des traces de pile). La base n'a ni colonne ni place pour un numéro : `derniers_chiffres` est un `char(4)`. Un test lit **toutes les tables**, Redis, les journaux et les réponses après quatre paiements de natures différentes.
- **Idempotence** : en-tête `Idempotency-Key` ; la clé stockée est l'**empreinte du client et de sa clé** (deux clients ne se heurtent jamais, aucune fuite « clé déjà utilisée »). Un rejeu renvoie la même réponse sans rappeler le prestataire ni compter un échec ; la base est la mémoire durable (colonne unique), Redis `idem:` le verrou rapide de 24 h.
- **Un seul débit par commande, garanti par la base** : le prestataire étant appelé hors transaction, un index unique partiel (`uq_paiement_commande_actif`) interdit deux paiements `EN_ATTENTE` ou `ACCEPTE` pour la même commande, même avec deux clés différentes.
- **RG-14** : refus du paiement **avant tout débit** si le plafond de 10 clés sur 24 h glissantes serait dépassé (ensemble trié Redis, vraie fenêtre glissante) ou si le client est bloqué ; au 3ᵉ échec de paiement, blocage d'1 h (script Lua atomique) ; après un paiement accepté, commande **`A_VERIFIER`** (clés conservées, non révélables, non libérées par l'expiration) si le compte a moins de 24 h et que le montant dépasse 150 €, ou si c'est la première commande et qu'elle dépasse 200 €. Comparaisons **strictes** et montants en centimes entiers, testés à la frontière (149,99 / 150,00 / 150,01 €).
- **Seuils en configuration** (`sidekey.fraude.*`) et **validés au déploiement** : `ConfigurationFraude` refuse toute valeur hors bornes, et le réchauffage du cache la construit : un seuil à 0 fait échouer `cache:warmup`.
- **Fail Securely** : Redis injoignable avant le débit → **503**, aucun paiement ; après le débit, la base fait foi et l'incident est journalisé.
- **Audit** : paiement accepté, refusé, client bloqué, commande à vérifier, paiement à rembourser (jamais de donnée de carte).
- Diagramme de séquence mis à jour : [seq-paiement](../uml/exports/seq-paiement.svg).

**Écarts assumés avec l'ADR-0008** : le contrôle du plafond se fait au moment du paiement et non à la création de la commande ; l'idempotence est durable en base (un rejeu après 24 h renvoie encore la même réponse au lieu d'être traité comme un nouveau paiement) ; le compteur d'échecs a pour fenêtre la durée du blocage ; l'e-mail de confirmation (US-33) n'est pas encore branché (la file « à vérifier » l'est depuis F-10, §7.7) ; le prestataire simulé ne débite rien, une réservation expirée pendant l'appel est donc tracée « à rembourser » sans opération de remboursement.

---

### 7.6 Back-office du catalogue et téléversement d'images ✅ (F-09)

Le back-office écrit dans les données que tous les visiteurs lisent : une faille ici se propage au site entier. Chaque menace a sa parade et son test.

| Menace | Parade | Preuve |
|---|---|---|
| Accès sans droit (OWASP A01) | `#[IsGranted(gerer_catalogue)]` sur les cinq contrôleurs `Controller/Admin/` ; le voter exige en plus la revendication `a2f` ; refus génériques (401, 403) ; le front masque l'interface mais n'autorise rien | `CatalogueAdminSecuriteTest` : **19 routes** × visiteur (401), jeton forgé (401), client et modérateur (403), gestionnaire et admin sans second facteur (403), avec second facteur (accès accordé) |
| Fichier hostile téléversé (A04, A08) | Le **type est lu dans le contenu**, jamais déduit du nom ni du `Content-Type` envoyés : WebP seul, 512 Kio au plus, signature `RIFF…WEBP`, longueur déclarée du conteneur égale à la longueur réelle, type et dimensions confirmés par `getimagesizefromstring` (100 à 4 000 px de côté), **nom régénéré** (16 octets aléatoires), écriture atomique, ancien fichier supprimé après la mise à jour de la base | 16 contenus hostiles refusés sans aucun fichier écrit (script PHP nommé `.php`, `.php.webp`, signature WebP suivie de code, WebP suivi d'un script, SVG avec script, HTML, PNG et JPEG renommés, tronqué, bombe de décompression) ; nom de traversée `../../public/index.php` sans effet |
| Exécution d'un fichier téléversé | Nginx ne sert sous `/media/` que `jaquettes/<nom>.webp`, en image statique (`nosniff`, CSP `default-src 'none'; sandbox`) ; tout autre chemin répond 404 et PHP-FPM n'exécute que `index.php` | Requêtes réelles sur la pile Docker : `evil.php`, `.txt`, `../../index.php` et son encodage → 404 |
| Affectation de masse | DTO à **liste blanche de champs** : un `id`, `jaquette`, `version`, `stock` ou `role` envoyé est ignoré | `testLesChampsNonListesSontIgnores` |
| Injection SQL, XSS stocké (A03) | SQL paramétré, recherche à jokers échappés ; HTML refusé dans les titres et descriptions (422) ; identifiants refusés avant la base | `testLesInjectionsSqlSontInertes`, `testLeContenuHtmlEstRefuse…` ; la table `jeu` existe toujours |
| Écrasement silencieux entre deux gestionnaires (BX-14) | **Verrouillage optimiste** des offres : `UPDATE … WHERE version = :attendue`, 409 avec la version actuelle | Deux modifications concurrentes : la seconde est refusée, le travail de la première est intact (SQL, API et écran) |
| Suppression destructrice | Clés étrangères `RESTRICT` (409 « encore utilisé »), jeu **désactivé** et non supprimé, offres jamais supprimées : l'historique des commandes reste (RG-05) | `testSuppressionDEditeur…`, `testDesactivationEstUneSuppressionLogique` |
| Fuite d'information dans les erreurs | Messages génériques traduits ; aucune valeur saisie, aucun nom de contrainte, aucun chemin | `testLesErreursNeRevelentNiSqlNiChemin` |
| Action non imputable | Journal d'audit à chaque création, modification ou suppression (ressource et acteur, jamais le contenu) | `testLesEcrituresSontTraceesSansDonneeSensible` |

**Moindre privilège** : le rôle applicatif `sk_app` recevait en lecture seule la table `plateforme` ; le CRUD des plateformes lui accorde `INSERT, UPDATE, DELETE` sur cette seule table (source `api/sql/roles/02_privileges.sql`, migration `Version20261126110000`, test de la matrice des droits). Le principe « `sk_app` sans DELETE sur les tables sensibles » (commandes, clés, journal d'audit) est inchangé : `plateforme` est une table de référence, comme `editeur` et `genre`.

**Limites assumées** : sans extension de traitement d'image (GD, Imagick), l'image n'est **pas ré-encodée** : ses métadonnées éventuelles sont conservées, et le serveur ne **décode** jamais l'image (il lit l'en-tête), ce qui l'exclut du périmètre des failles de décodage de libwebp (§10). Pas d'analyse antivirus. Le code de plateforme est immuable après création.

### 7.7 Back-office des commandes et journal d'audit ✅ (F-10)

La file « à vérifier » est l'endroit où un humain tranche ce que l'anti-fraude (RG-14) a laissé en suspens : une décision y engage de l'argent (remboursement) et des clés. Elle doit donc être réservée, unique et imputable.

| Menace | Parade | Preuve |
|---|---|---|
| Décision prise par un rôle qui n'y a pas droit (A01) | Deux permissions distinctes : `consulter_commandes` (GESTIONNAIRE, ADMIN) pour lire, `valider_commande_suspecte` (ADMIN seul) pour décider ; revendication `a2f` exigée par le voter pour les deux ; journal d'audit consultable par l'ADMIN seul (`gerer_roles_et_audit`) | Matrice par HTTP : visiteur 401, client et modérateur 403, gestionnaire 403 sur la décision, administrateur sans second facteur 403 |
| Double décision (deux administrateurs, double clic) | Une transaction READ COMMITTED : verrou `FOR UPDATE` de la commande, contrôle du statut **sous verrou**, puis `fn_valider_commande` ou `fn_refuser_commande` ; le second reçoit un 409 `commande_non_a_verifier` | `testUneCommandeDejaTraiteeNeSeDecidePlusDeuxFois` ; tests SQL de `fn_refuser_commande` (SK005) |
| Validation détournée d'une commande non payée | `fn_valider_commande` accepte aussi `EN_ATTENTE_PAIEMENT` (utile au paiement) : le back-office, lui, n'accepte que `A_VERIFIER` | `testUneCommandeEnAttenteDePaiementNeSeValidePasDepuisLeBackOffice` |
| Décision sans trace (répudiation) | La ligne `COMMANDE_VALIDEE` ou `COMMANDE_REMBOURSEE` est écrite **sur la même connexion, dans la même transaction** : pas de décision sans trace, pas de trace sans décision. L'auteur est aussi porté par l'historique des statuts (`sidekey.auteur_id`, lu par le trigger) | `testUneDecisionRefuseeNEcritNiDecisionNiTrace` |
| Fuite des clés vers le personnel (BX-13) | Le dépôt du back-office ne lit **aucune colonne de clé** ; le paiement n'expose que les quatre derniers chiffres ; le journal ne contient que l'action, la ressource, l'auteur et la date, jamais une valeur | `testAucuneCleEnClairDansLeJournalNiDansLeBackOffice` : les clés importées sont cherchées dans toutes les réponses du back-office et dans le journal |
| Journal falsifiable ou trop bavard | Table en ajout seul (trigger d'immuabilité de T-02, aucun `UPDATE` ni `DELETE` pour `sk_app`) ; l'API de consultation est en **lecture seule** (405 sur `POST`, `PUT`, `PATCH`, `DELETE`) et n'expose pas l'empreinte d'IP ; filtres validés en liste blanche (action, ressource, identifiant, auteur, dates), réponses `Cache-Control: no-store` | `JournalAuditControllerTest` (filtres hostiles → 422, méthodes d'écriture → 405) |
| Stock affiché faux après un refus | Les clés reviennent en stock dans la transaction ; le cache du catalogue est ensuite invalidé pour les jeux concernés (une panne Redis est journalisée, sans annuler la décision) | `GestionCommandesTest` |

**Choix du binôme** : un refus **rembourse** la commande (`A_VERIFIER → REMBOURSEE`, paiement `REMBOURSE`) au lieu de l'annuler, car le client a déjà été débité ; c'est la transition prévue par le CDC §6.4. Le prestataire étant simulé, le remboursement est un changement d'état tracé, sans opération bancaire. La contrainte `ck_paiement_statut` a été étendue à `REMBOURSE` (migration `Version20261130090000`, réversible).

### 7.8 Espace client, comptes et avis ✅ (C-02, P-01, P-05, P-06)

| Menace | Parade | Preuve |
|---|---|---|
| Modifier le compte d'un autre (A01, IDOR) | Les routes `/api/moi/**` n'acceptent **aucun identifiant de compte** : elles agissent sur le compte du jeton | `EspaceClientControllerTest` |
| Prise de compte par changement d'e-mail | Le mot de passe actuel est exigé pour changer d'e-mail ; l'e-mail repasse « non vérifié » ; changement tracé (`PROFIL_MODIFIE`) | `testModifieLeProfilEtExigeLeMotDePassePourChangerLEmail` |
| Retrait de l'A2F par un voleur de session | Mot de passe **et** code exigés, limités à 5 essais par 15 min ; un rôle du back-office ne peut pas retirer son A2F (409) | `testActiveEtRetireLAFacultativeAvecMotDePasseEtCode`, `testUnRoleDuBackOfficeNePeutPasRetirerSonA2F` |
| Fuite de secrets par l'export RGPD | Projection explicite : ni empreinte de mot de passe, ni secret TOTP, ni valeur de clé ; réponse `no-store`, export tracé | `testExporteLeProfilEtLesCommandesSansAucunSecret` |
| Suppression qui casse les preuves | **Anonymisation** plutôt que suppression : commandes et journal conservés, e-mail remplacé, compte désactivé, codes de secours effacés, session fermée | `testSupprimeLeCompteParAnonymisationEtFermeLaSession` |
| Élévation de privilège par le back-office | Gestion des rôles réservée à l'ADMIN avec A2F ; rôle en liste blanche ; **son propre rôle n'est pas modifiable** (409) ; changement tracé (`ROLE_MODIFIE`), aucune donnée secrète dans la liste des comptes | `TableauDeBordEtComptesTest` |
| Avis frauduleux ou en double | Un avis exige une **commande payée** du jeu (403 sinon) ; un seul avis par client et par jeu (contrainte `uq_avis_utilisateur_jeu`, écriture en `INSERT … ON CONFLICT`) ; toute modification **renvoie l'avis en modération** | `AvisControllerTest` |
| XSS stockée par un avis | Texte stocké tel quel, **affiché échappé** par React (aucun `dangerouslySetInnerHTML`) ; testé avec `<b>` dans un avis, côté fiche et côté modération | `Reviews.test.tsx` |
| Données personnelles des auteurs | L'auteur d'un avis n'est montré que par son prénom et l'initiale de son nom, jamais par son e-mail | `AvisControllerTest` (aucun `@` dans la réponse) |
| Décision de modération non imputable | Modération réservée à MODERATEUR et ADMIN avec A2F ; refus avec motif obligatoire (255 caractères) ; publication et refus tracés (`AVIS_PUBLIE`, `AVIS_REFUSE`) | `testLaModerationEstReserveeAuxModerateursAvecSecondFacteur` |

**Une régression évitée par les tests** : en factorisant le contrôle du code A2F pour le réutiliser dans l'espace client, l'appel à la limitation des 5 essais avait disparu du chemin de connexion. Trois tests (`A2fSecuriteTest`, `A2fServiceTest`) ont échoué avant la PR ; la limite a été rétablie. C'est exactement le rôle attendu des tests de sécurité : une protection qui disparaît sans bruit fait échouer la CI.

### 7.9 Déploiement et exposition en recette ✅ (T-04)

| Menace | Parade | Preuve |
|---|---|---|
| Secret dans le dépôt ou l'image (A02, A05) | Aucun secret versionné : `.dockerignore` exclut `.env` et les clés ; les valeurs vivent dans les secrets de **chaque** environnement GitHub et sont écrites sur la machine en 0600 ; `gen-secrets.sh` les génère | `infra/.env.example`, `infra/scripts/gen-secrets.sh` |
| Prise de contrôle du serveur de déploiement (A07) | Clé SSH dédiée, empreinte du serveur **épinglée** (un faux serveur est refusé), utilisateur `deploy` sans droit d'administration, aucun mot de passe ; runner hébergé par GitHub (pas de runner auto-hébergé sur un dépôt public) | `.github/workflows/deploy.yml`, ADR-0010 |
| Déploiement d'un code non validé | Déclenché seulement par `workflow_run` d'une CI verte sur un `push` de `main` ; la production exige un tag `vX.Y.Z` d'un commit de `main` **et** l'approbation de l'autre membre ; mêmes images que la recette | `deploy-staging.yml`, `release-production.yml` |
| Surface réseau (A05) | Seul Caddy publie des ports (80, 443) ; PostgreSQL, Redis, php-fpm et Nginx restent sur le réseau interne ; HSTS (sauf certificat interne) ; `no-new-privileges` | `infra/docker-compose.prod.yml`, `infra/Caddyfile`, `smoke.sh` |
| Compromission de l'API qui détruit les données (A01) | L'API se connecte avec `sk_app` (pas de DDL, pas de `DROP`) ; le compte propriétaire et le compte administrateur n'existent que dans le service d'opérations ponctuelles ; Redis refuse `FLUSHALL`, `FLUSHDB`, `DEBUG`, `CONFIG`, `SHUTDOWN` | essai du 02/12 : `CREATE TABLE` refusé pour `sk_app`, `NOPERM` pour `FLUSHALL` |
| Adresse du client falsifiée (A04, limitation de débit) | `trusted_proxies` : l'en-tête `X-Forwarded-For` n'est cru que s'il vient du réseau privé de la pile ; sans la variable (développement, tests) il est ignoré | `ProxysDeConfianceTest` (5 cas : forgé ignoré, forgé en tête ignoré, pair public ignoré, schéma https) |
| Mot de passe public du jeu d'essai sur une recette ouverte | Remplacé à chaque déploiement par `DEMO_PASSWORD` (argon2id) ; l'A2F factice du jeu d'essai est retirée (chacun enrôle la sienne) ; `seed-recette.sh` refuse de tourner hors `APP_ENV=prod` ou sans mot de passe | `api/sql/bin/seed-recette.sh` ; connexion avec l'ancien mot de passe : 401 |
| Perte des données | Sauvegarde avant chaque migration (compte `sk_backup` en lecture seule), archive relue, 14 conservées ; restauration testée | §6.9, `backup.sh`, `restore.sh` |

### 7.10 Tests de sécurité croisés et audit d'accessibilité ✅ (L-01)

Les attaques ont été rejouées de l'extérieur contre la pile « type recette », feature par feature, et rangées dans une **grille OWASP Top 10** : [tests-croises-owasp.md](../securite/tests-croises-owasp.md). Les quatre défauts trouvés au fil du projet (S-01 à S-04 : rôle ADMIN attribuable depuis le back-office, session perdue au rechargement, A2F effacée à chaque déploiement, pas de suppression définitive d'un jeu) sont corrigés ; sept risques résiduels sont listés avec leur décision (R-01 à R-07).

| Contrôle | Preuve |
|---|---|
| Sondes OWASP rejouables, avec verdict et code de sortie, lancées **dans la CI** après les tests de bout en bout (accès, en-têtes, cookies, injections, CORS et CSRF du rafraîchissement, limitation de débit) | `scripts/sondes-securite.sh`, `scripts/e2e.sh` |
| Audit d'accessibilité RGAA des écrans principaux : axe-core (WCAG 2.1 A et AA) + titre de page propre à chaque écran, focus clavier, réaffichage à 320 px, FR et EN ; seuil bloquant en CI | [audit-rgaa.md](../accessibilite/audit-rgaa.md), `e2e/tests/audit-rgaa.spec.ts` |
| Cinq corrections issues de l'audit : titre de page de chaque écran (tous s'appelaient « SideKey »), focus ramené au contenu à chaque navigation, bandeau d'information rangé dans un repère, nom accessible des boutons « Modifier » aligné sur leur texte visible, graphique des ventes sans débordement à 320 px | `usePageTitle.ts`, `Layout.tsx`, `index.css`, `App.test.tsx` |

L'audit automatique ne remplace pas un audit manuel avec lecteur d'écran : la mention « partiellement conforme » du pied de page est maintenue (voir le reste à faire dans l'audit).

---

### 7.11 Vérification sur une stack « type recette » ✅ (P-02, P-03)

Les tests unitaires et d'intégration ne voient pas la configuration de production. Le script `scripts/stack-recette.sh` monte donc, à chaque PR, une stack jetable proche de la recette : front compilé et API en mode `prod` derrière Nginx, sur une seule origine, **en HTTPS** (certificat autosigné), secrets tirés au hasard, jeu d'essai rechargé. Deux jobs l'utilisent :

- **OWASP ZAP** (`scripts/zap-scan.sh`) : il a révélé une erreur 500 sur les avis, due à un `APP_SECRET` vide en production (le journal d'audit en dérive une clé), et des en-têtes manquants. La CSP n'autorise plus que l'origine elle-même, sans script inline ; COOP, CORP, COEP et Permissions-Policy sont posés.
- **Playwright** (`scripts/e2e.sh`) : il a révélé que la connexion ne ramenait pas au tunnel d'achat, que le nom accessible du sélecteur de langue et du lien Panier ne contenait pas leur texte visible (WCAG 2.5.3, §11), et que WebKit refuse les cookies `Secure` en HTTP, d'où le passage de la stack en HTTPS.

La limitation à 10 connexions par adresse et par 15 minutes (§7.3) s'applique aussi aux tests : la suite est séquentielle et sans rejeu.

## 8. Réalisations : extraits de code commentés

> Le corps du dossier garde les cinq extraits qui portent les difficultés du sujet : la dernière clé, son chiffrement, le second facteur, la commande transactionnelle et l'avis unique. Les autres extraits (CI, client HTTP, authentification, catalogue, panier, comptes SGBD, back-office, paiement, décision « à vérifier ») sont en [annexe A](#annexe-a--extraits-de-code-complémentaires).


> ✅ Les extraits ci-dessous viennent du code **livré et fusionné dans `main`** : la réservation de la dernière clé (T-02), puis les réalisations qui portent les risques du sujet ; le socle, la CI et les autres features sont en annexe A. Chaque extrait est choisi pour la décision technique qu'il montre, pas pour sa longueur.

### 8.1 Réserver la dernière clé sans jamais la vendre deux fois (T-02)

Le cœur du scénario de concurrence est en base, dans `fn_reserver_cles` ([source](../../api/sql/functions/001_fonctions.sql)) :

```sql
SELECT array_agg(id) INTO v_cles FROM (
    SELECT id FROM cle_licence
    WHERE offre_id = p_offre AND statut = 'DISPONIBLE'
    ORDER BY importee_le, id
    LIMIT p_quantite
    FOR UPDATE SKIP LOCKED
) AS libres;

IF coalesce(cardinality(v_cles), 0) < p_quantite THEN
    RAISE EXCEPTION 'Stock insuffisant pour l''offre % : % demandée(s), % disponible(s)',
        p_offre, p_quantite, coalesce(cardinality(v_cles), 0)
        USING ERRCODE = 'SK001';
END IF;
```

- `FOR UPDATE` verrouille les clés choisies jusqu'à la fin de la transaction ; `SKIP LOCKED` fait ignorer à un second acheteur les clés déjà verrouillées au lieu de le faire attendre.
- Tout ou rien : si le stock ne suffit pas, l'exception annule la transaction et aucune clé n'est réservée.
- Avant cette sélection, la fonction refuse les paramètres absents ou hors bornes, une ligne qui ne correspond pas à l'offre, une commande expirée ou close et une double réservation : chaque cas a son code d'erreur, testé.
- **Preuve** : `api/tests/Database/60_concurrence.sh` ouvre deux sessions PostgreSQL réelles sur l'offre qui n'a plus qu'une clé. A réserve et garde sa transaction ouverte ; B échoue aussitôt avec `SK001`, sans attendre ; A obtient la clé, et une seule clé est réservée.

Une clé vendue est ensuite protégée par `trg_cle_licence_protection` : toute modification ou suppression lève `SK003`, sauf l'enregistrement de la première révélation par l'acheteur.

### 8.2 Clés de licence : chiffrer, prendre l'empreinte, ne jamais déchiffrer ailleurs (F-08)

`api/src/Infrastructure/Crypto/ChiffreurClesAesGcm.php` — AES-256-GCM avec un IV aléatoire par clé ; l'offre entre dans les données authentifiées, si bien qu'un chiffré déplacé en base devient illisible.

```php
public function chiffrer(CleNormalisee $cle, string $offreId): string
{
    $iv = random_bytes(self::LONGUEUR_IV);
    $etiquette = '';
    $chiffre = openssl_encrypt(
        $cle->valeur, self::ALGORITHME, $this->cleChiffrement, \OPENSSL_RAW_DATA, $iv, $etiquette,
        self::donneesAssociees($offreId), self::LONGUEUR_ETIQUETTE,
    );
    // ...
    return self::VERSION.$iv.$etiquette.$chiffre;
}

public function empreinte(CleNormalisee $cle): string
{
    return hash_hmac('sha256', $cle->canonique, $this->cleEmpreinte, true);
}
```

`api/src/Service/Cles/LicenceService.php` — le seul endroit qui déchiffre. L'ordre compte : propriétaire (dans la requête SQL), puis Voter, puis déchiffrement authentifié, puis journal.

```php
$cle = $this->cles->cleDuProprietaire($cleId, $utilisateurId);
if (null === $cle) {
    throw new CleIntrouvableException();      // 404, comme une clé qui n'existe pas
}
if (!$this->autorisations->isGranted(CleLicenceVoter::REVELER, $cle)) {
    throw new CleNonRevelableException();     // 409 : commande pas payée ou en vérification
}
$valeur = $this->chiffrement->dechiffrer($cle->chiffre, $cle->offreId);
$reveleeLe = $this->cles->marquerRevelee($cle->id);
$this->journal->tracer(JournalAudit::REVELATION_CLE, 'cle_licence', $cle->id, $utilisateurId, $adresseIp);
```

Les doublons entre deux imports simultanés sont tranchés par la base : `INSERT … ON CONFLICT (empreinte) DO NOTHING RETURNING …` renvoie les lignes réellement insérées, les autres sont comptées comme doublons sans annuler le lot.

### 8.3 Seconde étape de connexion : TOTP, codes de secours, A2F exigée par le voter (F-04)

**j) Vérifier un code sans jamais accepter deux fois le même, sans jamais se replier sur un succès**

`api/src/Service/A2f/A2fService.php` (couche métier, extrait) — tentatives limitées avant toute vérification ; un secret illisible vaut un code faux ; un pas TOTP n'est réservé que si le code est bon.

```php
public function valider(Compte $compte, string $saisie, string $ip, string $jetonIntermediaireJti, int $jetonIntermediaireExp): Session
{
    if (!$compte->a2fActive) {
        throw new A2fEtatIncompatibleException(A2fEtatIncompatibleException::NON_ACTIVE);
    }
    $this->limiter($compte);                                  // rl:a2f:{userId} : 5 par 15 min, même avec le bon code

    $saisie = str_replace(' ', '', $saisie);
    if (1 === preg_match('/^[0-9]{6}$/', $saisie)) {
        $chiffre = $this->donnees->secretChiffre($compte->id);
        $valide = null !== $chiffre && $this->codeTotpValide($compte, $chiffre, $saisie);
    } elseif (null !== ($secours = CodesSecours::normaliser($saisie))) {
        $valide = $secoursUtilise = $this->codeSecoursValide($compte, $secours);
    } else {
        $valide = false;
    }
    if (!$valide) {
        $this->echec($compte, $ip);
        throw new CodeA2fInvalideException();                  // un seul message : on ne dit pas lequel des contrôles a échoué
    }
    $this->revoquerJetonIntermediaire($jetonIntermediaireJti, $jetonIntermediaireExp);   // usage unique
    return $this->sessions->ouvrir($compte, a2fValide: true);
}
```

**k) Un code de secours ne sert qu'une fois, même sous concurrence**

`api/src/Repository/A2fRepository.php` (accès aux données SQL, extrait) — un seul `UPDATE` conditionnel : deux requêtes simultanées avec le même code, une seule obtient « 1 ligne ».

```php
public function consommerCodeSecours(string $codeId): bool
{
    return 1 === $this->connexion->executeStatement(
        'UPDATE code_secours SET utilise_le = now() WHERE id = :id::uuid AND utilise_le IS NULL',
        ['id' => strtolower($codeId)],
    );
}
```

**l) Le rôle ne suffit plus : le second facteur de la session est exigé**

`api/src/Security/Voter/RbacVoter.php` (extrait) et `JwtSubscriber::portee()` — la revendication `a2f` ne s'obtient qu'après le code ; chaque route n'accepte que la portée prévue pour elle.

```php
if ([] === array_intersect($utilisateur->compte->roles, $permission->rolesAutorises())) {
    return false;
}
// Back-office : la session doit avoir passé le second facteur (revendication « a2f » du jeton).
return !$permission->estBackOffice() || $utilisateur->a2fValide;
```

```php
private function portee(): TypeJeton
{
    $chemin = $this->requetes->getCurrentRequest()?->getPathInfo() ?? '';
    return $chemin === self::CHEMIN_A2F || str_starts_with($chemin, self::CHEMIN_A2F.'/') ? TypeJeton::A2f : TypeJeton::Acces;
}
```

### 8.4 Commande et réservation dans une seule transaction (F-06)

`api/src/Repository/CommandeRepository.php` — extrait de `creer()`. Le niveau d'isolation est écrit, le client est verrouillé, puis chaque ligne réserve ses clés ; une exception (stock insuffisant, offre retirée, commande déjà en cours) annule tout.

```php
return $this->connexion->transactional(function (Connection $c) use (/* … */): CommandeCreee {
    $c->executeStatement('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    $c->executeStatement("SELECT set_config('sidekey.auteur_id', :u, true)", ['u' => $utilisateurId]);

    // Deux requêtes du même client passent l'une après l'autre : pas de double réservation
    $c->executeStatement('SELECT 1 FROM utilisateur WHERE id = CAST(:u AS uuid) FOR UPDATE', ['u' => $utilisateurId]);
    // … une commande déjà en attente → CommandeEnCoursException (409)
    // … prix relus avec FOR SHARE, montant calculé en centimes, INSERT commande

    foreach ($parOffre as $ligne) {   // offres triées : même ordre de verrouillage pour tous, pas d'interblocage
        $ligneId = (string) $c->fetchOne('INSERT INTO ligne_commande (…) VALUES (…) RETURNING id::text', [/* prix lu en base */]);
        $this->reservations->reserverCles($offreId, $ligne->quantite, $ligneId);   // fn_reserver_cles : SKIP LOCKED, SK001
    }
    // …
});
```

`set_config(…, true)` donne l'auteur à `trg_commande_historique` pour cette transaction seulement : l'historique des statuts (RG-21) sait qui a passé ou annulé la commande, sans paramètre supplémentaire dans les requêtes.

### 8.5 Un avis par client et par jeu, toujours renvoyé en modération (P-01)

La règle RG-31 (« un avis par client et par jeu ») est portée par la base, pas par le code : la contrainte `uq_avis_utilisateur_jeu` interdit le doublon, et l'écriture est un *upsert* qui remet l'avis en attente à chaque modification (US-41). Deux clics simultanés ne peuvent donc pas créer deux avis.

```php
// api/src/Repository/AvisRepository.php
INSERT INTO avis (note, commentaire, utilisateur_id, jeu_id, langue_code)
VALUES (:note, :commentaire, :utilisateur::uuid, :jeu::uuid, :langue)
ON CONFLICT ON CONSTRAINT uq_avis_utilisateur_jeu DO UPDATE
   SET note = EXCLUDED.note, commentaire = EXCLUDED.commentaire, langue_code = EXCLUDED.langue_code,
       statut_moderation = 'EN_ATTENTE', motif_refus = NULL, modifie_le = now()
RETURNING id::text
```

Le service vérifie avant l'écriture que le client a une commande **payée** contenant le jeu ; sinon il refuse (403). Toutes les valeurs passent par des paramètres liés : Semgrep refuse toute requête construite par concaténation, y compris d'une constante du code (l'alerte levée pendant le développement a été corrigée en écrivant la requête en entier).

### 8.6 Extraits en annexe

Aucun extrait n'est en attente : le pipeline de déploiement et le retour arrière (T-04) sont en [annexe A.11](#a11-déployer-sans-secret-sur-la-machine-et-revenir-en-arrière-t-04).

---

## 9. Plan de tests et jeu d'essai

### 9.1 Stratégie ✅

| Niveau | Outils | Exemples |
|---|---|---|
| Unitaires | PHPUnit, Vitest + Testing Library | Calcul du total, anti-fraude, transitions, Voters, chiffrement aller-retour |
| Intégration | PHPUnit contre un vrai PostgreSQL et un vrai Redis | Réservation, triggers, TTL, limitation de débit, import CSV |
| Bout en bout | Playwright | Tunnel complet FR et EN, connexion A2F, import back-office |
| Sécurité | Tests dédiés, OWASP ZAP | Injection, IDOR, accès admin sans A2F, JWT falsifié ou révoqué, prix modifié, double paiement |
| Charge et concurrence | k6 | 50 achats simultanés de la dernière clé → 1 succès |

### 9.2 Tests existants ✅

| Partie | Ce qui est vérifié | Résultat |
|---|---|---|
| API : unitaires | Règles métier avec doublures : mots de passe, sessions, RBAC, catalogue, chiffrement des clés, TOTP, commande, paiement et anti-fraude aux frontières, back-office | 606 / 606 ✅ |
| API : intégration | PostgreSQL et Redis réels : dépôts, cache, panier, parcours HTTP complets (commande, paiement, back-office, espace client, comptes, avis), **concurrence réelle sur la dernière clé** | 416 / 416 ✅ |
| API : sécurité | JWT falsifiés, matrice d'accès par HTTP, injections, XSS stockée, fichiers hostiles, **aucune clé ni donnée de carte en clair** nulle part, rejeu de paiement | 339 / 339 ✅ |
| Front (Vitest) | Client HTTP, session, tous les écrans (E01 à E16) : champs, erreurs reliées, focus, FR / EN, HTML jamais interprété, titre de page et focus à la navigation | 271 / 271 ✅ |
| Bout en bout (Playwright) | Mise en place par l'interface (A2F du gestionnaire avec un vrai code TOTP, import de clés), puis achat complet en FR et en EN : recherche, panier, connexion avec retour au tunnel, carte refusée puis acceptée, révélation d'une clé **importée** ; audit axe sans violation grave sur chaque écran ; **audit RGAA** des écrans principaux ; **sondes OWASP** rejouées sur la pile réelle (§7.10) ; Chromium, Firefox et WebKit | Verte en CI |
| Scan OWASP ZAP | Scan *baseline* de la SPA et de l'API servies en production derrière Nginx (stack « type recette », §7.11) ; bloquant sur toute alerte élevée | 0 échec, 3 avertissements informatifs ✅ |
| CI | Audits, PHPStan niveau 8, Semgrep, lint, build, tests SQL, **migrations Doctrine rejouées sur base vide et schéma comparé**, images de production construites et contrôlées, compose, Caddyfile et scripts d'exploitation validés (ShellCheck) ; couverture PHP 98 % des services, front 94,9 % des lignes (seuil bloquant 90 %) | Verte sur chaque PR |

Le détail des cas testés, partie par partie, est en [annexe B](#annexe-b--détail-des-tests).

### 9.3 Jeu d'essai de la fonctionnalité la plus représentative 🟡

#### 9.3.1 Catalogue : filtres combinés et pagination (F-01) ✅

Fonctionnalité retenue pour F-01 : **recherche filtrée et paginée du catalogue** (US-01 à US-05), la plus riche en entrées utilisateur. Données : le jeu d'essai de la base `sidekey_test` (40 jeux dont 1 inactif, 60 offres, 3 plateformes proposées, 8 genres, prix de 9,99 € à 54,99 €).

Méthode : pour chaque cas, le **résultat attendu** est calculé par une requête SQL **indépendante** (écrite à part, sans passer par l'application) ; le **résultat obtenu** est celui du service `CatalogueService` exécuté sur la même base le 25/11/2026. Les mêmes cas sont rejoués à chaque PR par `CatalogueRepositoryTest`, `JeuControllerTest` et `CatalogueSecurityTest`.

| Cas | Données en entrée | Résultat attendu | Résultat obtenu | Écart |
|---|---|---|---|---|
| 1 | Aucun filtre, page 1 | total 39 · 20 jeux · 2 pages | total 39 · 20 jeux · 2 pages | aucun |
| 2 | Page 2 | 19 jeux | 19 jeux | aucun |
| 3 | Page 3 (au-delà de la dernière) | 404 (`PageIntrouvableException`) | 404 (`PageIntrouvableException`) | aucun |
| 4 | `q` = « ECARLATE » (majuscules, sans accent) | 1 jeu : Aube d'Écarlate | 1 jeu : Aube d'Écarlate | aucun |
| 5 | `q` = « % » (joker `LIKE`) | 0 résultat | 0 résultat | aucun |
| 6 | `plateforme` = XBOX | 5 jeux | 5 jeux | aucun |
| 7 | PSN + genre `action` + PEGI ≤ 16 + prix ≤ 30 € | 1 jeu | 1 jeu | aucun |
| 8 | Tri `prix_asc`, premier résultat | prix minimum 999 centimes | prix minimum 999 centimes | aucun |
| 9 | `q` = « x'; DROP TABLE jeu; -- » | 0 résultat, table `jeu` intacte (40 lignes) | 0 résultat, table `jeu` : 40 lignes | aucun |
| 10 | Fiche `jeu-essai-01` lue deux fois | clé `cache:jeu:jeu-essai-01:fr`, TTL ≤ 300 s | clé présente, TTL 300 s | aucun |

**Analyse des écarts.** Aucun écart de fond. Le comparateur automatique du script a signalé les cas 9 et 10 parce que les libellés ne sont pas identiques au caractère près (formulation, pas valeur) ; la lecture des valeurs confirme qu'elles concordent. Deux enseignements tirés des tests de ce ticket : (1) une apostrophe seule (`q='`) renvoie légitimement les 12 titres qui en contiennent, ce n'est pas une injection : l'attente du test était fausse et a été corrigée ; (2) une entrée de cache à la forme inattendue produisait des avertissements PHP au lieu d'être ignorée, ce qui a conduit à valider les clés de chaque entrée relue (`ContratCache`).

#### 9.3.2 Achat concurrent de la dernière clé (O2, ENF-03) 🟡

Fonctionnalité retenue pour la soutenance : **achat concurrent de la dernière clé**. Résultats obtenus le 26/11/2026 sur la base `sidekey_test`, par les tests automatisés (rejoués à chaque PR).

| Cas | Données en entrée | Résultat attendu | Résultat obtenu | Test |
|---|---|---|---|---|
| 1 client achète la dernière clé | Offre avec 1 clé `DISPONIBLE` | Commande `EN_ATTENTE_PAIEMENT`, clé `RESERVEE` | Commande `EN_ATTENTE_PAIEMENT`, clé `RESERVEE`, 0 clé disponible | `CommandeControllerTest` |
| 2 transactions entrelacées, 1 clé | La 1re tient la clé sous verrou | La 2de refusée sans attendre, rien d'écrit ; elle réussit après abandon de la 1re | Refus `SK001` en moins de 2 s, 0 commande écrite ; réussite ensuite | `AchatDerniereCleTest` |
| 8 clients simultanés, 1 clé | 8 processus PHP lâchés ensemble | 1 succès, 7 refus, 0 doublon, 0 ligne sans clé | 1 succès, 7 refus (6 ou 7 `SK001`, le reste « panier modifié »), 0 doublon, 0 ligne sans clé | `AchatDerniereCleTest` |
| Réservation expirée | Pas de paiement pendant 15 min | Commande `EXPIREE`, clé `DISPONIBLE` | Commande `EXPIREE`, clé `DISPONIBLE`, annulation refusée (409) | `CommandeControllerTest` |
| 50 clients simultanés (k6), 1 clé | 50 requêtes HTTP en recette | 1 succès, 49 refus | ⏳ en recette (T-04) | — |
| Paiement après expiration | Paiement après l'échéance (et à moins de 30 s de celle-ci) | Refus, aucun paiement ouvert, aucune clé vendue | 409 dans les deux cas, aucun paiement enregistré ; `fn_valider_commande` refuse aussi (`SK005`) | `PaiementControllerTest`, `10_fonctions_test.sql` |
| Seconde décision sur une commande déjà traitée | Validation, puis refus et nouvelle validation de la même commande | La 1re tient, les suivantes refusées sans effet | 200, puis 409 `commande_non_a_verifier` (FR et EN) ; commande `PAYEE`, une seule trace de décision. Le cas simultané est couvert par le verrou `FOR UPDATE` sous lequel le statut est contrôlé | `CommandesAdminControllerTest` |

### 9.4 Démarche de résolution de problème ✅

Face à un dysfonctionnement, la démarche suivie est toujours la même : **reproduire**, **isoler la cause** par des hypothèses testées une à une, **corriger la cause** plutôt que le symptôme, puis **ajouter un test** qui empêche le retour du défaut.

Exemple (P-03, 02/12/2026) : en CI, les tests de bout en bout échouent sous Firefox avec « Page crashed », alors qu'ils passent sous Chromium.

| Étape | Action | Résultat |
|---|---|---|
| Reproduire | Lancer l'image Playwright Linux de la CI sur le poste, branchée sur le réseau de Nginx | Plantage reproduit à l'identique |
| Hypothèse 1 | Adresse `localhost` au lieu de `127.0.0.1` | Écartée : même plantage |
| Hypothèse 2 | Autoremplissage des champs de carte (`cc-number`) désactivé | Écartée |
| Hypothèse 3 | Isolation COOP / COEP désactivée dans Firefox | Écartée |
| Hypothèse 4 | Audit axe désactivé | **Confirmée** : le parcours passe |
| Corriger | L'audit axe, qui porte sur le DOM, reste joué sous Chromium et WebKit ; le parcours reste vérifié sous Firefox | 7 / 7 en CI |

Le même raisonnement a montré que l'échec WebKit venait d'un cookie `Secure` refusé en HTTP, et non du code du panier : la correction a porté sur la stack (HTTPS), pas sur l'application. Chaque correction est consignée dans les comptes rendus (`docs/cr/`) et, quand elle touche la sécurité, dans la veille (§10).

---

## 10. Veille sur les vulnérabilités 🟡

> À rédiger **individuellement** : chaque candidat reprend ces entrées, vérifie les sources et ajoute les siennes. Sources prévues au CDC §16.6 : CERT-FR, bulletins de sécurité Symfony, PostgreSQL et Redis, OWASP, CNIL. Note de veille à tenir dans `docs/veille.md` (source, résumé, impact sur SideKey).

Entrées relevées pendant F-03 (authentification), toutes consultées le 25/11/2026 :

| Date | Source | Vulnérabilité / sujet | Impact sur SideKey | Action |
|---|---|---|---|---|
| 19/11/2026 | GitHub Security Advisories, `lcobucci/jwt` : [GHSA-g3gx-p6xp-9gxq](https://github.com/lcobucci/jwt/security/advisories/GHSA-g3gx-p6xp-9gxq) (sévérité moyenne) | `verify()` en ECDSA lève une exception sur une signature de bonne taille dont R ou S commence par 17 octets nuls ou plus ; versions ≤ 5.6.1 | Bibliothèque qui signe et vérifie les JWT de LexikJWT. Version installée : **5.7.0**, hors de la plage touchée ; SideKey signe en **RS256**, pas en ECDSA | Aucune ; `composer audit` bloquant en CI surveille les avis suivants |
| 14/05/2021 | GitHub Security Advisories, LexikJWTAuthenticationBundle : [CVE-2021-21424](https://github.com/advisories/GHSA-2frx-j9hj-6c65) / GHSA-2frx-j9hj-6c65 (faible) | Énumération d'utilisateurs par les mécanismes d'authentification ; versions < 2.10.7 et 2.11.0 à 2.11.2 | Bundle installé en **3.2.0**, non concerné. Le sujet vaut pour **notre propre connexion** : révéler qu'un e-mail existe aide l'attaquant (OWASP A07) | Même 401 pour compte inconnu, désactivé ou mauvais mot de passe ; hachage factice pour égaliser le temps de réponse ; tests dédiés (`EntreesAuthentificationTest`) |
| 02/2020 | IETF, [RFC 8725](https://www.rfc-editor.org/rfc/rfc8725) : JSON Web Token Best Current Practices | Refuser `alg: none`, ne pas laisser le jeton choisir l'algorithme, éviter la confusion RS256 / HS256 (clé publique utilisée comme secret HMAC), valider les revendications | Ce sont les deux attaques classiques sur les JWT ; le jeton d'accès de SideKey est un JWT | Décodeur RS256 seul ; tests `JwtAttaquesTest` : `alg: none` (5 variantes), HS256 signé avec la clé publique, mauvaise clé, charge altérée |
| 25/11/2026 | `composer audit` sur les dépendances de production (`composer.lock`) | Aucun avis connu sur `symfony/security-*` 7.4.24, `lexik/jwt-authentication-bundle` 3.2.0, `lcobucci/jwt` 5.7.0 | Aucun | Audit exécuté à chaque PR (job `api`) |
| 25/11/2026 | Observation sur le projet (hash relevé en base) | L'algorithme `auto` du composant PasswordHasher de Symfony 7.4.24 produit du **bcrypt** (`$2y$13$…`), pas de l'argon2id que le CDC §11.4 en attendait | Écart entre la conception et le comportement réel du framework : le CDC se fiait au nom « auto » | `algorithm: argon2id` nommé explicitement ; test d'intégration sur le préfixe `$argon2id$` ; CDC corrigé |
| 25/11/2026 | Symfony, [CVE-2026-133759 à CVE-2026-133762 et apparentés](https://symfony.com/blog/category/security-advisories) (9 avis via `composer audit`, publiés le 25/11/2026) | Failles dans `framework-bundle`, `http-kernel`, `routing`, `serializer` et `doctrine-bridge` ; versions 7.4.0 à 7.4.23 | `composer.lock` de `main` figé en 7.4.23 : **`composer audit`, bloquant en CI, échouait**. Aucune des fonctions touchées n'est exposée par SideKey (pas de client HTTP à cache, de remember-me ni d'encodeur CSV), mais une dépendance vulnérable ne se justifie pas | Mise à jour de correctif vers 7.4.24 (commit dédié de la PR F-04), audit de nouveau vert |
| 07/11/2026 | GitHub Security Advisories, `spomky-labs/otphp` : [GHSA-526c-px8p-72x8](https://github.com/Spomky-Labs/otphp/security/advisories/GHSA-526c-px8p-72x8) et quatre avis voisins (moyen) | Paramètres d'un URI de provisionnement non bornés (compteur, chiffres, période, étiquette) provoquant des erreurs non rattrapées ; versions < 11.4.4 ou 11.5.0 | Bibliothèque TOTP de F-04. Installée en **11.5.1**, hors des plages touchées. SideKey ne **lit** jamais un URI : il le fabrique côté serveur à partir d'un secret qu'il a tiré lui-même | Aucune ; version minimale `^11.5` en `composer.json` |
| 05/2011 – 2026 | IETF, [RFC 6238](https://www.rfc-editor.org/rfc/rfc6238) (TOTP) et [RFC 4226](https://www.rfc-editor.org/rfc/rfc4226) (HOTP) | Un code ne doit être accepté qu'une fois dans sa fenêtre ; secret d'au moins 128 bits, 160 recommandés ; tolérance d'horloge limitée ; limitation des essais | Le TOTP est la seconde étape de F-04 | Pas réutilisable (`a2f:used`), secret de 160 bits, ±1 pas, 5 essais par 15 min ; les six vecteurs de test de la RFC 6238 sont dans les tests unitaires |
| 25/11/2026 | Observation sur le projet (test de F-04) | La taille de secret par défaut d'`otphp` est de 1024 bits (103 caractères), illisible à saisir à la main et refusée par certaines applications | Un défaut de bibliothèque qui dégrade l'usage sans qu'aucun avis ne le signale | Taille fixée à 160 bits, test sur le format (32 caractères base32) |
| 09/2023 | NVD, [CVE-2023-4863](https://nvd.nist.gov/vuln/detail/CVE-2023-4863) (critique, exploitée) — à vérifier par chaque candidat | Débordement de tampon dans `libwebp` au décodage d'une image WebP forgée ; navigateurs et applications qui embarquent la bibliothèque | SideKey accepte des jaquettes **WebP** téléversées par le back-office. Le **serveur ne décode jamais** l'image (aucune extension GD ni Imagick : seul l'en-tête est lu) ; les visiteurs la décodent dans leur navigateur, à tenir à jour | Validation de l'en-tête et de la longueur sans décodage, WebP seul, accès réservé aux gestionnaires avec A2F, service en image statique avec `nosniff` et CSP restrictive ; limite documentée au §7.6 |
| — | OWASP, [File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) — à vérifier par chaque candidat | Valider le contenu et pas seulement l'extension ou le `Content-Type`, régénérer le nom, limiter la taille, stocker hors de portée d'exécution, servir avec des en-têtes sûrs | Référence du critère « téléversement sécurisé » de F-09 | Toutes ces mesures sont appliquées et testées (§7.6, annexe A.8) |
| 26/11/2026 | Observation sur le projet (tests de F-09) | `getimagesizefromstring` ne lit que l'en-tête : un WebP valide **suivi** d'un script PHP passe ce seul contrôle | Un test d'en-tête isolé laisse passer un fichier « polyglotte » | Longueur déclarée du conteneur RIFF comparée à la longueur réelle ; cas « WebP suivi d'un script » dans les tests unitaires et de sécurité ; Nginx n'exécute rien sous `/media/` |
| 2025 | PCI Security Standards Council, [PCI DSS v4.0](https://www.pcisecuritystandards.org/) — à vérifier par chaque candidat | Un numéro de carte complet, un cryptogramme et une date d'expiration ne se conservent pas après autorisation ; tout système qui les traite entre dans le périmètre | Justification de fond du paiement **simulé** (CDC §11.6) : même simulé, le formulaire manipule un numéro | Aucune colonne pour un numéro, quatre derniers chiffres seuls, carte non sérialisable, paramètres sensibles, test qui lit toute la base, Redis, les journaux et les réponses |
| 2021 | IETF, [draft « The Idempotency-Key HTTP Header Field »](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/) — à vérifier par chaque candidat | Une clé choisie par le client rend un `POST` rejouable sans effet double ; la réponse d'origine doit être renvoyée ; une clé réutilisée avec une autre requête est une erreur | Contrat de l'en-tête `Idempotency-Key` de F-07 | Réponse rejouée, `409` si la clé vise une autre commande, empreinte du client et de la clé (aucune collision entre clients) |
| 26/11/2026 | Observation sur le projet (conception de F-07) | Appeler un prestataire **hors transaction** (CDC §10.3) ouvre une fenêtre où deux requêtes peuvent toutes deux le joindre ; un « si pas déjà payé » applicatif ne la ferme pas | Risque de **double débit**, que le CDC ne traitait que par l'idempotence d'une même clé | Index unique partiel en base (`uq_paiement_commande_actif`), testé au niveau SQL, du dépôt et de l'API |
| 26/11/2026 | Observation sur le projet (conception de F-07) | Un compteur Redis à TTL de 24 h n'est pas une fenêtre **glissante** : il repart de zéro à heure fixe | Un client pourrait acheter 10 clés avant et 10 après le changement de fenêtre (RG-14) | Ensemble trié horodaté, comptage des 86 400 dernières secondes, test avec des horloges simulées et un vrai Redis |
| 02/12/2026 | Observation sur le projet (scan ZAP, P-02) | En production, le journal d'audit dérive sa clé de `kernel.secret` ; avec un `APP_SECRET` vide, la dérivation échoue et l'API répond 500 | Un secret absent ne se voit qu'en configuration de production, jamais en développement ni en test | Secrets injectés par la stack de recette, à reporter dans les environnements de T-04 ; ZAP bloquant en CI |
| 02/12/2026 | Observation sur le projet (tests Playwright, P-03) | WebKit refuse un cookie `Secure` reçu en HTTP, même en local, quand Chromium et Firefox l'acceptent sur `localhost` | Le panier (cookie `Secure`) restait vide sous WebKit : un test limité à Chromium ne l'aurait pas vu | Stack de recette servie en HTTPS ; le drapeau `Secure` reste obligatoire |
| 13/02/2025 | PostgreSQL, [CVE-2025-1094](https://www.postgresql.org/support/security/CVE-2025-1094/) (CVSS 8,1), consulté le 03/12/2026 | Les fonctions d'échappement de `libpq` (`PQescapeLiteral`, `PQescapeStringConn`…) neutralisent mal les guillemets dans un texte en encodage invalide : injection SQL si le résultat alimente `psql` ; versions antérieures à 17.3, correctif complété en 17.4 | SideKey n'échappe jamais de valeurs à la main (aucun `quote()`) : toutes les requêtes sont **paramétrées** ; `psql` ne lit que les scripts SQL du dépôt. Image installée : **PostgreSQL 17.12** | Aucune ; règle Semgrep contre la concaténation SQL, image PostgreSQL suivie par Dependabot |
| 03/10/2025 | Redis, [CVE-2025-49844 « RediShell »](https://redis.io/blog/security-advisory-cve-2025-49844/) (CVSS 10), consulté le 03/12/2026 | Un utilisateur **authentifié** peut, par un script Lua forgé, provoquer un *use-after-free* et exécuter du code sur le serveur ; versions jusqu'à 8.2.1 | SideKey **utilise des scripts Lua** (limitation de débit, compteurs anti-fraude, jetons de rafraîchissement) : la fonction est donc active. Image installée : **Redis 8.10.3**, corrigée | Redis protégé par mot de passe, joignable seulement depuis le réseau Docker (port lié à `127.0.0.1`) ; en recette, ACL interdisant `EVAL` aux autres comptes si un compte de lecture est ajouté |
| 30/11/2026 | Observation sur le projet (recette manuelle de F-10) | En développement, React StrictMode exécute deux fois chaque effet ; un effet qui appelle une route **non idempotente** (ici le démarrage de l'enrôlement A2F, qui tire un nouveau secret) l'appelle donc deux fois | Le QR code affiché ne correspondait plus au secret enregistré : **tous les codes A2F étaient refusés** à l'enrôlement, sans erreur visible. Les tests unitaires, qui ne montaient pas le composant sous StrictMode, ne le voyaient pas | Requête mémorisée par jeton dans le composant (annexe A.10 s) ; test sous `<StrictMode>` ; principe retenu : un effet qui écrit côté serveur doit être idempotent ou dédoublonné |

---

## 11. Situation de travail : recherche anglophone 🟡

> À rédiger **individuellement** : décrire une recherche faite pendant le projet à partir d'une source en anglais, citer un court extrait et en donner la traduction. Proposition de Benjamin ci-dessous, à relire ; une autre piste suit.

**Contexte.** Le 02/12/2026, le premier lancement des tests de bout en bout (P-03) échoue dès l'écran d'enrôlement : l'audit axe signale une violation « grave » `label-content-name-mismatch` sur le sélecteur de langue et le lien Panier. Le bouton affiche « FR » mais son nom accessible était « Français » ; le lien affiche « Panier 0 » mais s'annonçait « Panier, 0 clé ».

**Recherche.** La règle d'axe renvoie au critère 2.5.3 *Label in Name* des WCAG 2.1 (W3C), en anglais. Le critère exige que, pour un composant dont l'étiquette contient du texte, « *the name contains the text that is presented visually* » (*le nom accessible contient le texte affiché à l'écran*). La page *Understanding 2.5.3* explique pourquoi : un utilisateur de commande vocale dit ce qu'il voit (« cliquer FR ») ; si le nom ne contient pas ce mot, la commande ne trouve pas le bouton. Elle recommande aussi que le texte visible soit placé **au début** du nom.

**Résultat.** Plutôt que de masquer la règle, le nom a été reconstruit à partir du texte visible : « FR Français » (le mot complet reste lu par les lecteurs d'écran, dans un texte visuellement masqué) et « Panier, 0 clé », où « Panier » est le texte visible lui-même. Les tests unitaires qui cherchaient le bouton par son ancien nom exact ont été adaptés, et l'audit axe tourne désormais sur chaque écran à chaque PR.

**Autre piste (à réécrire avec ses propres mots)** : pendant la mise en place des tests (PR #37), les tests fonctionnels Symfony échouaient avec l'erreur `You cannot create the client used in functional tests if the "framework.test" config is not set to true.` La documentation de Symfony sur les fichiers `.env`, en anglais, indique : « Real environment variables win over .env files. » (*Les vraies variables d'environnement l'emportent sur les fichiers .env.*) La variable `APP_ENV=dev`, imposée par `compose.yaml`, écrasait donc `APP_ENV=test` demandé par PHPUnit. Correction : retirer la variable de `compose.yaml` et laisser `api/.env` la définir.

---

## 12. Conclusion et perspectives 🟡

**À ce stade (02/12/2026)**, la conception est complète et documentée (besoins, maquettes desktop puis interactives, architecture, données, sécurité, 10 ADR, 17 diagrammes) et le socle technique est en place (environnement Docker, CI complète avec analyse statique, Semgrep et couverture à seuil bloquant, protection de `main`, backlog outillé). Toutes les features prioritaires sont fusionnées : l'API couvre le parcours **catalogue → panier → commande → paiement simulé → révélation de la clé**, avec l'authentification JWT, l'A2F du back-office, l'import chiffré des clés, l'anti-fraude et le back-office (catalogue, commandes « à vérifier », journal d'audit). Les points délicats du sujet sont prouvés par des tests qui tournent à chaque PR : la dernière clé n'est vendue qu'une fois même à 8 acheteurs simultanés, et aucune clé n'apparaît en clair ni en base, ni dans les journaux, ni dans les réponses. Depuis l'intégration de la maquette, **tout le parcours se fait dans le navigateur** : achat, révélation de la clé, espace client, back-office complet et avis modérés. Il est rejoué à chaque PR par Playwright, en français et en anglais, dans trois navigateurs, sur une stack servie comme en production et scannée par OWASP ZAP.

**Ce qui reste pour la v1** : l'e-mail de confirmation, puis la livraison (L-01 à L-05).

**Perspectives v2** (CDC §18 et ADR) : prestataire de paiement réel, rotation versionnée de la clé maître de chiffrement, sauvegardes externalisées, import asynchrone des clés, A2F généralisée, application mobile native consommant la même API.

**Bilan (base commune, à personnaliser par chaque candidat)**

- **Ce qui a fonctionné** : la règle « une feature de bout en bout par personne, relue par l'autre » a donné des PR complètes (API, base, front, tests, traductions) ; mettre les invariants dans la base (contraintes, `FOR UPDATE`, index uniques partiels) plutôt que dans le code a rendu les cas concurrents démontrables.
- **Ce qui a été difficile** : les défauts qui n'apparaissent qu'en conditions réelles. React StrictMode qui double un appel d'enrôlement, un secret vide en production, un cookie `Secure` refusé par un seul navigateur, un graphique vide une fois la CSP et le build de production en place : aucun n'était visible dans les tests unitaires.
- **Ce que nous ferions autrement** : monter la stack « type recette » et les tests de bout en bout **dès le premier jour**, et tenir les comptes rendus quotidiens au fil de l'eau plutôt que de les reconstituer.

> ⏳ Bilan personnel à ajouter par chaque candidat : ce qu'il a appris, ce qu'il défendra seul à l'oral.

---

## 13. État d'avancement de la v1

### 13.1 Fait

Conception complète (besoins, maquettes Penpot, 11 ADR, 17 diagrammes, MCD / MLD / MPD, DICP) ; socle et CI complète (T-00, T-03) ; base de données et PL/pgSQL (T-01, T-02) ; les dix features prioritaires F-01 à F-10 ; l'intégration de la maquette (C-02) et sept éléments du pool (P-01, P-02, P-03, P-05, P-06, P-11, P-12) ; les tests de sécurité croisés et l'audit d'accessibilité (L-01). Le tableau détaillé, avec les preuves dans le dépôt, est en [annexe C](#annexe-c--état-détaillé-de-ce-qui-est-fait).

### 13.2 Pas encore fait

| Domaine | Reste à faire | Ticket |
|---|---|---|
| Maquettes | Revue persona à deux avec la grille | C-02 (#3, fermée) |
| Socle | CODEOWNERS, modèles d'issue et de PR, CONTRIBUTING, import du ruleset de `main` | T-00 (#2) |
| Déploiement | Copie des sauvegardes hors de la machine ; hébergeur dans l'UE et séparation recette / production dès qu'une donnée réelle doit entrer (ADR-0011, « quand rouvrir ») | L-02 (suite) |
| Fonctionnel | E-mail de confirmation (US-33) ; remboursement d'une commande déjà payée (RG-20) ; réinitialisation du mot de passe (P-04) ; alerte de stock bas (P-09, la liste existe dans le tableau de bord) ; fusion du panier invité (P-10) | Pool |
| Dossier | Personnalisation par chaque candidat (§4.3, veille §10, recherche anglophone §11, bilan §12) ; cas k6 (§9.3.2) : la recette est déployée (T-04, L-02), reste à écrire le scénario des 50 achats simultanés de la dernière clé, à le lancer contre la recette et à reporter le résultat | L-03 (#34) |
| Livraison | Diaporama, répétition. Audit manuel RGAA avec lecteur d'écran et déclaration d'accessibilité complète (§7.10) | L-04, L-05 |

### 13.3 Points de vigilance

- **Planning** : les dix features prioritaires (F-01 à F-10) et la CI complète (T-03) sont fusionnées dans `main`. Les écrans du tunnel et du back-office sont intégrés (#68). La priorité suivante est le **déploiement en recette** (T-04), puis la livraison.
- **Recette** : le pipeline est écrit et éprouvé en local (§6.9), et **le premier déploiement sur la machine de recette a réussi le 3 décembre 2026** (1 min 38 s). La recette n'est joignable que depuis le réseau privé Tailscale : la case « déployé en recette et montré lors de la démo » de la définition de terminé se coche après la démonstration, pour chaque feature.
- **Comptes du jeu d'essai et A2F** : les deux comptes à A2F du jeu d'essai (admin et un client) ont un faux secret TOTP, illisible : leur code est refusé (401, pas de 500). Pour la démonstration, désactiver l'A2F du compte admin en base de développement (il passe alors par l'enrôlement) ou utiliser le gestionnaire, qui s'enrôle à sa première connexion. L'enrôlement exige `TOTP_ENC_KEY` dans `api/.env.local` : sans elle, l'API répond « Erreur interne ».
- **Proxy et adresse du client** : la limitation de débit s'appuie sur `Request::getClientIp()` ; derrière Caddy et Nginx, `trusted_proxies` est configuré par T-04 (variable `SYMFONY_TRUSTED_PROXIES`, testé). Docker Desktop (Windows) masque toutefois l'adresse réelle des visiteurs : la limitation de débit y voit une seule adresse, ce qui disparaît sur un hôte Linux.
- **Commande (F-06)** : choix du binôme, un client n'a **qu'une commande en attente de paiement à la fois** (le CDC ne le dit pas ; cela empêche un double clic de réserver deux fois le même panier). Le paiement (F-07) appelle `fn_valider_commande`, arrête le minuteur et invalide le cache du catalogue ; les écrans du tunnel (E04, E06 à E08) sont intégrés (#68).
- **Clés de licence (F-08)** : la route d'import `/api/admin/**` est réservée au rôle **et**, depuis F-04, à une session qui a passé le second facteur (403 sinon) ; les clés du jeu d'essai ont un faux chiffré et ne se révèlent pas (erreur 500 générique), il faut importer des clés pour la démonstration ; les secrets `LICENSE_KEY_*` et `TOTP_ENC_KEY` (F-04) sont générés par `infra/scripts/gen-secrets.sh` et à enregistrer dans chaque environnement GitHub, avec une copie hors de GitHub (leur perte est irréparable).
- **Jaquettes (F-09)** : elles sont écrites sur le disque du conteneur dans `api/public/media/jaquettes/` (dossier ignoré par Git). T-04 monte un **volume persistant** (`media_jaquettes`) partagé par l'API et Nginx, qui survit aux déploiements. Les images ne sont pas ré-encodées (pas de GD) ; le jeu d'essai référence des fichiers `jaquettes/jeu-NN.webp` qui n'existent pas, le front affiche alors un bloc de remplacement. La migration `Version20261126110000` (écriture sur `plateforme` pour `sk_app`) est jouée par le déploiement.
- **Paiement simulé (F-07)** : les écrans de paiement (E07) et de confirmation (E08) existent depuis #68. Une commande « à vérifier » garde ses clés réservées **sans limite de temps** jusqu'à la décision de l'administrateur (F-10) : la file doit être traitée. Pour la démonstration, les règles « à vérifier » se déclenchent avec un compte neuf (moins de 24 h) ou une première commande : voir la matrice de seuils du §7.5. Les valeurs des seuils sont dans `api/config/services.yaml` (`sidekey.fraude.*`) et à aligner entre environnements par T-04. La migration `Version20261126120000` (index des paiements actifs) est jouée par le déploiement.
- **CI (T-03)** : le lint du front est **oxlint** (pas ESLint) : même famille de règles, déjà en place, avertissements désormais bloquants, justifié dans l'ADR-0009. Semgrep récupère ses jeux de règles du registre à l'exécution : une indisponibilité du registre fait échouer le job (les règles de SideKey, elles, sont dans le dépôt). La couverture PHP est mesurée par instruction (pcov), pas par branche ; mesure du 30/11/2026 : 97.5 % du code de `src/`. Les audits des dépendances de développement sont informatifs, ceux de production bloquants. La règle de protection de `main` n'exige que `ci-success` : elle couvre les nouveaux jobs sans modification.
- **Back-office des commandes (F-10)** : la migration `Version20261130090000` (statut de paiement `REMBOURSE`, fonction `fn_refuser_commande`) est jouée par le déploiement. Le refus ne rembourse rien de réel (prestataire simulé). L'écran du journal d'audit existe depuis #68 (P-11).
- **Déploiement (T-04)** : la recette ne contient que le jeu d'essai, avec un mot de passe propre à l'environnement (secret `DEMO_PASSWORD`) ; ses comptes ADMIN et GESTIONNAIRE enrôlent leur A2F à la première connexion. Les sauvegardes restent sur le disque de la machine. Les cinq premières migrations ne se jouaient pas sur une base vide avant T-04 (§6.9) ; l'ordre des migrations et des fichiers SQL est désormais comparé en CI. La production de la v1 est la même machine (ADR-0011) : recette et production partagent pile, base et secrets, et la base contient le jeu d'essai ; aucune donnée personnelle réelle n'y entre.
- **Outillage** : `make coverage` appelle `php` sur le poste pour contrôler le seuil, alors que PHP n'est installé que dans le conteneur ; le script se lance à la main dans le conteneur en attendant une correction du Makefile.
- **Maquettes** : les maquettes interactives et les wireframes ont été faits dans **Penpot**, outil libre et sans limite de pages, qui reste la version de référence des 19 écrans.
- **Avis (P-01)** : le jeu d'essai contient 25 avis (15 publiés, 6 en attente, 4 refusés) pour la démonstration de E15. La langue d'un avis est celle du compte de l'auteur ; la détection automatique prévue au §6.5 n'est pas faite.
- **Captures du dossier** : elles sont produites par `scripts/captures.sh` (Playwright sur la stack « type recette », jeu d'essai frais) et se refont en une commande après une évolution de l'interface. Le script retire l'A2F factice de l'administrateur pour qu'il s'enrôle. Ce travail a révélé deux défauts corrigés : le graphique du tableau de bord était vide (hauteur des barres non calculée) et l'anglais disait « 1 reviews ».
- **Tests de bout en bout** : l'audit axe est joué sous Chromium et WebKit seulement, son injection faisant planter la page Firefox dans le pilote Playwright sous Linux ; le parcours reste vérifié sous Firefox. Les comptes clients sont choisis sans commande en attente dans le jeu d'essai (client09 en a une).
- **Tests front sous charge** : deux tests du tunnel échouaient de temps en temps quand la suite tournait avec la couverture ; le délai d'attente de Testing Library est passé de 1 à 3 s et le test du minuteur attend l'affichage au lieu de le supposer.
- **Dossier individuel** : les §4.3, §10, §11 et §12 doivent être personnalisés par chaque candidat.
- **Traçabilité** : la case « Dossier de projet complété » de C-03 a été cochée avant que le dossier n'existe ; elle est devenue vraie avec la fusion de la PR #41.

---

## 14. Annexes

### Documents du dépôt

| Annexe | Lien |
|---|---|
| Cahier des charges v1.2 | [cahier_des_charges_v1.2_SideKey.md](../cahier_des_charges_v1.2_SideKey.md) |
| Backlog | [backlog_SideKey.md](../backlog/backlog_SideKey.md) |
| Inventaire des écrans et revue persona | [ecrans.md](../maquettes/ecrans.md) · [revue-persona.md](../maquettes/revue-persona.md) |
| Spécification mobile | [mobile.md](../maquettes/mobile.md) |
| Textes FR → EN | [traduction-en.md](../maquettes/traduction-en.md) |
| ADR | [docs/adr](../adr/README.md) |
| Diagrammes UML | [docs/uml](../uml/README.md) |
| Architecture et modèle de données | [docs/architecture](../architecture/README.md) |
| Sécurité (DICP, patrons, tests croisés) | [docs/securite](../securite/README.md) |
| Audit d'accessibilité RGAA | [audit-rgaa.md](../accessibilite/audit-rgaa.md) |
| Notes de version | [v1.0.0](../versions/v1.0.0.md) |
| Installation et commandes | [README du dépôt](../../README.md) |

### Annexe A — Extraits de code complémentaires

#### A.1 Une CI bloquante extensible sans toucher à la protection de `main`

`.github/workflows/ci.yml` (extrait) — un seul contrôle, `ci-success`, est exigé par la règle de protection ; il agrège les autres jobs. Ajouter un job ne demande donc pas de modifier la règle.

```yaml
  ci-success:
    name: ci-success
    if: always()
    needs: [api, front, docker]
    runs-on: ubuntu-latest
    steps:
      - name: Tous les jobs doivent réussir
        env:
          RESULTS: ${{ join(needs.*.result, ' ') }}
        run: |
          for r in $RESULTS; do
            if [ "$r" != "success" ]; then
              echo "::error::Un job de la CI n'a pas réussi ($r)"
              exit 1
            fi
          done
```

`if: always()` est indispensable : sans lui, un job en échec ferait **sauter** `ci-success`, et un contrôle sauté ne bloque pas la fusion.

**La CI complète (T-03)** ajoute deux jobs et deux mesures à ce même agrégat, décidés dans l'[ADR-0009](../adr/0009-ci-analyse-statique-securite-et-couverture.md) :

```yaml
  ci-success:
    needs: [api, phpstan, semgrep, front, docker, database]
```

- **`phpstan`** : analyse statique PHP au **niveau 8 avec règles strictes**, sur `src/` et `tests/`. Au premier passage, 90 trouvailles ont été corrigées plutôt que mises en baseline (retours nullables non traités, `array_values` inutiles, tableaux non typés, conditions sur des `mixed`). Le code de production n'a aucune exception ; celles des tests sont écrites dans `api/phpstan.dist.neon` avec leur raison.
- **`semgrep`** : jeux `p/php` et `p/security-audit` plus `semgrep/sidekey.yml`, dont des règles qui **automatisent les règles de couches** (un contrôleur n'importe pas de repository, un service n'importe pas la requête HTTP) et interdisent le SQL concaténé. Les règles ont leurs cas de test (`semgrep --test`). Au premier passage, la règle de couche a trouvé un vrai écart : `PanierCookie`, un service qui manipulait la requête, déplacé dans `App\Http`.
- **Couverture** : pcov en CI, rapport HTML, Clover et texte publiés en artefact, tableau dans le résumé du job. **Seuil bloquant de 90 % des instructions** pour `src/Service` et `src/Repository` (ENF-07 n'en exige que 70 % ; mesure : 97,5 %), vérifié par `scripts/couverture-clover.php` ; Vitest (V8) pour le front avec des seuils de 90 %.
- **Chaîne d'approvisionnement** : chaque action GitHub est épinglée par l'empreinte de son commit (le tag figure en commentaire) et l'image Semgrep par version et par empreinte ; Dependabot ouvre une PR hebdomadaire par écosystème, qui passe par la même CI.

#### A.2 Vérifier le titre de PR sans risque d'injection

`.github/workflows/pr-title.yml` (extrait) — le titre, saisi par l'utilisateur, est passé par **variable d'environnement** et jamais interpolé dans le script : un titre contenant `$(…)` ne peut pas exécuter de commande sur le runner.

```yaml
        env:
          TITLE: ${{ github.event.pull_request.title }}
        run: |
          pattern='^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([a-z0-9._-]+\))?!?: .{3,100}$'
          if printf '%s' "$TITLE" | grep -Eq "$pattern"; then
            echo "Format valide."
          else
            echo "::error::Titre invalide. Attendu : type(portée optionnelle): description"
            exit 1
          fi
```

#### A.3 Une sonde de santé qui ne divulgue rien

`api/src/Controller/Api/HealthController.php` — utilisée par la CI, le déploiement et la supervision ; elle ne renvoie ni version ni environnement, et n'est jamais mise en cache.

```php
#[Route('/api/health', name: 'api_health', methods: ['GET'])]
public function __invoke(): JsonResponse
{
    $response = new JsonResponse(['status' => 'ok'], Response::HTTP_OK);
    $response->headers->set('Cache-Control', 'no-store');

    return $response;
}
```

#### A.4 Client HTTP du front

`front/src/api/client.ts` (extrait) — même origine (`credentials: 'same-origin'`), erreurs HTTP transformées en exceptions explicites, `fetch` injectable pour les tests.

```ts
export async function fetchHealth(fetchFn: typeof fetch = fetch): Promise<HealthStatus> {
  const response = await fetchFn(apiUrl('health'), {
    headers: { Accept: 'application/json' },
    credentials: 'same-origin',
  })
  if (!response.ok) {
    throw new Error(`API indisponible (HTTP ${response.status})`)
  }
  return (await response.json()) as HealthStatus
}
```

#### A.5 Réalisations métier : authentification (F-03) et catalogue (F-01)

##### A.5.1 Authentification (F-03)

**a) Rejouer un jeton de rafraîchissement ne doit jamais réussir : rotation atomique en Lua**

`api/src/Infrastructure/Redis/RedisStockRefresh.php` (composant d'accès aux données Redis, extrait) — Redis exécute le script d'un bloc : deux requêtes simultanées avec le même jeton ne peuvent pas toutes deux le consommer. Un jeton déjà consommé (marqueur `used`) révoque toute la famille.

```lua
local actif = redis.call('GET', KEYS[1])            -- refresh:{empreinte}
if actif then
    local separateur = string.find(actif, ':', 1, true)
    local utilisateur = string.sub(actif, 1, separateur - 1)
    local famille = string.sub(actif, separateur + 1)
    redis.call('SET', KEYS[3], actif, 'EX', ARGV[1])  -- le successeur hérite du compte et de la famille
    redis.call('DEL', KEYS[1])                        -- l'ancien jeton n'est plus actif
    redis.call('SET', KEYS[2], famille, 'EX', ARGV[1])-- marqueur « consommé »
    ...
    return {1, utilisateur, famille}
end
local famille = redis.call('GET', KEYS[2])           -- refresh:used:{empreinte}
if famille then                                      -- jeton déjà consommé : vol probable
    for _, membre in ipairs(redis.call('SMEMBERS', ARGV[2] .. 'family:' .. famille)) do
        redis.call('DEL', ARGV[2] .. membre)         -- toute la famille est révoquée
    end
    return {-1, '', famille}
end
return {0, '', ''}
```

**b) Le service qui orchestre le cycle de vie des jetons (couche métier)**

`api/src/Service/Auth/SessionService.php` (extrait) — aucune connaissance de HTTP : il reçoit une chaîne et lève une exception métier traduite en 401 par `ApiExceptionSubscriber`.

```php
public function rafraichir(string $jetonRefresh): Session
{
    if (1 !== preg_match(self::FORMAT_JETON, $jetonRefresh)) {
        throw new SessionInvalideException();   // jamais de requête Redis pour une valeur forgée
    }
    $nouveauJeton = self::nouveauJeton();
    $rotation = $this->refresh->faireTourner(self::empreinte($jetonRefresh), self::empreinte($nouveauJeton));

    if (Rotation::Reutilisation === $rotation->issue) {
        $this->revocation->revoquerFamille((string) $rotation->familleId, self::DUREE_ACCES);  // jetons d'accès compris
        $this->logger->warning('Réutilisation d\'un jeton de rafraîchissement : session révoquée', ['familleId' => $rotation->familleId]);
        throw new SessionInvalideException();
    }
    ...
}
```

**c) Le contrôleur : validation, CSRF, cookies, aucune règle métier**

`api/src/Controller/Api/AuthController.php` (extrait) — `#[MapRequestPayload(acceptFormat: 'json')]` valide le DTO et refuse tout autre type de contenu (un formulaire inter-site reçoit 415) ; la route de rafraîchissement vérifie l'origine et la double soumission **avant** de toucher au jeton.

```php
#[Route('/api/token/refresh', name: 'api_token_refresh', methods: ['POST'])]
public function refresh(Request $requete): JsonResponse
{
    $this->csrf->verifier($requete);                 // Origin + X-CSRF-Token signé : 403 sans consommer le jeton
    $jeton = $this->cookies->lireRefresh($requete) ?? throw new SessionInvalideException();

    $session = $this->sessions->rafraichir($jeton);
    $reponse = self::json(SessionResponse::depuis($session));
    $this->cookies->poser($reponse, $session->jetonRefresh);   // HttpOnly; Secure; SameSite=Strict; Path=/api/token/refresh
    return $reponse;
}
```

**d) Utilisateur, fournisseur et autorisation (couche sécurité)**

`api/src/Security/UtilisateurProvider.php` (extrait) — pas d'entité Doctrine : le compte est lu en base par `UtilisateurRepository` (SQL paramétré, projection sans secret) et **relu à chaque requête** ; un compte désactivé ou supprimé est refusé aussitôt.

```php
private function charger(string $id, ?string $jti = null, ?string $familleId = null, ?int $expiration = null): Utilisateur
{
    $compte = $this->comptes->parId($id);
    if (null === $compte || !$compte->actif) {
        throw new UserNotFoundException();   // rien ne distingue « inconnu » de « désactivé »
    }
    return new Utilisateur($compte, $jti, $familleId, $expiration);
}
```

`api/src/Security/Voter/RbacVoter.php` (extrait) — la matrice du CDC §11.5 vit dans l'énumération `Permission` ; les rôles du jeton ne servent jamais à décider, ceux de la base oui.

```php
protected function voteOnAttribute(string $attribute, mixed $subject, TokenInterface $token): bool
{
    $utilisateur = $token->getUser();
    $permission = Permission::tryFrom($attribute);
    if (!$utilisateur instanceof Utilisateur || null === $permission) {
        return false;   // refus par défaut
    }
    return [] !== array_intersect($utilisateur->compte->roles, $permission->rolesAutorises());
}
```

**e) Configuration : refus par défaut, argon2id, JWT RS256**

`api/config/packages/security.yaml` et `lexik_jwt_authentication.yaml` (extraits) :

```yaml
security:
    password_hashers:
        App\Security\Utilisateur: { algorithm: argon2id }   # « auto » donne du bcrypt avec Symfony 7.4
    firewalls:
        api: { pattern: ^/api, stateless: true, provider: utilisateurs, jwt: ~ }
    access_control:                                         # la dernière règle ferme tout le reste
        - { path: '^/api/(health|inscription|connexion|token/refresh)$', roles: PUBLIC_ACCESS }
        - { path: '^/api/panier(/|$)', roles: PUBLIC_ACCESS }
        - { path: '^/api', roles: IS_AUTHENTICATED_FULLY }
lexik_jwt_authentication:
    token_ttl: 900          # 15 minutes
    user_id_claim: sub
    token_extractors:       # en-tête seulement : jamais cookie ni URL
        cookie: { enabled: false }
        query_parameter: { enabled: false }
```

##### A.5.2 Catalogue : requête paramétrée, cache et contrôleur (F-01)

**f) Une recherche filtrée sans aucune concaténation de valeur du client**

`api/src/Repository/CatalogueRepository.php` (composant d'accès aux données SQL, extrait) — chaque critère est un fragment constant ajouté seulement s'il est présent ; ses valeurs sont des paramètres liés, listes comprises ; le tri vient d'une liste blanche ; les jokers `%` et `_` de la recherche sont échappés.

```php
if (null !== $f->recherche) {
    $sql .= " AND lower(translate(j.titre, :accents, :sansAccent)) LIKE :motif ESCAPE '\\'";
    $params['motif'] = RechercheTitre::motifContient($f->recherche);   // « % » devient « \% » : un caractère, pas un joker
}
if ([] !== $f->plateformes) {
    $sql .= ' AND p.code IN (:plateformes)';
    $params['plateformes'] = $f->plateformes;
    $types['plateformes'] = ArrayParameterType::STRING;
}
// ...
$base.' SELECT ... FROM b ORDER BY '.$filtres->tri->clauseSql().' LIMIT :limite OFFSET :decalage'
```

`api/src/Service/Catalogue/TriCatalogue.php` — le client envoie un mot-clé, jamais une colonne : toute autre valeur est refusée en 422 avant d'atteindre la base.

```php
enum TriCatalogue: string
{
    case Titre = 'titre';
    case PrixCroissant = 'prix_asc';
    // ...
    public function clauseSql(): string
    {
        return match ($this) {
            self::Titre => 'b.titre ASC, b.id ASC',
            self::PrixCroissant => 'b.prix_min ASC, b.titre ASC, b.id ASC',   // l'identifiant en dernier : ordre total, pagination stable
            // ...
        };
    }
}
```

**g) Le service : cache en lecture directe, 404 jamais mis en cache**

`api/src/Service/Catalogue/CatalogueService.php` (extrait) — aucune connaissance de HTTP ; un slug hors format n'atteint ni Redis ni PostgreSQL.

```php
public function fiche(string $slug, Langue $langue): JeuFiche
{
    if (\strlen($slug) > self::SLUG_MAX || 1 !== preg_match(self::SLUG, $slug)) {
        throw new JeuIntrouvableException();   // pas de clé Redis fabriquée par le client
    }
    $fiche = $this->cache->fiche($slug, $langue);
    if (null === $fiche) {
        $fiche = $this->recherche->fiche($slug, $langue) ?? throw new JeuIntrouvableException();   // un 404 n'est jamais mis en cache
        $this->cache->memoriserFiche($slug, $langue, $fiche);
    }
    return $fiche;
}
```

**h) Invalider toutes les listes en une opération**

`api/src/Infrastructure/Redis/RedisCatalogueCache.php` (extrait) — la version fait partie de la clé : l'incrémenter rend les anciennes listes inatteignables ; elles expirent seules.

```php
public function invaliderListes(): void
{
    $this->redis->incr(self::CLE_VERSION);          // cache:jeux:version
}
private function cleListe(FiltresCatalogue $filtres, Langue $langue): ?string
{
    $version = $this->version();                   // null si Redis ne répond pas : lecture directe en base
    return null === $version ? null : sprintf('cache:jeux:v%d:%s:%s', $version, $langue->value, $filtres->empreinte());
}
```

**i) Le contrôleur : validation des paramètres par DTO, aucune requête**

`api/src/Controller/Api/JeuController.php` (extrait) — `#[MapQueryString]` valide `RechercheCatalogueRequest` (formats, bornes, liste blanche) ; une valeur invalide donne un 422 qui désigne le paramètre fautif.

```php
#[Route('/api/jeux', name: 'api_jeux_liste', methods: ['GET'])]
public function liste(Request $requete, #[MapQueryString(validationFailedStatusCode: Response::HTTP_UNPROCESSABLE_ENTITY)] RechercheCatalogueRequest $criteres = new RechercheCatalogueRequest()): JsonResponse
{
    $page = $this->catalogue->liste($criteres->versFiltres(), Langue::depuis($requete->getLocale()));
    return $this->reponse(CatalogueResponse::liste($page), 60);   // Cache-Control public, max-age=60, Vary: Accept-Language
}
```

#### A.6 Panier dans Redis : écriture et expiration en une seule transaction (F-05)

`api/src/Infrastructure/Redis/RedisPanierStore.php` — un panier est un hash Redis (offre → quantité). L'écriture et le renouvellement de l'expiration partent ensemble dans `MULTI` / `EXEC` : il n'existe jamais de panier sans date d'expiration, et un panier abandonné disparaît seul, sans tâche de purge.

```php
public function definir(PanierId $panier, string $offreId, int $quantite): void
{
    $this->redis->multi()
        ->hSet($panier->cle, $offreId, (string) $quantite)
        ->expire($panier->cle, $this->ttl($panier))   // 24 h (visiteur) ou 7 j (client), repoussé à chaque écriture
        ->exec();
}
```

Le panier ne contient que des identifiants et des quantités : prix, titres et stock sont relus dans PostgreSQL à chaque affichage (RG-11). La clé Redis vient d'un `PanierId` construit à partir d'un uuid validé, jamais d'une valeur brute du cookie : un client ne peut pas désigner la clé d'un autre.

#### A.7 Comptes SGBD à moindre privilège (T-01)

`api/sql/roles/02_privileges.sql` — tout est refusé, puis accordé table par table. Le compte de l'API ne peut ni supprimer une clé, une commande ou un paiement, ni corriger une trace.

```sql
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, sk_app, sk_reporting;

-- Données sensibles : jamais de DELETE (une clé vendue, une commande, un paiement ne disparaissent pas)
GRANT SELECT, INSERT, UPDATE ON cle_licence, commande, paiement TO sk_app;

-- Traces : ajout seul (le journal et l'historique ne se corrigent pas)
GRANT SELECT, INSERT ON journal_audit, commande_historique TO sk_app;
```

Quatre comptes séparent les usages : `sk_owner` (migrations, propriétaire du schéma), `sk_app` (API et worker), `sk_reporting` (vues sans donnée personnelle, lecture seule) et `sk_backup` (lecture de toutes les données pour `pg_dump`). Les droits sont vérifiés par des connexions réelles avec chaque compte (`api/tests/Database/03_roles_test.sql`).

#### A.8 Back-office du catalogue : verrou optimiste et image validée par son contenu (F-09)

**k) Refuser la seconde écriture sans rien lire avant : le verrou est dans l'UPDATE**

`api/src/Repository/OffresAdminRepository.php` (couche données, extrait) — la version lue par l'écran est rendue à la modification. La condition `AND version = :attendue` et l'incrément se font dans **une seule instruction** : il n'existe aucune fenêtre entre « lire la version » et « écrire » où un collègue pourrait passer.

```php
$ligne = $this->connexion->fetchAssociative(
    <<<'SQL'
        UPDATE offre SET prix_ttc = CAST(:prix AS numeric), seuil_alerte = :seuil, actif = :actif,
                         version = version + 1, modifie_le = now()
         WHERE id = :id::uuid AND version = :attendue
        RETURNING id::text
        SQL,
    ['prix' => $prix, 'seuil' => $seuilAlerte, 'actif' => $actif, 'id' => $offreId, 'attendue' => $versionAttendue],
    ['seuil' => ParameterType::INTEGER, 'actif' => ParameterType::BOOLEAN, 'attendue' => ParameterType::INTEGER],
);

if (false === $ligne) {
    // Aucune ligne modifiée : l'offre n'existe pas, ou sa version a changé (un collègue a écrit avant).
    $actuelle = $this->connexion->fetchOne('SELECT version FROM offre WHERE id = :id::uuid', ['id' => $offreId]);

    throw false === $actuelle ? CatalogueException::introuvable() : new ConflitOffreException((int) $actuelle);
}
```

Pourquoi ici : un verrou pessimiste (`FOR UPDATE`) tiendrait une transaction ouverte pendant qu'un gestionnaire remplit un formulaire, parfois des minutes. Le verrou optimiste ne retient rien : il détecte le conflit au moment d'écrire et le **dit** (409 avec `versionActuelle`) au lieu d'écraser en silence. Le test d'intégration enchaîne les deux écritures avec la même version : la seconde est refusée et le prix du premier gestionnaire est intact.

**l) Valider une image par ce qu'elle contient, pas par ce qu'elle prétend être**

`api/src/Service/Catalogue/Gestion/ValidationJaquette.php` (couche métier, extrait) — ni le nom ni le `Content-Type` n'entrent en jeu ; chaque contrôle écarte une famille d'attaque.

```php
if ($taille > self::OCTETS_MAX) {
    throw new JaquetteInvalideException(JaquetteInvalideException::TROP_LOURDE, ['%max%' => intdiv(self::OCTETS_MAX, 1024)]);
}
if ($taille < self::OCTETS_MIN || 'RIFF' !== substr($contenu, 0, 4) || 'WEBP' !== substr($contenu, 8, 4)) {
    throw new JaquetteInvalideException(JaquetteInvalideException::TYPE);
}
$declaree = unpack('V', substr($contenu, 4, 4));
if (false === $declaree || $declaree[1] + 8 !== $taille) {
    throw new JaquetteInvalideException(JaquetteInvalideException::TYPE);   // tronqué ou suivi de données parasites
}

$infos = @getimagesizefromstring($contenu);
if (false === $infos || 'image/webp' !== ($infos['mime'] ?? null)) {
    throw new JaquetteInvalideException(JaquetteInvalideException::TYPE);
}
[$largeur, $hauteur] = $infos;
foreach ([$largeur, $hauteur] as $cote) {
    if ($cote < self::COTE_MIN || $cote > self::COTE_MAX) {
        throw new JaquetteInvalideException(JaquetteInvalideException::DIMENSIONS, ['%min%' => self::COTE_MIN, '%max%' => self::COTE_MAX]);
    }
}
```

La **longueur déclarée** du conteneur RIFF est comparée à la longueur réelle : sans ce contrôle, `getimagesizefromstring` accepterait un WebP valide **suivi** d'un script (il ne lit que l'en-tête). Les dimensions sont bornées pour écarter les bombes de décompression. Le service qui l'appelle (`GestionJaquettes`) valide **avant** d'écrire, écrit le fichier sous un nom régénéré, met la base à jour, et retire le fichier neuf si la base échoue : aucun fichier orphelin, aucun fichier écrit pour une image refusée.

**m) À l'écran : annoncer le conflit, garder la saisie, proposer l'action**

`front/src/features/admin/OffersManager.tsx` (front, extrait) — un 409 portant `versionActuelle` n'est pas une erreur de champ : l'écran l'affiche dans une alerte, conserve ce que le gestionnaire vient de saisir et propose de recharger l'offre.

```tsx
} catch (error) {
  if (isOfferConflict(error)) {
    // Conflit de version : message explicite de l'API, saisie conservée pour être refaite après rechargement.
    setConflict({ id: offer.id, message: error.body.message ?? t('admin.offers.conflictTitle') })
  } else {
    setFeedback(adminFeedback(error, t))
  }
}
```

Après « Recharger l'offre », l'écran relit le jeu (nouvelle version, nouveau prix du collègue) et la modification suivante part avec la bonne version : le test `CONFLIT : annonce explicitement…` joue tout ce parcours.

#### A.9 Paiement simulé : le prestataire hors transaction, un seul débit garanti par la base (F-07)

**n) Un seul paiement actif par commande, sans « si pas déjà payé »**

`api/sql/schema/005_paiement_actif.sql` — l'application appelle le prestataire **hors transaction** (aucun verrou n'est tenu pendant un appel externe). Deux requêtes simultanées, avec deux clés d'idempotence différentes, pourraient donc toutes deux le joindre. Un contrôle applicatif « lire le statut puis agir » ne l'empêcherait pas ; l'index unique le garantit à l'insertion, de façon atomique.

```sql
CREATE UNIQUE INDEX uq_paiement_commande_actif
    ON paiement (commande_id)
    WHERE statut IN ('EN_ATTENTE', 'ACCEPTE');
```

Les paiements `REFUSE` et `ERREUR` n'y figurent pas : un refus n'empêche pas un nouvel essai (US-36). `PaiementRepository::ouvrir` traduit la violation en `PaiementEnCoursException` (409). Une tentative restée `EN_ATTENTE` plus d'une minute (processus mort avant la réponse) est marquée `ERREUR` à l'ouverture suivante : elle ne bloque pas la commande.

**o) L'ordre qui protège le client : contrôler, réserver, ouvrir, appeler, conclure**

`api/src/Service/Paiement/PaiementService.php` (couche métier, extrait) — tout ce qui peut refuser un paiement le fait **avant** le prestataire ; une exception du prestataire vaut « pas de réponse », jamais « accepté ».

```php
$existant = $this->paiements->parCle($cle->empreinte, $compte->id);
if (null !== $existant) {
    return $this->rejouer($existant, $reference, $compte);        // même réponse, aucun nouveau débit
}

$contexte = $this->controlerAvantDebit($compte, $reference, $maintenant);   // blocage, état, plafond de clés ; Redis KO → 503

if (!$this->idempotence->reserver($cle->empreinte)) {
    throw new PaiementEnCoursException();                          // même clé, requête simultanée
}
try {
    $ouvert = $this->paiements->ouvrir($reference, $compte->id, $cle->empreinte, self::MARGE_EXPIRATION_SECONDES);
} catch (\Throwable $e) {
    $this->libererCle($cle);                                       // rien n'est écrit : la clé reste utilisable
    throw $e;
}

$resultat = $this->interroger($contexte, $carte, $cle);            // HORS transaction
if (!$resultat->estAccepte()) {
    $this->echouer($compte, $ouvert, $resultat, $carte, $adresseIp);   // 402, échec compté, blocage au 3e
}

return $this->conclure($compte, $contexte, $ouvert, $resultat, $carte, $adresseIp, $maintenant);
```

`conclure` décide « à vérifier » (règle pure `PolitiqueFraude`), puis `PaiementRepository::accepter` écrit le paiement **et** fait avancer la commande dans une seule transaction : `fn_valider_commande` (clés vendues) ou passage à `A_VERIFIER` (clés conservées). Si la réservation a expiré pendant l'appel, rien n'est modifié, le paiement est marqué « à rembourser » et un journal critique est écrit.

**p) Une vraie fenêtre glissante de 24 h, et un blocage posé atomiquement**

`api/src/Infrastructure/Redis/RedisCompteursFraude.php` (extrait) — un compteur à TTL repartirait de zéro à heure fixe et laisserait passer 2 × 10 clés autour du changement de fenêtre ; on compte donc les clés payées dans les 86 400 dernières secondes. Le blocage est posé par le même script Lua que l'incrément : pas de course entre deux échecs simultanés, pas de compteur sans expiration.

```php
public function clesAcheteesSur24h(string $utilisateurId): int
{
    $depuis = $this->horloge->now()->getTimestamp() - self::FENETRE_CLES;

    // « ( » : borne exclusive, une clé payée il y a exactement 24 h ne compte plus
    return (int) $this->redis->zCount('fraud:keys24h:'.self::utilisateur($utilisateurId), '('.$depuis, '+inf');
}
```

```lua
local echecs = redis.call('INCR', KEYS[1])
if echecs == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
if echecs >= tonumber(ARGV[2]) then
    redis.call('SET', KEYS[2], '1', 'EX', ARGV[1])
    redis.call('DEL', KEYS[1])
    return 0
end
return tonumber(ARGV[2]) - echecs
```

#### A.10 Décider d'une commande « à vérifier » : verrou, contrôle et trace dans une seule transaction (F-10)

**q) La décision et sa trace partent ensemble ou pas du tout**

`api/src/Repository/CommandesAdminRepository.php` (couche données, extrait de `decider()`) — le nom de la fonction SQL est une constante choisie par le code (`fn_valider_commande` ou `fn_refuser_commande`), jamais une valeur reçue. Le journal d'audit est appelé **sur la même connexion** : si l'écriture de la trace échoue, la décision est annulée avec elle.

```php
return $this->connexion->transactional(function (Connection $c) use (/* … */): DecisionCommande {
    $c->executeStatement('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    $c->executeStatement("SELECT set_config('sidekey.auteur_id', :u, true)", ['u' => $acteurId]);   // auteur de l'historique

    $commande = $c->fetchAssociative(
        'SELECT id::text AS id, statut FROM commande WHERE reference = CAST(:r AS uuid) FOR UPDATE',
        ['r' => strtolower($reference)],
    );
    if (false === $commande) {
        throw new CommandeIntrouvableException();
    }
    // Contrôle sous verrou : un second administrateur attend, puis relit une commande déjà traitée → 409
    if ('A_VERIFIER' !== $commande['statut']) {
        throw new CommandeNonAVerifierException();
    }

    $resultat = $c->fetchOne("SELECT $fonction(CAST(:c AS uuid))", ['c' => $commande['id']]);
    $this->audit->tracer($action, 'commande', $commande['id'], $acteurId, $adresseIp);   // même transaction
    // …
});
```

**r) Rembourser sans rien perdre : la fonction défensive**

`api/sql/functions/003_refus_commande.sql` — même écriture que les fonctions de T-02 (`SECURITY INVOKER`, `search_path` figé, paramètres contrôlés, erreurs par SQLSTATE). La fonction revérifie elle-même le statut : appelée hors de l'API, elle reste sûre.

```sql
SELECT * INTO v_commande FROM commande WHERE id = p_commande FOR UPDATE;
IF NOT FOUND THEN
    RAISE EXCEPTION 'fn_refuser_commande : commande % introuvable', p_commande USING ERRCODE = 'P0002';
END IF;
IF v_commande.statut <> 'A_VERIFIER' THEN
    RAISE EXCEPTION '…n''est pas à vérifier (statut %)', v_commande.statut USING ERRCODE = 'SK005';
END IF;

UPDATE cle_licence k                                   -- clés jamais vendues ni révélées : retour en stock
   SET statut = 'DISPONIBLE', reservee_le = NULL, ligne_commande_id = NULL, modifie_le = now()
  FROM ligne_commande l
 WHERE l.id = k.ligne_commande_id AND l.commande_id = p_commande AND k.statut = 'RESERVEE';
GET DIAGNOSTICS v_liberees = ROW_COUNT;

UPDATE paiement SET statut = 'REMBOURSE', modifie_le = now() WHERE commande_id = p_commande AND statut = 'ACCEPTE';
UPDATE commande SET statut = 'REMBOURSEE', modifie_le = now() WHERE id = p_commande;   -- transition contrôlée par trigger
```

Le refus ne supprime rien : la commande, son paiement et son historique restent (pièces comptables, RG-05) ; seules les clés, qui n'ont jamais été livrées, redeviennent vendables.

**s) Un effet React rejoué ne doit pas créer un second secret (correctif A2F)**

`front/src/features/auth/SecondFactorStep.tsx` — en développement, React StrictMode monte deux fois chaque composant. L'enrôlement était donc demandé deux fois : le QR code affiché correspondait au premier secret, mais la base gardait le second, et **tous les codes étaient refusés**. Ce bug a été découvert en testant F-10 avec un vrai compte administrateur. La requête est désormais mémorisée par jeton : un effet rejoué réutilise la même promesse.

```tsx
const enrolmentRequest = useRef<{ token: string; request: Promise<EnrolmentPayload> } | null>(null)

useEffect(() => {
  if (mode !== 'enrolment') return
  let cancelled = false
  if (enrolmentRequest.current?.token !== token) {
    enrolmentRequest.current = { token, request: startEnrolment(token) }   // un seul appel par jeton
  }
  enrolmentRequest.current.request.then(
    (data) => { if (!cancelled) setEnrolment(data) },
    (error: unknown) => { if (!cancelled) handleError(error) },
  )
  return () => { cancelled = true }
}, [mode, token])
```

Un test rend le composant sous `<StrictMode>` et vérifie qu'un seul enrôlement est demandé.

#### A.11 Déployer sans secret sur la machine, et revenir en arrière (T-04)

Le déploiement tient dans **un seul flux SSH** : le runner fabrique un script qui contient l'archive de `infra/`, le fichier d'environnement issu des secrets de l'environnement GitHub et l'appel à `deploy.sh`. Les secrets ne passent donc jamais dans une ligne de commande (visible dans la liste des processus) et la machine n'a besoin d'aucun dépôt cloné.

```sh
# infra/scripts/build-payload.sh (extrait) — l'étiquette est validée avant d'entrer dans le script envoyé
case "$TAG" in *[!A-Za-z0-9._-]* | '') echo "Étiquette invalide : $TAG" >&2; exit 1 ;; esac
...
# Le script produit : il se défait de la connexion GHCR quoi qu'il arrive, et ferme l'entrée standard du déploiement
#   trap 'docker logout ghcr.io' EXIT
#   base64 -d <<'__SK_ENV__' > .env.incoming        (secrets, jamais dans une commande)
#   main </dev/null                                  (aucune commande ne « mange » la suite du script)
```

`infra/scripts/deploy.sh` (extrait) — chaque étape est idempotente, la sauvegarde précède toute migration, et l'échec de relance déclenche le retour arrière :

```sh
SCHEMA=$(dc exec -T database psql -X -At -U "$ADMIN" -d "$DB" \
    -c "SELECT to_regclass('public.doctrine_migration_versions') IS NOT NULL")
if [ "$SCHEMA" = "t" ]; then sh "$STACK_DIR/scripts/backup.sh" "avant-$TAG"; fi   # première installation : rien à sauvegarder

outils php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration

if ! dc up -d --wait --wait-timeout 180 --remove-orphans; then
    [ -z "$PREVIOUS" ] || sh "$STACK_DIR/scripts/rollback.sh" "$PREVIOUS"      # images seulement
    exit 1
fi
```

Deux choix qui ne se voient pas dans le code : (1) le déploiement **ne restaure jamais la base de lui-même** : écraser des données est un acte humain, décrit dans le [mode d'emploi](../exploitation/deploiement-et-retour-arriere.md) ; (2) la production réutilise **la même image** que la recette (`docker buildx imagetools create` ajoute l'étiquette `vX.Y.Z` au condensat déjà testé), ce que prouve l'identité du condensat, pas un processus de reconstruction « à l'identique ».

### Annexe B — Détail des tests

| Partie | Tests | Résultat |
|---|---|---|
| API : unitaires (`tests/Unit`) | Sonde de santé, gestionnaire d'erreurs, panier, libération des réservations ; **F-03** : politique de mot de passe (12 à 128, accents, emojis, mots triviaux, identité), service de connexion (anti-énumération, limitation, A2F, migration bcrypt → argon2id), service de session (rotation, réutilisation, famille, déconnexion), inscription, **matrice RBAC** (4 rôles × 7 permissions), CSRF (origines hostiles, double soumission naïve, cookies), abonné JWT (portée, révocation, Redis indisponible), fournisseur d'utilisateurs, DTO de sortie sans secret, **F-01** : service du catalogue (cache-aside, 404 jamais mis en cache, invalidation par jeu et par liste, slugs forgés), filtres bornés, recherche sans accent ni casse, jokers échappés, tri en liste blanche, prix en centimes ; **F-08** : AES-GCM (aller-retour, IV aléatoire, chiffré altéré octet par octet, tronqué, recopié sur une autre offre, autre clé maître), HMAC (forme canonique, dépend du secret), secrets invalides, normalisation et formats refusés (formules, injections, contrôles), import (rapport, doublons, BOM, point-virgule, lots de 500, plafond de 1 000, panne en cours), révélation, Voter de propriété ; **F-04** : vecteurs de la RFC 6238, codes de secours (format, unicité, normalisation), chiffrement du secret TOTP, service A2F (limitation, rejeu, usage unique, secret illisible), portée du jeton par route, revendication `a2f`, voter du back-office; **F-06** : passage de commande (montant relu, langue, minuteur, panier vidé, cache invalidé), compte non vérifié, panier vide ou modifié, PEGI 18 sans déclaration, offre désactivée, stock insuffisant tout ou rien, une commande en attente à la fois, Redis en panne après validation, commande d'autrui, annulation; **F-09** : validation d'une image par son contenu (16 contenus hostiles, dimensions), saisie d'un jeu (titre, slug, date, PEGI, descriptions de 10 à 4 000 caractères sans HTML, genres), services de gestion avec doublures (revalidation, audit, **invalidation du cache** à chaque écriture, aucune trace ni invalidation quand l'écriture échoue, fichier orphelin retiré), stockage des fichiers (nom régénéré, suppression limitée à ses propres fichiers), erreurs par champ du gestionnaire d'exceptions ; **F-07** : carte (Luhn, expiration, jamais affichée ni sérialisée, absente des traces), les **quatre cartes de test**, clé d'idempotence, seuils RG-14 **aux frontières** (149,99 / 150,00 / 150,01 € ; 24 h pile ; 10 clés), configurations dangereuses refusées, service de paiement avec doublures (rejeu, refus, blocage au 3ᵉ échec, plafond, commande à vérifier, Redis injoignable, expiration pendant l'appel, prestataire en exception, aucune donnée de carte dans les traces) ; **F-10** : service du back-office des commandes avec doublures (consultation, validation, refus, cache du catalogue invalidé pour les seuls jeux concernés après un refus, panne Redis journalisée sans annuler la décision) | 606 / 606 ✅ |
| API : intégration (`tests/Integration`) | PostgreSQL et Redis réels : panier, stock et réservation ; **F-03** : `RedisStockRefresh` (TTL 7 j, rotation, réutilisation, expiration réelle), `RedisRevocationJwt`, `RedisLimiteurDebit` (fenêtre fixe, `Retry-After`), `UtilisateurRepository` (casse, rôles, doublon, injections SQL, compte anonymisé), parcours HTTP complet inscription, connexion, refresh, rotation, déconnexion, **F-01** : `CatalogueRepository` (filtres combinés, tris, pagination, fiche, langue de repli, injections), `RedisCatalogueCache` (clés, TTL, version des listes, entrée corrompue, Redis arrêté), API `/api/jeux` de bout en bout (cache et invalidation) ; **F-08** : import multipart de bout en bout (rapport, compteurs en base, suffixes, journal, réimport, rôles, offre inconnue ou retirée, fichier absent, trop gros, mauvaise extension, 1 001 lignes, message EN), révélation (acheteur, journal à chaque affichage, IP hachée, clé d'autrui = 404, commande à vérifier ou remboursée = 409, back-office = 403, chiffré altéré = 500 générique) ; **F-04** : dépôt SQL de l'A2F (secret binaire, activation tout ou rien, code consommé une fois), `RedisUsageUniqueTotp`, parcours HTTP d'enrôlement et de connexion en deux étapes; **F-06** : parcours HTTP panier → commande (clés réservées, historique avec auteur, minuteur Redis de 15 min, panier vidé), prix imposé par le client ignoré, consultation et historique, clés d'une commande payée sans leur valeur, une commande en attente à la fois, annulation et remise en stock, expiration par la tâche planifiée, panier modifié, PEGI 18, compte non vérifié, panier vide, commande d'autrui = 404 identique, back-office et visiteur refusés ; **concurrence réelle** sur la dernière clé (8 processus) et entrelacement déterministe de deux transactions; **F-09** : dépôts du back-office contre PostgreSQL avec le rôle `sk_app` (CRUD, écriture tout ou rien, slug numéroté, suppression logique, recherche sans accent, jokers, **verrou optimiste**, clés étrangères et contraintes), parcours HTTP complet avec Redis réel (**le cache public est invalidé par chaque écriture**, compteur de version des listes, journal d'audit, traduction FR / EN, pagination, validation par champ) ; **F-07** : dépôt du paiement contre PostgreSQL (ouverture, **index des paiements actifs**, tentative abandonnée, acceptation atomique, à vérifier, expiration pendant l'appel, rejeu), compteurs Redis réels (**fenêtre glissante**, blocage atomique, TTL), idempotence `SET NX`, parcours HTTP complet du paiement (36 cas : cartes, refus, nouvel essai, blocage, plafond, commande à vérifier, IDOR, validation) ; **F-10** : parcours HTTP du back-office des commandes (file « à vérifier » plus anciennes d'abord, recherche par début de référence, pagination, détail et historique avec auteur, validation → clés révélables par l'acheteur, refus → clés en stock et paiement `REMBOURSE`, **double décision refusée (409)**, commande en attente de paiement non validable, filtres et références forgés), journal d'audit (filtres action, ressource, auteur, dates ; plus récentes d'abord ; lecture seule) ; **C-02 et pool** : espace client (profil, e-mail sous mot de passe, export sans secret, A2F facultative, suppression par anonymisation, routes fermées sans jeton), tableau de bord (indicateurs, ventes sur 7 jours, droits par rôle), comptes et rôles (recherche à jokers échappés, son propre rôle refusé, trace), avis (achat payé requis, un avis par jeu, modération et trace) | 416 / 416 ✅ |
| API : sécurité (`tests/Security`) | **F-03** : JWT falsifié, `alg: none` (5 variantes), confusion RS256 / HS256, mauvaise clé, expiré, révoqué, jeton intermédiaire A2F, charges hostiles ; matrice RBAC complète **par HTTP** (403 générique, 401 visiteur) ; CSRF du refresh (Origin, double soumission, jeton non consommé après refus) ; injections SQL, confusion de types, mass assignment, XSS dans les noms, énumération et temps de réponse, limitation par adresse ; **F-01** : injections SQL par la recherche, le tri et les filtres, jokers LIKE, confusion de types, clés Redis forgées, déni de service par la taille, aucun écho de la saisie ; **F-08** : aucune clé en clair dans la base, les journaux ni les réponses (4 variantes d'écriture, hexadécimal compris), chiffré versionné avec IV et étiquette, empreinte HMAC et non simple SHA-256 ; **F-04** : back-office fermé sans second facteur (toutes les permissions et la route F-08), jeton intermédiaire (portée, durée, usage unique), force brute, rejeu, secrets absents de la base, des réponses, de l'audit et des logs, entrées hostiles; **F-09** : matrice d'accès des **19 routes** du back-office (visiteur 401, jeton forgé 401, client et modérateur 403, sans second facteur 403, avec second facteur accordé), **16 fichiers hostiles** refusés sans écriture, nom et type envoyés ignorés, affectation de masse, injections SQL, XSS stocké, aucune fuite dans les erreurs ; **F-07** : **aucune donnée de carte** dans aucune table, dans Redis, les journaux ni les réponses (quatre issues de paiement, saisies avec espaces et tirets), rejeu massif sans second paiement ni seconde vente, commande d'autrui, statut imposé par le corps ignoré ; **F-10** : **aucune clé en clair** dans le journal ni dans les réponses du back-office, décision refusée sans décision ni trace écrites | 339 / 339 ✅ |
| Front (Vitest) | Client HTTP (jeton en mémoire, refresh silencieux, requêtes simultanées, `Retry-After`), session sans stockage persistant, API d'authentification, traduction des erreurs, écran E05 (champs, `autocomplete`, erreurs reliées, focus du résumé, FR / EN), session rétablie au chargement, déconnexion, parité des traductions ; **F-01** : sérialisation des filtres et de l’URL (assainissement), E02 (grille, filtres en fieldset, aria-live, pagination, jaquettes en différé, HTML non interprété), E03 (offres, stock en texte, ajout au panier, 404) ; **F-04** : seconde étape (code, secours, 429, jeton expiré), enrôlement (QR code, clé, codes de secours montrés une fois, session ouverte après lecture), aucun stockage du jeton, du secret ni des codes; **F-09** : garde d'accès (aucune requête d'administration pour un client), éditeurs et plateformes (tableaux, confirmation en deux temps, code immuable), liste des jeux (URL, pagination, désactivation), formulaire (validation, erreurs 422 par champ, 409), jaquette (refus côté navigateur, envoi multipart), offres (**conflit 409 puis rechargement**), appels de l'API et mapping des erreurs ; **F-10** : liste des commandes (filtres dans l'URL, file « à vérifier »), détail en lecture seule pour le gestionnaire, décisions confirmées en deux temps pour l'administrateur, navigation filtrée par permission ; enrôlement A2F **sous StrictMode** (un seul appel) ; **C-02** : tunnel E04 à E08 (panier, PEGI 18 demandé par l'API, commande déjà en attente, paiement refusé puis accepté, minuteur, confirmation), Mes clés, profil, A2F facultative, export et suppression, tableau de bord, import de clés, comptes et rôles, journal, avis (fiche, formulaire, HTML non interprété) et modération (motif obligatoire) | 263 / 263 ✅ |
| CI | `composer validate --strict`, **T-04** : migrations Doctrine sur base vide avec comparaison de l'empreinte du schéma (`signature_schema.sql`), construction et contrôle des deux images de production, validation de `infra/docker-compose.prod.yml` et du Caddyfile (deux modes TLS), ShellCheck des scripts, 5 tests de sécurité des proxys de confiance (`ProxysDeConfianceTest`) ; `composer audit` (production bloquant, développement informatif), lint YAML et container, **PHPStan niveau 8**, **Semgrep** (registre et règles SideKey testées), `npm audit`, oxlint (avertissements bloquants), build typé, validation `compose.yaml`, tests SQL ; PHPUnit avec PostgreSQL et Redis de service ; **couverture** PHP (98.4 % des services, 97.6 % des repositories après F-10, seuil bloquant 90 %, ENF-07 : 70 %) et front (94,9 % des lignes après C-02, seuil 90 %) publiée en artefact ; clés JWT jetables générées par la CI | Verte sur chaque PR |

**Sécurité des tests** : les jetons falsifiés sont fabriqués par un utilitaire indépendant de Lexik (`tests/Support/Auth/JwtForge.php`) qui joue l'attaquant ; chaque attaque a son **témoin** (le même jeton, régulier, est accepté) pour que les refus prouvent quelque chose. Une **sonde RBAC** (chargée en environnement de test uniquement) expose une route par permission et suit le chemin d'une vraie route : la matrice complète est vérifiée avant même que chaque écran du back-office existe ; la première vraie route du back-office (import de clés, F-08) est testée en plus par HTTP. Les tests SQL (`api/tests/Database/`) couvrent aussi `fn_refuser_commande` (paramètre NULL, commande inconnue, statut autre que `A_VERIFIER`, clés et paiement) et vérifient que le jeu d'essai contient une file « à vérifier » conforme à RG-14.

### Annexe C — État détaillé de ce qui est fait

| Domaine | Livré | Preuve |
|---|---|---|
| Expression des besoins | CDC v1.2, 7 personas, 24 besoins, user stories MoSCoW, règles de gestion | [CDC](../cahier_des_charges_v1.2_SideKey.md) |
| Gestion de projet | Backlog de 36 éléments dans GitHub Projects, conventions Git, branches par tâche, PR relues, répartition réelle par membre (§4.3) | Issues #1–#36, PR #37–#68 |
| Maquettes | **19 écrans en maquettes interactives (180 liens, 2 parcours) et en wireframes dans Penpot** ; inventaire, enchaînement ; textes FR → EN de E01 à E08, spécification mobile, grille de revue persona | [docs/maquettes](../maquettes/ecrans.md) |
| Conception | 11 ADR, 17 diagrammes PlantUML, architecture en couches, MCD / MLD / MPD commentés ; C-03 fermée, critères revérifiés (§6.5) | [docs/adr](../adr/README.md), [docs/uml](../uml/README.md), [docs/architecture](../architecture/README.md) |
| Sécurité (conception) | Analyse DICP, patrons de sécurité, mapping OWASP | [docs/securite](../securite/README.md) |
| Tests croisés et accessibilité | Grille OWASP Top 10 par feature, sondes rejouables en CI, quatre défauts corrigés, risques résiduels listés ; audit RGAA des écrans principaux (axe + contrôles propres), cinq corrections (L-01) | [tests-croises-owasp.md](../securite/tests-croises-owasp.md), [audit-rgaa.md](../accessibilite/audit-rgaa.md), `scripts/sondes-securite.sh`, `e2e/tests/audit-rgaa.spec.ts` |
| Socle technique | Monorepo Symfony 7.4 / React 19, Docker Compose de dev, Makefile | `compose.yaml`, `Makefile` |
| CI complète | Jobs api / front / docker / database / **phpstan** / **semgrep**, `ci-success` qui les agrège, `pr-title`, audits bloquants en production, **PHPStan niveau 8**, **Semgrep avec règles de couches et SQL**, **couverture publiée** (seuil bloquant 90 % des services et repositories), actions épinglées par empreinte, Dependabot (T-03) | `.github/workflows/`, `.github/dependabot.yml`, `api/phpstan.dist.neon`, `semgrep/`, [ADR-0009](../adr/0009-ci-analyse-statique-securite-et-couverture.md) |
| Base de données | Schéma PostgreSQL (21 tables), contraintes et index, comptes SGBD à moindre privilège, jeu d'essai, sauvegarde et restauration testées (T-01) ; fonctions et triggers défensifs, test de concurrence (T-02) | `api/sql/`, `api/tests/Database/` |
| Internationalisation | Front FR / EN (sélecteur mémorisé, `lang`, clés typées, parité testée) ; erreurs de l'API traduites selon `Accept-Language` (F-02) | `front/src/i18n/`, `api/translations/` |
| Panier et réservation | API du panier sur Redis, règles de quantité et de stock, minuteur de réservation, libération planifiée des réservations expirées (F-05) | `api/src/Service/Panier/`, `api/src/Infrastructure/Redis/` |
| Authentification et RBAC | Inscription, connexion, JWT RS256 de 15 min en mémoire, refresh opaque de 7 j à rotation et détection de réutilisation (Redis), CSRF du refresh, argon2id, limitation de débit, matrice RBAC en voter, jeton intermédiaire A2F préparé ; écran E05 FR / EN (F-03) | `api/src/Service/Auth/`, `api/src/Security/`, `api/src/Infrastructure/Redis/`, `front/src/features/auth/`, `api/tests/Security/` |
| Clés de licence | Import CSV en back-office (rapport ligne à ligne, 1 000 clés, lots de 500), chiffrement AES-256-GCM lié à l'offre, empreinte HMAC unique, 4 derniers caractères seuls en clair, révélation à l'acheteur d'une commande payée, journal d'audit à chaque affichage ; tests de sécurité sans clé en clair (F-08) | `api/src/Service/Cles/`, `api/src/Infrastructure/Crypto/`, `api/tests/Security/ClesLicenceSecuriteTest.php` |
| Commande et concurrence | `POST /api/commandes` (panier → commande en une transaction READ COMMITTED, prix et montant relus en base, PEGI 18, compte vérifié, une commande en attente à la fois), consultation, historique, annulation par `fn_annuler_commande` ; preuve par 8 achats simultanés de la dernière clé (F-06) | `api/src/Service/Commande/`, `api/src/Repository/CommandeRepository.php`, `api/sql/functions/002_annulation.sql`, `api/tests/Integration/Concurrence/` |
| Catalogue et cache Redis | `GET /api/jeux` (pagination à 20, recherche sans accent ni casse, filtres plateforme / genre / prix / PEGI, tris en liste blanche), fiche et valeurs des filtres, SQL paramétré, cache Redis à invalidation par version, repli sur PostgreSQL ; écrans E02 et E03 FR / EN, critères dans l'URL, jaquettes en différé (F-01) | `api/src/Service/Catalogue/`, `api/src/Repository/CatalogueRepository.php`, `api/src/Infrastructure/Redis/RedisCatalogueCache.php`, `front/src/features/catalogue/` |
| A2F TOTP du back-office | Connexion en deux étapes (jeton intermédiaire à portée limitée et à usage unique), enrôlement par QR code, 10 codes de secours hachés à usage unique, secret TOTP chiffré AES-256-GCM, 5 tentatives par 15 min, code non rejouable, **back-office fermé sans second facteur** (revendication `a2f` exigée par le voter) ; écran E05 : code, enrôlement, codes de secours (F-04) | `api/src/Service/A2f/`, `api/src/Controller/Api/A2fController.php`, `api/src/Security/Voter/RbacVoter.php`, `front/src/features/auth/SecondFactorStep.tsx`, `api/tests/Security/A2fSecuriteTest.php` |
| Back-office du catalogue | CRUD des jeux (descriptions FR et EN, genres, suppression logique, et suppression définitive d'un jeu créé par erreur : refusée en 409 dès qu'une offre ou un avis s'y rattache), des éditeurs et des plateformes (code immuable) ; offres jeu × plateforme avec **verrouillage optimiste** (409 « modifiée par un collègue », rechargement) ; **jaquette WebP téléversée en sécurité** (type lu dans le contenu, 512 Kio, dimensions bornées, nom régénéré, servie par Nginx en image statique) ; accès `gerer_catalogue` et A2F ; invalidation du cache Redis à chaque écriture ; journal d'audit ; écran E12 FR / EN (F-09) | `api/src/Service/Catalogue/Gestion/`, `api/src/Repository/`, `api/src/Controller/Admin/`, `front/src/features/admin/`, `api/tests/Security/CatalogueAdminSecuriteTest.php` |
| Paiement simulé et anti-fraude | `POST /api/commandes/{reference}/paiement` : prestataire simulé (Strategy, quatre cartes de test), idempotence (`Idempotency-Key`, rejeu sans second débit), **un seul paiement actif par commande garanti par la base**, appel au prestataire hors transaction, validation atomique (`PAYEE`) ou **commande « à vérifier »** (RG-14 : compte récent et plus de 150 €, ou première commande de plus de 200 €), plafond de 10 clés sur 24 h glissantes, blocage d'1 h après 3 échecs, compteurs Redis, seuils validés au déploiement, **aucune donnée de carte conservée** ; arrêt sécurisé si Redis est injoignable (F-07) | `api/src/Service/Paiement/`, `api/src/Repository/PaiementRepository.php`, `api/src/Infrastructure/Payment/`, `api/src/Infrastructure/Redis/RedisCompteursFraude.php`, `api/sql/schema/005_paiement_actif.sql`, `api/tests/Security/PaiementSecuriteTest.php` |
| Back-office des commandes et audit | Liste filtrable et détail des commandes (client, lignes, paiement masqué, historique avec auteur), **file « à vérifier »** (plus anciennes d'abord), **validation** (`PAYEE`, clés livrées) ou **refus avec remboursement** (`REMBOURSEE`, clés remises en stock) par l'ADMIN seul, dans une transaction verrouillée qui écrit sa trace ; gestionnaire en lecture seule ; **API de consultation du journal d'audit** filtrable, en lecture seule, sans IP ; écran E14 FR / EN ; correctif de l'enrôlement A2F sous StrictMode ; jeu d'essai avec une file « à vérifier » (F-10) | `api/src/Service/Commande/Admin/`, `api/src/Repository/CommandesAdminRepository.php`, `api/sql/functions/003_refus_commande.sql`, `api/src/Controller/Admin/`, `front/src/features/admin/Order*`, `api/tests/Security/BackOfficeCommandesSecuriteTest.php` |
| Intégration de la maquette | Thème sobre (contrastes RGAA), accueil, panier E04, tunnel E06 à E08 avec retour à la page demandée après connexion, Mes clés E09, profil E10 ; back-office E11 tableau de bord (P-12), E13 import, E15 modération, E16 comptes, rôles et journal (P-11) ; FR / EN (C-02) | `front/src/features/commande/`, `front/src/features/compte/`, `front/src/features/admin/` |
| Espace client et RGPD | `PATCH /api/moi`, export JSON sans secret, suppression par anonymisation, A2F facultative pour les clients (enrôlement, codes de secours, retrait sous mot de passe et code), chaque action tracée (P-05, P-06) | `api/src/Service/Compte/`, `api/src/Controller/Api/EspaceClientController.php` |
| Comptes et rôles | Liste des comptes sans secret, changement de rôle par l'ADMIN avec A2F, son propre rôle protégé, trace `ROLE_MODIFIE` (US-55) | `api/src/Service/Admin/`, `api/src/Controller/Admin/UtilisateursAdminController.php` |
| Livraison en production (L-02) | Hébergement tracé (ADR-0011), tag `vX.Y.Z` + approbation de l'autre membre + mêmes images, secrets conservés sur la machine, pause des déploiements de recette pour figer la version, **test de restauration non destructif** à chaque livraison, notes de version | `.github/workflows/deploy.yml`, `release-production.yml`, `infra/scripts/test-restauration.sh`, [ADR-0011](../adr/0011-production-v1-sur-la-machine-du-binome.md), [v1.0.0](../versions/v1.0.0.md) |
| Déploiement continu (T-04) | Images de production (PHP-FPM, Nginx + SPA), pile Compose (Caddy seul exposé, comptes SGBD à moindre privilège, Redis restreint), `trusted_proxies`, workflows de déploiement en recette à chaque fusion et en production sur tag avec approbation, secrets par environnement, sauvegarde avant migration, retour arrière et restauration chronométrés, migrations rejouées en CI, ADR-0010 | `infra/`, `docker/*/Dockerfile.prod`, `.github/workflows/deploy*.yml`, `release-production.yml`, [ADR-0010](../adr/0010-recette-sur-la-machine-du-binome.md), [mode d'emploi](../exploitation/deploiement-et-retour-arriere.md), PR #72 |
| Avis et modération | Avis réservé à l'acheteur, un par jeu, renvoyé en modération à chaque modification ; avis publiés sur la fiche ; file de modération, publication, refus motivé, traces (P-01) | `api/src/Service/Avis/`, `api/src/Repository/AvisRepository.php`, `front/src/features/avis/`, `front/src/features/admin/ModerationPage.tsx` |
| Sécurité vérifiée en conditions de production | Stack « type recette » jetable en HTTPS, tests de sécurité des routes ajoutées par #68, en-têtes de sécurité, scan OWASP ZAP bloquant en CI (P-02) | `scripts/stack-recette.sh`, `scripts/zap-scan.sh`, `docker/nginx/spa.conf`, `api/tests/Security/` |
| Tests de bout en bout | Achat FR / EN, A2F, import de clés, audit axe, trois navigateurs, en CI (P-03) ; captures du dossier générées | `e2e/`, `scripts/e2e.sh`, `scripts/captures.sh`, `docs/dossier-projet/captures/` |


### Annexe D — Captures d'écran

Captures prises le 02/12/2026 dans l'application en fonctionnement (stack « type recette », jeu d'essai), en français sauf mention, par `scripts/captures.sh`. E03 et E07 sont au §5.2.

![E01 : accueil](captures/E01-accueil.png)

![E02 : catalogue, filtres et pagination](captures/E02-catalogue.png)

![E02 : catalogue en largeur mobile (390 px)](captures/E02-catalogue-mobile.png)

![E03 : fiche jeu en anglais](captures/E03-fiche-jeu-en.png)

![E04 : panier](captures/E04-panier.png)

![E05 : connexion](captures/E05-connexion.png)

![E05 : enrôlement A2F obligatoire du back-office (compte de la stack jetable)](captures/E05-enrolement-a2f.png)

![E06 : récapitulatif de commande](captures/E06-recapitulatif.png)

![E08 : confirmation](captures/E08-confirmation.png)

![E09 : Mes clés, une clé révélée](captures/E09-mes-cles.png)

![E10 : profil et sécurité](captures/E10-profil.png)

![E11 : tableau de bord](captures/E11-tableau-de-bord.png)

![E12 : jeux et offres](captures/E12-jeux.png)

![E13 : import de clés et rapport](captures/E13-import-cles.png)

![E14 : file des commandes « à vérifier »](captures/E14-commandes-a-verifier.png)

![E15 : modération des avis](captures/E15-moderation-avis.png)

![E16 : comptes et rôles](captures/E16-comptes-roles.png)

![E16 : journal d'audit](captures/E16-journal-audit.png)

### Annexe E — Historique complet

**Toutes les PR fusionnées** (hors mises à jour Dependabot) :

| PR | Contenu | Issue |
|---|---|---|
| #37 | CI GitHub Actions et premiers tests unitaires | T-00 (#2) |
| #38 | Modélisation des données, architecture, 8 ADR, analyse DICP | C-03 (#4, fermée) |
| #39 | Inventaire des écrans, enchaînement, maquettes desktop | C-02 (#3) |
| #40 | Préparation du mobile et de l'anglais : textes FR → EN de E01 à E08, spécification mobile, grille de revue persona | C-02 (#3) |
| #41 | Première version du dossier de projet ; décisions de cadrage reformulées en choix du binôme selon le REAC | L-03 (#34) |
| #42 | Décisions sur les 4 points ouverts du modèle de données | C-03 (#4) |
| #43 | Internationalisation FR / EN : react-i18next, sélecteur, `lang`, erreurs de l'API traduites selon `Accept-Language` | F-02 (#7, fermée) |
| #44 | Schéma PostgreSQL, contraintes, comptes SGBD, jeu d'essai, sauvegarde et restauration | T-01 (#5, fermée) |
| #45 | Fonctions et triggers PL/pgSQL défensifs, test de concurrence sur la dernière clé | T-02 (#8, fermée) |
| #46 | Panier Redis (TTL glissant), minuteur de réservation, libération planifiée, Doctrine | F-05 (#11, fermée) |
| #47 | Authentification JWT, jeton de rafraîchissement rotatif et RBAC | F-03 (#9, fermée) |
| #48 | Catalogue, recherche, filtres et cache Redis | F-01 (#12, fermée) |
| #49 | Clés de licence : import CSV, chiffrement AES-256-GCM, empreinte HMAC, révélation journalisée | F-08 (#13, fermée) |
| #50 | A2F TOTP obligatoire pour le back-office : seconde étape de connexion, enrôlement par QR code, codes de secours ; mise à jour de sécurité de Symfony | F-04 (#10, fermée) |
| #51 | Commande transactionnelle : réservation des clés, annulation, historique, test de concurrence sur la dernière clé | F-06 (#15, fermée) |
| #52 | Back-office du catalogue : jeux, éditeurs, plateformes, offres à verrouillage optimiste, jaquettes WebP | F-09 (fermée) |
| #53 | Paiement simulé (Strategy), idempotence, anti-fraude « Équilibré » (RG-14) | F-07 (fermée) |
| #54 | CI complète : PHPStan niveau 8, Semgrep, couverture à seuil bloquant, audits | T-03 (#14, fermée) |
| #55 | Back-office des commandes : file « à vérifier », validation ou refus avec remboursement, journal d'audit consultable ; correctif de l'enrôlement A2F | F-10 (fermée) |
| #67 | Dossier de projet complété jusqu'à F-10 et T-03 | L-03 (#34) |
| #68 | Intégration de la maquette : thème sobre, tunnel E04 à E08, espace client E09 et E10 (profil, A2F facultative, export et suppression du compte), back-office E11 à E16 (tableau de bord, import de clés, modération des avis, comptes et rôles, journal), avis sur la fiche jeu ; API correspondantes | C-02 (#3), P-01, P-05, P-06, P-11, P-12 |
| #69 | Dossier ramené à 40 pages hors annexes | L-03 (#34) |
| #70 | Tests de sécurité des nouvelles routes, en-têtes de sécurité, scan OWASP ZAP en CI sur une stack « type recette » | P-02 (#20, fermée) |
| #71 | Tests de bout en bout Playwright (achat FR / EN, A2F, import de clés) sous Chromium, Firefox et WebKit, audit axe ; corrections relevées par ces tests | P-03 (#21, fermée) |
| #72 | Déploiement continu : images de production, déploiement en recette à chaque fusion, production sur tag, sauvegarde, retour arrière | T-04 (#6) |

**Avancement par jour** (dates de fusion des PR) :

| Jour | Fusionné | Résultat visible |
|---|---|---|
| 23/11 | #37 CI, #38 modèle de données et ADR, #39 écrans et enchaînement | Socle et conception |
| 24/11 | #40 maquettes desktop, #41 dossier v1, #42 modèle de données, #43 i18n, #44 base de données | Base PostgreSQL complète, interface bilingue |
| 25/11 | #45 PL/pgSQL, #46 panier, #47 authentification, #48 catalogue | Catalogue, panier et connexion utilisables par l'API |
| 26/11 | #49 clés de licence, #50 A2F, #51 commande, #52 back-office catalogue, #53 paiement | Tunnel complet par l'API : catalogue → panier → commande → paiement → clé |
| 30/11 | #54 CI complète, #55 back-office des commandes | Qualité outillée (analyse statique, couverture) ; file « à vérifier » traitée par l'administrateur |
| 01/12 | #67 dossier, #68 intégration de la maquette | Tunnel d'achat complet **dans le navigateur**, espace client, back-office complet, avis modérés |
| 02/12 | #69 dossier, #70 sécurité et ZAP, #71 bout en bout | Sécurité et parcours d'achat vérifiés automatiquement sur une stack « type recette » à chaque PR |
| 03/12 | #72 déploiement continu | Images de production, recette déployée à chaque fusion, production sur tag avec retour arrière |

### Annexe F — Glossaire

Les sigles et termes techniques employés dans le dossier, par ordre alphabétique :

- **A2F** : Authentification à deux facteurs : mot de passe plus un code à usage unique (TOTP) ou un code de secours. Obligatoire pour le back-office.
- **ADR** : Architecture Decision Record : fiche courte qui consigne une décision technique, son contexte, les options écartées et ses conséquences.
- **AES-256-GCM** : Algorithme de chiffrement symétrique authentifié utilisé pour chiffrer les clés de licence au repos ; toute altération du texte chiffré est détectée.
- **API REST** : Interface HTTP exposée par le back-end Symfony, consommée par le front React en JSON.
- **Back-office** : Partie de l'application réservée au personnel (gestionnaire, modérateur, administrateur) : catalogue, import de clés, commandes, avis, comptes.
- **CDA** : Concepteur Développeur d'Applications : titre professionnel visé, défini par le REAC.
- **CI / CD** : Intégration continue / déploiement continu : à chaque PR, la CI lance audits, analyses et tests ; à chaque fusion, la recette est déployée automatiquement.
- **Clé de licence** : Code d'activation unique d'un jeu sur une plateforme (Steam, PlayStation, Xbox, Nintendo). Bien unique et sensible : jamais vendu deux fois, jamais affiché en clair hors de son propriétaire.
- **CORS** : Cross-Origin Resource Sharing : règles du navigateur qui décident quelles origines peuvent appeler l'API.
- **CSP** : Content Security Policy : en-tête HTTP qui limite les sources de scripts, styles et images, pour réduire l'impact d'une faille XSS.
- **CSRF** : Cross-Site Request Forgery : attaque qui fait exécuter une action à un utilisateur connecté depuis un autre site. Parée par SameSite, l'en-tête Origin et un jeton de double soumission.
- **DICP** : Disponibilité, Intégrité, Confidentialité, Preuve : grille d'analyse des besoins de sécurité de chaque donnée.
- **Docker / Docker Compose** : Conteneurs qui rendent l'environnement identique sur chaque poste, en CI et sur la machine de recette.
- **HMAC** : Empreinte calculée avec une clé secrète. Sert à détecter un doublon de clé de licence sans la déchiffrer, et à lier le jeton CSRF au jeton de rafraîchissement.
- **Jeu d'essai** : Données de test connues (comptes, jeux, offres, clés) chargées en base pour démontrer et vérifier les fonctionnalités.
- **JWT** : JSON Web Token : jeton d'accès signé (RS256), valable 15 minutes, envoyé dans l'en-tête Authorization. Il est renouvelé par un jeton de rafraîchissement stocké dans un cookie HttpOnly.
- **k6** : Outil de test de charge scriptable, prévu pour simuler 50 achats simultanés de la dernière clé en recette.
- **MCD / MLD / MPD** : Modèles conceptuel, logique et physique des données (méthode Merise), du schéma entité-association jusqu'aux tables PostgreSQL.
- **MoSCoW** : Méthode de priorisation : Must, Should, Could, Won't.
- **OWASP Top 10** : Liste de référence des dix catégories de risques les plus critiques pour les applications web.
- **OWASP ZAP** : Scanner de sécurité automatisé, lancé dans la CI contre la stack « type recette ».
- **PEGI** : Pan European Game Information : classification par âge affichée sur chaque jeu.
- **Penpot** : Outil de maquettage libre et open source utilisé pour les maquettes interactives et les wireframes des 19 écrans.
- **Persona** : Utilisateur type fictif, décrit par ses objectifs et ses contraintes, qui sert à justifier les besoins et les écrans.
- **PL/pgSQL** : Langage procédural de PostgreSQL, utilisé pour les fonctions et triggers défensifs (réservation de la dernière clé, intégrité).
- **Playwright** : Outil de tests de bout en bout qui pilote de vrais navigateurs (Chromium, Firefox, WebKit).
- **PR** : Pull Request : demande de fusion d'une branche dans main, relue et validée par la CI avant fusion.
- **RBAC** : Role-Based Access Control : contrôle d'accès par rôles (CLIENT, MODERATEUR, GESTIONNAIRE, ADMIN) traduits en permissions.
- **REAC** : Référentiel Emploi Activités Compétences du titre CDA.
- **Recette** : Environnement de validation, déployé automatiquement à chaque fusion, proche de la production.
- **Redis** : Base NoSQL clé-valeur en mémoire : panier, réservations temporaires, cache du catalogue, jetons de rafraîchissement et de révocation, limitation de débit.
- **RGAA** : Référentiel Général d'Amélioration de l'Accessibilité, déclinaison française des WCAG.
- **RGPD** : Règlement Général sur la Protection des Données : droits d'accès, de rectification et d'effacement, minimisation des données.
- **SameSite** : Attribut de cookie qui empêche son envoi depuis un autre site ; Strict pour le cookie de rafraîchissement.
- **SPA** : Single Page Application : le front React, chargé une fois puis mis à jour sans rechargement de page.
- **TOTP** : Time-based One-Time Password : code à 6 chiffres qui change toutes les 30 secondes, généré par une application d'authentification.
- **User story** : Besoin exprimé du point de vue d'un utilisateur (« En tant que…, je veux…, afin de… »), avec des critères d'acceptation testables.
- **UUID** : Identifiant unique universel, utilisé comme clé primaire pour ne pas exposer d'identifiants séquentiels devinables.
- **WCAG** : Web Content Accessibility Guidelines : règles internationales d'accessibilité du W3C (niveaux A et AA visés).
- **Wireframe** : Maquette en niveaux de gris, sans style, qui valide la structure d'un écran avant le visuel.
- **XSS** : Cross-Site Scripting : injection de script dans une page. Parée par l'échappement de React et la CSP.
