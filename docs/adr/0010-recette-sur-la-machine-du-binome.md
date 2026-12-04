# ADR-0010 — Recette hébergée sur la machine du binôme, déploiement par SSH

| Élément                        | Valeur                                                                                                                                                                                                                  |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Statut                         | Accepté                                                                                                                                                                                                                 |
| Date                           | 2026-12-02                                                                                                                                                                                                              |
| Décideurs                      | Binôme SideKey (M1, M2)                                                                                                                                                                                                 |
| Décision du cahier des charges | R10 (§19) — fournisseur choisi au J3 ; §8.3, §15.3 et §15.4 (déploiement par SSH, secrets par environnement)                                                                                                            |
| Portée                         | Où tourne la recette, comment GitHub y accède, comment elle est exposée sur Internet. La production reste hébergée selon [ADR-0005](0005-hebergement-dans-l-ue.md) : un VPS dans l'UE, dont le fournisseur reste à choisir |
| Tickets liés                   | #6 (T-04) · T-01, L-02                                                                                                                                                                                                  |

## Contexte

[ADR-0005](0005-hebergement-dans-l-ue.md) fixe le principe (un VPS dans l'UE) et laisse le fournisseur ouvert (R10). Il écarte « l'hébergement sur un poste du binôme » pour une raison précise : **pas d'URL publique stable**, donc ni recette permanente, ni scan ZAP, ni démonstration.

Le binôme dispose pourtant d'une machine Windows avec Docker Desktop, installée en France, reliée à Internet par le partage de connexion d'un téléphone (aucune adresse publique joignable de l'extérieur : pas de redirection de ports possible) et équipée de Tailscale. Aucun VPS n'est loué et aucun nom de domaine n'est acheté. Or la recette doit être en ligne maintenant : chaque feature livrée doit être « déployée en recette et montrée lors de la démo du soir » (définition de terminé), et le jury doit voir un pipeline de déploiement réel (AT3, partie DevOps).

La raison qui avait fait écarter cette option est levée **en partie** : le réseau privé Tailscale donne à la machine un nom stable (MagicDNS, `*.ts.net`) et une adresse qui ne change pas, que le runner GitHub peut joindre le temps d'un déploiement. En contrepartie, la recette n'est pas publique : elle n'est visible que depuis le réseau privé. Reste à vérifier que les autres critères d'ADR-0005 tiennent : données dans l'UE (la machine est en France), accès SSH, Docker.

Le critère qui tranche est le **délai et le coût** pour obtenir un déploiement continu réel, à condition de **ne rien accepter qui ne soit transposable à la production** : mêmes images, mêmes scripts, mêmes secrets par environnement.

## Options étudiées

| Option                                              | Avantages                                                                                                          | Inconvénients                                                                                                                                                | Verdict                                              |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| VPS loué dans l'UE dès maintenant                   | Disponibilité d'un serveur, IP fixe, proche de la production, sauvegardes possibles hors machine                   | Coût mensuel, compte et paiement à ouvrir, fournisseur à comparer (R10) : retarde la recette, alors que la machine du binôme existe déjà                     | Reportée pour la production (ADR-0005)               |
| Machine du binôme, SSH + Compose + Caddy (retenue)  | Coût nul, disponible aujourd'hui, données en France, déploiement identique à celui d'un VPS (SSH, Compose, GHCR)   | Disponibilité d'un poste personnel, machine exposée, sauvegardes sur le même disque, NAT de Docker Desktop (voir conséquences)                               | **Retenue pour la recette** — délai, coût, preuves AT3 |
| Machine du binôme derrière un tunnel (Cloudflare…)  | Aucun port ouvert sur la box, certificat géré par le tunnel                                                        | Le trafic transite par un tiers hors du contrôle du binôme (et pas forcément dans l'UE), dépendance à un compte externe, contredit BX-17 et le §12.1         | Écartée — RGPD, R4                                   |
| Runner GitHub auto-hébergé sur la machine           | Pas d'accès SSH entrant, déploiement local direct                                                                  | Le dépôt est **public** : un contributeur externe pourrait faire exécuter du code sur la machine personnelle du binôme. Risque disproportionné pour le gain | Écartée — sécurité                                   |
| PaaS (hors UE ou européen)                          | Aucune machine à entretenir                                                                                        | Voir ADR-0005 : transferts hors UE ou déploiement à réécrire, contrôle réduit                                                                                | Écartée — R4, T-04                                   |

## Décision

La **recette** tourne sur la machine du binôme, située en France. Le déploiement est entièrement piloté par GitHub Actions :

- Chaque fusion sur `main`, une fois `ci-success` vert, construit les deux images (PHP-FPM, Nginx avec la SPA) puis les publie dans GHCR, **étiquetées par le SHA du commit** (`deploy-staging.yml`).
- Un runner **hébergé par GitHub** ouvre une connexion SSH vers la machine avec une clé dédiée au déploiement, stockée dans l'environnement `staging`. L'empreinte du serveur est **épinglée** (`known_hosts` en secret) : un faux serveur est refusé. Sur la machine, un utilisateur Linux `deploy` **sans droit d'administration** (dans la distribution Ubuntu de WSL2, où Docker est joignable) exécute `infra/scripts/deploy.sh` : rôles SQL, sauvegarde, migrations, relance de la pile.
- Un seul point d'entrée réseau : Caddy (80 et 443). Nginx, PHP, PostgreSQL et Redis ne publient aucun port.
- **Aucun port ouvert sur Internet.** Le runner rejoint le réseau privé Tailscale le temps du job (action officielle épinglée sur un SHA, client OAuth limité à l'étiquette `tag:ci`, nœud éphémère). La politique d'accès du tailnet n'autorise `tag:ci` que vers `tag:recette`, sur les ports tcp 80, 443 et 2222. La machine porte l'étiquette `tag:recette`, et le pare-feu Windows n'accepte ces ports que depuis les adresses Tailscale (100.64.0.0/10).
- Nom MagicDNS de la machine et autorité interne de Caddy (`TLS_MODE=internal`, sans HSTS) : le navigateur affiche un avertissement tant que le certificat racine n'est pas installé. Let's Encrypt n'est pas utilisable sans port 80 public.
- La recette ne contient que des **données fictives** (jeu d'essai). Le mot de passe public du dépôt est remplacé à chaque déploiement par un secret de l'environnement ; aucune donnée personnelle réelle n'y entre.
- La **production** suit le même chemin (`release-production.yml`) sur un tag `vX.Y.Z`, avec l'approbation de l'autre membre, mais elle n'est **pas ouverte** tant que son hébergeur dans l'UE n'est pas choisi : un ADR distinct le consignera (depuis le 2026-12-04 : [ADR-0011](0011-production-v1-sur-la-machine-du-binome.md), qui héberge la production de la v1 sur cette même machine).

## Conséquences

### Positives

- Un pipeline de déploiement réel, démontrable en soutenance : fusion, images, SSH, migrations, tests de fumée, retour arrière.
- Coût nul et recette disponible dès maintenant ; les données restent en France.
- Rien n'est jeté au passage en production : mêmes images, mêmes scripts, mêmes noms de secrets ; seuls l'hôte et les valeurs changent.
- Essai local complet, base vierge comprise : déploiement en 19 à 27 s, retour arrière en 10 s, restauration de la base en 12 s (cibles : 10 min, ENF-13 ; 1 h, ENF-14).

### Négatives et risques

- **Disponibilité d'un poste personnel** : veille, mises à jour Windows, coupure de la box, adresse IP qui change. Docker Desktop doit être lancé (session ouverte). La recette peut être indisponible sans qu'aucune alerte ne le dise.
- **Sauvegardes sur le même disque** : `backups/` ne protège pas de la perte de la machine. Une copie chiffrée vers un autre emplacement dans l'UE reste à mettre en place (L-02).
- **Recette non publique** : elle n'est joignable que depuis le tailnet. Une démonstration devant un tiers suppose de partager l'écran ou de l'inviter sur le réseau privé ; un scan ZAP externe de la recette n'est pas possible (la CI scanne sa propre pile). Tailscale Funnel pourrait l'exposer plus tard si le binôme le décide.
- **Machine peu exposée mais pas isolée** : SSH n'est joignable que depuis le tailnet, avec clé unique, sans mot de passe, utilisateur sans droit d'administration et empreinte épinglée ; la clé OAuth Tailscale est un secret de plus à protéger. Le trafic mobile : chaque déploiement télécharge les couches d'images modifiées par la connexion du téléphone.
- **Adresse du client masquée** : derrière Docker Desktop, les connexions arrivent avec l'adresse du réseau interne de Docker. `trusted_proxies` est configuré, mais la limitation de débit et le journal d'audit voient alors une même adresse pour tous. Sur un hôte Linux (le futur VPS), l'adresse réelle est transmise.
- **Environnement Windows plus fragile qu'un VPS Linux** : le SSH et les scripts vivent dans une distribution WSL2, qui doit rester démarrée, derrière le mode réseau « mirrored » de WSL2 (sans lui, sshd n'est joignable que par le relais local). Sur un serveur Linux, tout cela disparaît ; la variable `DEPLOY_SHELL` permet aussi de passer par le SSH de Windows si on le préfère.
- **Certificat interne** : l'autorité de Caddy est dans le volume `caddy_data`, à conserver pour ne pas changer de certificat racine à chaque déploiement.

### Actions induites

- Guide de mise en place de la machine et des environnements GitHub : [docs/exploitation/](../exploitation/deploiement-et-retour-arriere.md).
- Choix de l'hébergeur de production dans l'UE (nouvel ADR), puis ouverture de l'environnement `production`.
- Copie des sauvegardes hors de la machine et test de restauration chronométré (L-02).
- Renouvellement des secrets : procédure décrite dans le guide, par l'environnement GitHub concerné.

## Références

- [Cahier des charges v1.2](../cahier_des_charges_v1.2_SideKey.md) — §8.3, §12.1, §13 (ENF-13, ENF-14), §15.3, §15.4, §19 (R10).
- [ADR-0005](0005-hebergement-dans-l-ue.md) — principe d'hébergement dans l'UE, complété (non remplacé) par cette fiche.
- [Index des ADR](README.md) · [ADR-0009](0009-ci-analyse-statique-securite-et-couverture.md) — la CI dont ce déploiement dépend.
