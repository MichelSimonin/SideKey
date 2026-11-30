# ADR-0009 — Analyse statique, analyse de sécurité et couverture dans la CI

| Élément                        | Valeur                                                                                                                                                                  |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Statut                         | Accepté                                                                                                                                                                 |
| Date                           | 2026-11-30                                                                                                                                                              |
| Décideurs                      | Binôme SideKey (M1, M2)                                                                                                                                                 |
| Décision du cahier des charges | §15 (CI/CD), ENF-07 (couverture des services et repositories ≥ 70 %), ENF-09 (0 vulnérabilité haute ou critique)                                                        |
| Portée                         | Contrôles bloquants de la CI GitHub Actions : analyse statique PHP, analyse de sécurité, couverture, audits, chaîne d'approvisionnement. Ne couvre ni le déploiement (T-04) ni SonarQube (P-07) |
| Tickets liés                   | #14 (T-03) · T-00, T-04, P-02, P-07                                                                                                                                     |

## Contexte

La CI d'origine (T-00) exécutait PHPUnit, Vitest, les audits de dépendances, oxlint, le build et les tests SQL. Il manquait ce qui voit ce que les tests ne voient pas : les erreurs de type que PHP n'attrape qu'à l'exécution, les motifs de code dangereux (SQL concaténé, désérialisation, commande système), le respect des règles de couches que `architecture-couches.md` §1.1 déclarait « vérifiées en revue », et la mesure de ce que les tests couvrent.

Contraintes : tout doit passer par le seul contrôle `ci-success` exigé par la protection de `main` ; la CI doit rester assez rapide pour ne pas être contournée (une PR attend quelques minutes, pas un quart d'heure) ; un contrôle bloquant doit être **vert sur le code existant** avant d'être activé, sinon il serait désactivé le premier jour.

## Options étudiées

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| PHPStan niveau max (9) | Détecte le plus | Le niveau 9 refuse tout `(string) $ligne['id']` sur un résultat DBAL, ce que la couche données fait partout : plus de 180 erreurs de forme, aucune de fond | Écartée |
| **PHPStan niveau 8 + règles strictes** | Types nullables, retours, tableaux typés, conditions booléennes strictes ; 90 trouvailles réelles corrigées au premier passage | Quelques exceptions de test à documenter | **Retenue** |
| Psalm | Analyse proche de PHPStan | Moins d'extensions Symfony et PHPUnit maintenues ; un second outil pour le même rôle | Écartée |
| ESLint pour le front | Standard du secteur | Configuration lourde (plugins React, TypeScript, a11y) et plusieurs secondes par exécution ; le projet utilise **oxlint**, même famille de règles, déjà en place et rapide | Écartée : oxlint conservé, avertissements bloquants |
| **Semgrep** (jeux du registre + règles de SideKey) | Règles lisibles, testables (`semgrep --test`), couvre PHP et TypeScript, règles de couches exprimables | Les jeux du registre demandent le réseau à l'exécution | **Retenue** |
| SonarQube / SonarCloud seul | Tableau de bord, dette | Compte et jeton à gérer, relu à part ; prévu en P-07 comme complément, pas comme garde-fou de PR | Reportée (P-07) |
| Couverture PHP par Xdebug en CI | Disponible partout | Ralentit nettement la suite entière | Écartée en CI (gardée en local) |
| **Couverture PHP par pcov en CI** | Mesure par instruction avec un surcoût faible | Pas de couverture des branches | **Retenue** |

## Décision

La CI compte six jobs, tous agrégés par `ci-success` : `api`, `front`, `database`, `docker`, **`phpstan`** et **`semgrep`**.

- **PHPStan niveau 8**, règles strictes, extensions Symfony et PHPUnit, sur `src/` **et** `tests/`. Le code de production n'a **aucune exception** ; les tests en ont quelques-unes, regroupées par motif dans `api/phpstan.dist.neon` avec leur raison (style `createStub()`, journal de test passé par référence, `?:` sur les fonctions qui renvoient `false`, assertions de typage devenues tautologiques avec l'extension Symfony, doublure à tableau public).
- **Semgrep** : jeux `p/php` et `p/security-audit` plus les règles de `semgrep/sidekey.yml` (SQL construit par concaténation, `unserialize`, exécution de commande, `md5`/`sha1`, aléatoire non cryptographique, **un contrôleur n'importe pas de repository, un service n'importe pas la requête HTTP**). Les règles ont leurs cas de test (`semgrep --test`) exécutés avant l'analyse : une règle cassée ne laisse pas passer de code à risque. L'image est épinglée par version et par empreinte.
- **Couverture** : pcov en CI ; rapport HTML, Clover et texte publiés en artefact, tableau dans le résumé du job. **Seuil bloquant de 90 % des instructions pour `src/Service` et `src/Repository`** (`scripts/couverture-clover.php`). ENF-07 n'exige que 70 % ; la couverture mesurée le 30/11/2026 est de 97,5 % (services 98,5 %, repositories 97,7 %) et un seuil à 70 % laisserait passer une perte de 25 points : le seuil est placé là où une régression réelle l'atteint, pas au minimum contractuel. Pour le front, Vitest (V8) avec des seuils de 90 % (85 % pour les branches), publié de la même façon.
- **Audits** : `composer audit --no-dev` et `npm audit --omit=dev --audit-level=high` **bloquants** pour la production ; les mêmes audits sur les outils de développement sont **informatifs** (un avis sur un outil non déployé n'arrête pas toutes les PR).
- **Chaîne d'approvisionnement** : actions GitHub épinglées par **empreinte de commit** (le tag en commentaire), Dependabot hebdomadaire (Composer, npm, actions, Docker) dont les PR passent par la même CI et la même relecture.

## Conséquences

### Positives

- Les règles de couches ne dépendent plus de la vigilance d'un relecteur : la CI refuse un contrôleur qui importe un repository. Le premier passage a trouvé un vrai écart (`PanierCookie`, un service qui manipulait la requête HTTP), déplacé dans `App\Http`.
- La couverture n'est plus une impression : elle est mesurée, publiée et protégée par un seuil.
- Une action GitHub compromise en amont (tag déplacé) ne s'exécute pas dans la CI du projet.

### Négatives et risques

- **Semgrep dépend du réseau** pour récupérer les jeux du registre : une indisponibilité du registre fait échouer le job. Les règles locales, elles, sont dans le dépôt.
- **Le niveau 8 ne vérifie pas les `mixed`** : une valeur lue dans une ligne DBAL et castée sans contrôle passe. Le filet est la couche de tests d'intégration contre la vraie base.
- **pcov mesure les instructions, pas les branches** : 70 % d'instructions ne garantissent pas 70 % de décisions testées.
- **Faux positifs Semgrep** : trois fragments SQL assemblés à partir de constantes du code portent un `nosemgrep` avec leur justification ; chacun est une dette à relire si le code voisin change.
- **Dependabot ajoute des PR** à relire ; les mises à jour groupées de Symfony limitent le bruit.
- **Les audits de développement ne bloquent pas** : un avis sur un outil de test est vu, pas bloquant.

### Actions induites

- T-03 : jobs `phpstan` et `semgrep`, couverture, audits, épinglage, Dependabot, cibles `make stan`, `make semgrep`, `make coverage`, `make audit`.
- P-07 : SonarQube viendra compléter, pas remplacer.
- Dossier de projet : §8.1, §9.2, §13.

## Références

- [Cahier des charges v1.2](../cahier_des_charges_v1.2_SideKey.md) — ENF-07, ENF-09, §15.
- [Architecture en couches](../architecture/architecture-couches.md) §1.1 — règles de dépendance désormais contrôlées par Semgrep.
- [ADR-0006](0006-architecture-en-couches.md) — les couches dont les règles sont automatisées.
- `.github/workflows/ci.yml`, `api/phpstan.dist.neon`, `semgrep/sidekey.yml`, `scripts/couverture-clover.php`.
