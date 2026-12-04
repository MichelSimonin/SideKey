# Tests de sécurité croisés — grille OWASP Top 10 (2021)

Ticket **L-01** (critère « Grille OWASP Top 10 remplie pour chaque feature »). Réalisée le **3 décembre 2026** sur la pile « type recette » (images de production, jeu d'essai frais) et sur le dépôt.

## 1. Méthode

Le contrôle croisé est le regard d'une personne qui n'a pas écrit la feature : les attaques ont été rejouées **de l'extérieur**, contre la pile réelle (Nginx, Caddy, cookies, en-têtes), et non seulement par les tests de la feature. Trois sources de preuve, de la plus proche du code à la plus proche de l'attaquant :

| Source | Ce qu'elle apporte | Où |
|---|---|---|
| Suite PHPUnit « sécurité » (12 classes, 339 cas avec jeux de données) et tests SQL | Attaques détaillées, rejouées à chaque PR : JWT falsifié, IDOR, injections, CSRF, fichiers hostiles, rejeu de paiement, droits SGBD, concurrence | `api/tests/Security/`, `api/tests/Database/03_roles_test.sql`, `60_concurrence.sh` |
| **Sondes rejouables** (nouveau, L-01) | Les mêmes familles d'attaque, de l'extérieur, avec verdict et code de sortie : contrôle d'accès, en-têtes, cookies, injection, CORS et CSRF du rafraîchissement, limitation de débit. Lancées par `scripts/e2e.sh` après les tests de bout en bout, donc **dans la CI** | `scripts/sondes-securite.sh` |
| Analyses automatiques de la CI | Composants, code, scan dynamique | `composer audit` et `npm audit` (bloquants en production), Semgrep (règle bloquante contre le SQL concaténé), **OWASP ZAP baseline** sur la pile « type recette » |

Limites assumées : ZAP est en mode *baseline* (passif), pas de scan actif ; pas de test d'intrusion par un tiers ; les sondes visent l'API et la pile, pas chaque écran de la SPA (l'échappement des sorties est vérifié par les tests du front et la CSP).

## 2. Grille feature × OWASP

`✔` = contrôle en place **et** attaque rejouée ; `—` = catégorie sans objet pour la feature (voir la note). Les références aux classes de test sont dans `api/tests/Security/` sauf mention.

| Feature | A01 accès | A02 crypto | A03 injection | A04 conception | A05 config | A06 composants | A07 authent. | A08 intégrité | A09 journal | A10 SSRF |
|---|---|---|---|---|---|---|---|---|---|---|
| **F-01** Catalogue, cache | ✔ lecture publique seule ; écriture 401/403 (`RbacMatriceHttpTest`) | — | ✔ recherche, tri, slug, paramètres (`CatalogueSecurityTest`, sondes) | ✔ pagination bornée | ✔ en-têtes (sondes) | ✔ | — | ✔ cache invalidé à l'écriture | — | ✔ aucune URL en entrée |
| **F-02** FR / EN | — | — | ✔ chaînes via i18next, HTML jamais interprété (tests front) | — | — | ✔ | — | — | — | — |
| **F-03** Authentification, RBAC | ✔ matrice rôle × route (`RbacMatriceHttpTest`) | ✔ argon2id, jeton signé (`JwtAttaquesTest` : alg=none, signature, expiré, voleur) | ✔ e-mail injecté → 401 (`EntreesAuthentificationTest`, sondes) | ✔ | ✔ cookie `HttpOnly`, `Secure`, `SameSite=Strict`, chemin restreint (sondes) | ✔ | ✔ même 401 pour compte inconnu ou faux mot de passe, rotation du rafraîchissement, limitation de débit (429, sondes) | ✔ | ✔ | — |
| **F-04** A2F back-office | ✔ 403 sans second facteur sur toutes les routes admin (`A2fSecuriteTest`) | ✔ secret TOTP chiffré | ✔ | ✔ codes de secours à usage unique | — | ✔ | ✔ rejeu de code refusé, force brute bornée | ✔ | ✔ | — |
| **F-05** Panier Redis | ✔ panier lié à la session, jamais à un identifiant fourni | — | ✔ clés Redis construites depuis des identifiants validés | ✔ réservation à durée limitée | ✔ Redis sans `FLUSHALL` ni `CONFIG` (essai du 02/12) | ✔ | — | ✔ prix jamais lus du client | — | — |
| **F-06** Commande, concurrence | ✔ commande d'autrui = 404, identique à une commande inconnue (`EspaceClientAvisSecuriteTest`, sondes) | — | ✔ | ✔ **dernière clé jamais vendue deux fois** (`Database/60_concurrence.sh`, `AchatDerniereCleTest`) | — | ✔ | — | ✔ montant recalculé côté serveur | ✔ | — |
| **F-07** Paiement simulé, anti-fraude | ✔ paiement d'autrui refusé | ✔ aucune donnée de carte conservée | ✔ | ✔ idempotence, un seul débit garanti par la base (`PaiementSecuriteTest`) | — | ✔ | — | ✔ prix modifié ignoré, rejeu refusé | ✔ aucune donnée de carte dans le journal | — |
| **F-08** Clés de licence | ✔ révélation réservée au propriétaire (404 sinon, sondes) | ✔ AES-256-GCM, IV aléatoire, empreinte HMAC ; **aucune clé en clair** nulle part (`ClesLicenceSecuriteTest`) | ✔ import CSV validé | ✔ | — | ✔ | ✔ | ✔ chiffré altéré rejeté | ✔ révélation tracée, clé absente du journal | — |
| **F-09** Back-office catalogue | ✔ 19 routes × 5 profils (`CatalogueAdminSecuriteTest`) ; suppression et changement de rôle refusés au client (sondes) | — | ✔ téléversement : contenu vérifié, nom régénéré, taille bornée | ✔ suppression définitive refusée si offres ou avis (409) | ✔ | ✔ | ✔ | ✔ verrou optimiste | ✔ `CATALOGUE_SUPPRESSION` tracé | ✔ jaquettes téléversées, jamais récupérées par URL |
| **F-10** Commandes et journal | ✔ (`BackOfficeCommandesSecuriteTest`) ; **ADMIN non attribuable depuis le back-office** (S-01) | — | ✔ | ✔ décision d'une commande « à vérifier » : verrou, contrôle, trace dans une transaction | ✔ | ✔ | ✔ | ✔ journal immuable (trigger) | ✔ | — |
| **P-01** Avis | ✔ un avis par client et par jeu, modération | — | ✔ HTML refusé, XSS stockée inerte (`EspaceClientAvisSecuriteTest`) | ✔ | — | ✔ | — | ✔ | ✔ | — |
| **P-05 / P-06** Compte, RGPD, A2F client | ✔ export et suppression limités au titulaire | ✔ | ✔ | ✔ | — | ✔ | ✔ | ✔ | ✔ | — |
| **T-04** Déploiement | ✔ `sk_app` sans DDL (`03_roles_test.sql`) | ✔ aucun secret versionné, écrits en 0600 | — | ✔ production : tag + approbation | ✔ seul Caddy publie des ports ; `trusted_proxies` (`ProxysDeConfianceTest`) | ✔ actions épinglées par empreinte | ✔ clé SSH dédiée, empreinte du serveur épinglée | ✔ mêmes images en recette et en production | ✔ | — |

Notes sur les `—` : A10 est sans objet partout (aucun appel sortant vers une URL fournie : revue de code et Semgrep, seule lecture de fichier = fichier téléversé temporaire) ; A02 ne concerne pas les écrans de lecture ou de saisie sans donnée sensible.

## 3. Constats du contrôle croisé

| Réf. | Constat | OWASP | Gravité | Statut |
|---|---|---|---|---|
| S-01 | Le back-office permettait d'accorder ou de retirer le rôle **ADMIN** : un gestionnaire de comptes pouvait se promouvoir | A01 | Élevée | **Corrigé** (#82) : refusé côté serveur ; le rôle ne s'attribue que par SQL |
| S-02 | Au rechargement de la page, la session était perdue : l'expression d'origine autorisée du rafraîchissement valait `^$` en recette | A07 | Moyenne | **Corrigé** (#83) : expression calculée par `deploy.sh`, vérifiée en CI |
| S-03 | Chaque déploiement remettait le mot de passe et effaçait l'A2F des comptes du jeu d'essai | A07 | Moyenne | **Corrigé** (#83) : appliqué au premier chargement seulement, `DEMO_RESET=1` pour forcer |
| S-04 | Impossible de supprimer définitivement un jeu créé par erreur (désactivation seule) | A04 | Faible | **Corrigé** (#83) : suppression définitive, refusée (409) si des offres ou avis existent |

Rejoués **sans constat** : routes admin sans jeton (401) et avec un jeton client (403) ; commande ou clé d'autrui indiscernable d'une inconnue (404, état de la commande inchangé) ; en-têtes (CSP, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) ; aucune version de logiciel annoncée ; `TRACE` refusé ; `/.env` et `/.git/config` non servis ; erreurs sans trace technique (JSON invalide, 404) ; injections inertes (recherche, tri, slug, e-mail) ; rafraîchissement refusé sans `Origin` ou depuis une origine hostile ; limitation de débit non contournable par `X-Forwarded-For` ; `composer audit` et `npm audit` propres.

### Risques résiduels et reste à faire

| Réf. | Sujet | Décision |
|---|---|---|
| R-01 | Docker Desktop (Windows) masque l'adresse réelle des visiteurs : la limitation de débit y voit une seule adresse | Propre à l'hébergement de recette (ADR-0010), disparaît sur un hôte Linux |
| R-02 | La recette utilise un certificat interne : pas de HSTS, avertissement du navigateur | Assumé en recette ; production avec un certificat public |
| R-03 | Les sauvegardes sont sur le disque de la machine | À copier hors machine avant la production (L-02) |
| R-04 | Le rôle ADMIN ne s'accorde que par SQL, sans trace dans le journal d'audit | Acceptable pour 1 à 2 administrateurs ; à tracer si le nombre grandit |
| R-05 | `DEPLOY_SSH_KEY` et les secrets Tailscale sont au niveau du dépôt, pas de l'environnement | À déplacer vers les environnements avant d'ouvrir la production |
| R-06 | ZAP en baseline seulement, pas de scan actif ni de test d'intrusion externe | Limite assumée de la v1 |
| R-07 | Les écrans réservés à l'administrateur ne sont pas rejoués en CI pour l'accessibilité (voir [l'audit RGAA](../accessibilite/audit-rgaa.md)) | Audit ponctuel fait, à automatiser |

## 4. Rejouer

```sh
sh scripts/sondes-securite.sh [URL_API]              # défaut http://127.0.0.1:8000 ; pile de test : http://127.0.0.1:18000
sh scripts/e2e.sh                                    # pile jetable : tests de bout en bout, puis sondes
docker compose exec -T php php bin/phpunit tests/Security
```

La sonde de limitation de débit consomme les tentatives de connexion de l'adresse testée (10 par 15 minutes). `scripts/e2e.sh` vide les clés `rl:*` de Redis avant de lancer les sondes ; à la main, après les sondes :

```sh
docker compose exec -T redis sh -c 'redis-cli -a "$REDIS_PASSWORD" --no-auth-warning --scan --pattern "rl:*" | xargs -r redis-cli -a "$REDIS_PASSWORD" --no-auth-warning del'
```

Ne jamais lancer les sondes contre la production avec un compte réel : elles supposent le jeu d'essai (`@sidekey.test`).
