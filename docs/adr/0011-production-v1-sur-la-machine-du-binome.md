# ADR-0011 — La production de la v1.0.0 est hébergée sur la machine du binôme

| Élément | Valeur |
| --- | --- |
| Statut | Accepté |
| Date | 2026-12-04 |
| Décideurs | Binôme SideKey (M1, M2) |
| Décision du cahier des charges | R10 (§19) — fournisseur d'hébergement ; §15.3 (production sur tag, après approbation) |
| Portée | Où tourne la production de la v1.0.0, comment elle se distingue de la recette, ce qui est accepté en contrepartie. Complète [ADR-0005](0005-hebergement-dans-l-ue.md) et [ADR-0010](0010-recette-sur-la-machine-du-binome.md) sans les remplacer |
| Tickets liés | #33 (L-02), #6 (T-04) |

## Contexte

[ADR-0010](0010-recette-sur-la-machine-du-binome.md) laissait l'environnement `production` fermé « tant que son hébergeur dans l'UE n'est pas choisi ». À la livraison (L-02), aucun VPS n'a été loué : le projet est un projet de formation, sans clientèle ni budget d'hébergement, et la machine du binôme (en France, accessible par le réseau privé Tailscale) héberge déjà une pile complète, déployée par un pipeline réel, avec sauvegardes et retour arrière éprouvés.

Le ticket L-02 demande de **taguer la v1.0.0, de la déployer en production après approbation et de tester la restauration d'une sauvegarde**. Ce qu'on veut montrer au jury, c'est la chaîne : un tag, une approbation de l'autre membre, un déploiement des mêmes images que celles validées en recette, et la preuve que la sauvegarde est utilisable. Cette chaîne ne dépend pas du fournisseur.

## Options étudiées

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| VPS dans l'UE pour la production | Machine distincte de la recette, disponibilité d'un serveur, sauvegardes possibles hors machine | Coût, compte à ouvrir, fournisseur à comparer, secrets et hôte à doubler, pour un projet sans utilisateur réel | Reportée (voir « Quand rouvrir ») |
| **La machine du binôme est la production de la v1 (retenue)** | Coût nul, chaîne de livraison complète et démontrable, données en France (ADR-0005 respecté), aucune nouvelle machine à configurer | Recette et production partagent la machine, la pile et les secrets ; disponibilité d'un poste personnel (voir conséquences) | **Retenue** |
| Deuxième pile sur la même machine (autres ports et autre dossier) | Recette et production séparées côté données | Ports et règles du tailnet et du pare-feu à ouvrir, deux piles sur un poste qui sert aussi de poste de travail, aucune isolation réelle gagnée (même disque, même machine) | Écartée |
| Pas de production pour la v1 | Aucun risque | Le ticket L-02 et la chaîne de livraison resteraient non démontrés | Écartée |

## Décision

**La production de la v1.0.0 est la pile de la machine du binôme.** La livraison suit le chemin prévu au §15.3 :

- Un tag `vX.Y.Z` posé sur un commit de `main` déclenche `release-production.yml`. Le commit doit appartenir à `main`, et ses images doivent déjà exister : elles ont été construites et déployées en recette par ce même commit. **Aucune reconstruction** : les images sont seulement étiquetées `vX.Y.Z` (même condensat).
- L'environnement GitHub `production` exige l'**approbation de l'autre membre** (relecteur obligatoire) avant le déploiement ; il n'accepte que les déploiements issus d'un tag `v*`.
- Le déploiement réutilise `deploy.sh` : sauvegarde avant migration, migrations, relance, tests de fumée sur l'adresse publique, retour arrière automatique des images si les tests échouent.
- **Les secrets restent sur la machine.** Puisque la pile est la même que celle de la recette, ses secrets (`.env`, mode 0600) y sont déjà. L'environnement `production` porte les variables de connexion (hôte, port, utilisateur, adresse publique), la clé d'hôte épinglée et la variable `ENV_SUR_LA_MACHINE=true` : le workflow n'assemble ni n'envoie de secrets, `deploy.sh` réutilise le `.env`. Les secrets du déploiement lui-même (clé SSH, client Tailscale) restent ceux du dépôt.
- **Après une livraison, la restauration est prouvée.** Le déploiement de production exécute `scripts/test-restauration.sh` : sauvegarde de la base en service, restauration dans une base temporaire du même serveur, comparaison du nombre de lignes de chaque table (y compris la version de migration) et des droits, suppression de la base temporaire. La base en service n'est ni arrêtée ni modifiée. Le résultat s'affiche dans le résumé de l'exécution. La restauration réelle, destructive, reste `scripts/restore.sh`.
- **Figer la version livrée.** Comme la machine héberge aussi la recette, une fusion sur `main` redéploierait la pile et remplacerait la version livrée. La variable de dépôt `RECETTE_EN_PAUSE=true` suspend les déploiements automatiques de `main` (par exemple avant et pendant la soutenance) ; un tag déploie toujours.

## Conséquences

### Positives

- La chaîne exigée par L-02 (tag, approbation, déploiement des mêmes images, restauration prouvée) est démontrable de bout en bout, à coût nul.
- La recette et la production utilisent exactement les mêmes scripts : le jour où un VPS est loué, seules les variables et les secrets de l'environnement changent.
- Aucun secret supplémentaire à stocker ou à copier.

### Négatives et risques

- **Recette et production ne sont pas séparées** : même machine, même base, mêmes secrets. Un déploiement de recette change ce que voit la production, d'où `RECETTE_EN_PAUSE`. Une fausse manœuvre en recette peut affecter la production. Ce n'est acceptable que parce qu'il n'y a aucun client réel.
- **La base contient le jeu d'essai** (comptes `@sidekey.test`, mot de passe de démonstration propre à la machine) : c'est une production « de démonstration ». Aucune donnée personnelle réelle ne doit y entrer tant que ce choix n'a pas été rouvert.
- **Disponibilité d'un poste personnel** et **sauvegardes sur le même disque** : mêmes limites que celles de [ADR-0010](0010-recette-sur-la-machine-du-binome.md). Le test de restauration prouve que la sauvegarde est utilisable, pas qu'elle survit à la perte de la machine. L'objectif ENF-14 (RPO 24 h, RTO 1 h) n'est donc tenu que pour les incidents logiciels, pas pour la perte du disque : à traiter par l'ADR « externalisation des sauvegardes ».
- **Accès limité au réseau privé** : la production n'est pas publique (ni HSTS, ni certificat public). Son adresse est le nom MagicDNS de la machine.
- **Pas de séparation des secrets par environnement** pour l'application. Les secrets du déploiement (`DEPLOY_SSH_KEY`, client OAuth Tailscale) sont au niveau du dépôt, accessibles à la recette comme à la production (risque R-05 du contrôle croisé).

## Quand rouvrir cette décision

Dès qu'une des conditions suivantes est vraie : un utilisateur réel ou une donnée personnelle réelle doit entrer dans l'application ; une disponibilité mesurable est promise ; la machine du binôme n'est plus disponible. Il faut alors louer un hébergement dans l'UE (ADR-0005), créer l'hôte et les secrets de l'environnement `production`, **ne plus** poser `ENV_SUR_LA_MACHINE`, copier les sauvegardes hors machine et remplacer cet ADR.

## Références

- [Cahier des charges v1.2](../cahier_des_charges_v1.2_SideKey.md) — R10 (§19), §13 (ENF-13, ENF-14), §15.3.
- [ADR-0005](0005-hebergement-dans-l-ue.md) — principe d'hébergement dans l'UE, respecté (machine en France).
- [ADR-0010](0010-recette-sur-la-machine-du-binome.md) — recette sur la même machine ; la production y était réservée à un ADR distinct, qui est celui-ci.
- [Déploiement, retour arrière et restauration](../exploitation/deploiement-et-retour-arriere.md) · [Notes de version v1.0.0](../versions/v1.0.0.md).
