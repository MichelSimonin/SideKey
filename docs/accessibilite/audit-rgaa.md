# Audit d'accessibilité (RGAA 4) — SideKey

Audit des écrans principaux, ticket **L-01** (critère « Audit RGAA des écrans principaux »). Réalisé le **3 décembre 2026** sur la pile « type recette » (SPA compilée, API en production, jeu d'essai frais), navigateur Chromium.

## 1. Méthode et limites

| Famille de contrôles | Outil | Ce qui est couvert |
|---|---|---|
| Règles automatiques WCAG 2.1 A et AA + bonnes pratiques | axe-core 4.14 (`@axe-core/playwright`) | Contrastes, noms accessibles, étiquettes de champs, rôles ARIA, structure des titres, repères de page, images, tableaux |
| Contrôles propres à SideKey, que l'automatique ne voit pas | Playwright (`e2e/tests/audit-rgaa.spec.ts`) | Langue de la page (RGAA 8.3), un seul titre de niveau 1 (9.1), une zone « main », **titre de page propre à chaque écran (8.5)**, focus clavier visible (10.7), focus qui avance sans piège (12.8, 12.9), réaffichage à 320 px sans défilement horizontal (10.11) |
| Parcours d'achat | `e2e/tests/achat.spec.ts` | Chaque écran du tunnel passe axe, en français et en anglais, sous Chromium, Firefox et WebKit |

**Les deux familles tournent dans la CI** (job « Tests de bout en bout ») : une régression sur un de ces points bloque la fusion. Le seuil est strict : aucune violation critique, grave **ou modérée** ; les violations mineures sont écrites dans `e2e/resultats/audit-rgaa.json`.

**Ce que cet audit ne prouve pas.** Un outil automatique ne vérifie qu'une partie des critères du RGAA (les estimations courantes vont du tiers à la moitié). Non couverts ici et à faire à la main avant de déclarer la conformité : lecture avec un lecteur d'écran (NVDA, VoiceOver), pertinence des intitulés de liens et des alternatives textuelles, cohérence de la navigation d'une page à l'autre, essai au zoom texte 200 %, espacement du texte modifié. La mention du pied de page reste donc **« Accessibilité : partiellement conforme »**, et c'est volontaire.

## 2. Écrans audités

| Écran | Chemin | Audit |
|---|---|---|
| E01 accueil | `/` | axe (parcours d'achat), FR et EN |
| E02 catalogue | `/catalogue` | axe + contrôles propres, FR et EN |
| E03 fiche jeu | `/jeux/:slug` | axe + contrôles propres ; axe dans le parcours d'achat |
| E04 panier | `/panier` | panier vide : axe + contrôles propres ; panier rempli : parcours d'achat |
| E05 connexion, inscription, A2F | `/connexion`, `/inscription` | axe + contrôles propres, FR et EN ; enrôlement A2F : mise en place |
| E06 à E08 tunnel de commande | `/commande`, `…/paiement`, `…/confirmation` | axe, parcours d'achat, FR et EN |
| E09 mes clés, E10 profil | `/compte/cles`, `/compte/profil` | axe + contrôles propres |
| E11 tableau de bord | `/admin/tableau-de-bord` | axe + contrôles propres (gestionnaire) |
| E12 jeux, nouveau jeu, éditeurs, plateformes | `/admin/jeux`, `/admin/jeux/nouveau`, `/admin/editeurs`, `/admin/plateformes` | axe + contrôles propres (gestionnaire) |
| E13 import de clés | `/admin/import` | axe + contrôles propres ; axe dans la mise en place |
| E14 commandes | `/admin/commandes` | axe + contrôles propres (gestionnaire) |
| Journal d'audit, comptes et rôles, modération des avis | `/admin/journal`, `/admin/utilisateurs`, `/admin/avis` | **axe seul, audit ponctuel** (compte administrateur) : aucune violation, titres propres. Non rejoué en CI : le compte administrateur du jeu d'essai porte une fausse A2F |
| Page introuvable | `/…` | axe + contrôles propres |

## 3. Constats

| Réf. | Constat | Critère | Gravité | Statut |
|---|---|---|---|---|
| A-01 | **Tous les écrans s'appelaient « SideKey »** : l'onglet, l'historique et le lecteur d'écran ne disaient jamais où l'on se trouvait | RGAA 8.5, WCAG 2.4.2 | Élevée | **Corrigé** : le titre de la page est celui du titre de niveau 1 suivi de « — SideKey », mis à jour avec le contenu (jeu chargé après coup, changement de langue). Test unitaire et test de bout en bout qui échoue sur un titre répété |
| A-02 | Au changement d'écran, le focus restait sur le lien cliqué : un utilisateur du clavier ou d'un lecteur d'écran n'était pas ramené en haut du nouveau contenu | WCAG 2.4.3 | Moyenne | **Corrigé** : le focus passe au contenu principal à chaque navigation (pas au premier affichage ; un écran qui place déjà le focus, comme une alerte ou un titre d'étape, est respecté). Test unitaire |
| A-03 | Le bandeau d'information du haut de page était hors de tout repère (règle axe `region`, modérée, sur 9 écrans) | Bonne pratique axe, RGAA 9.2 | Faible | **Corrigé** : bandeau rangé dans un repère « Informations sur le site » (FR et EN). Plus aucune violation modérée |
| A-04 | Les boutons « Modifier » des éditeurs et des plateformes avaient pour nom accessible « Renommer X » : un utilisateur de commande vocale qui dit « Modifier » n'atteint pas le bouton (règle axe `label-content-name-mismatch`, grave, trouvée par la CI) | WCAG 2.5.3, RGAA 6.1 et 11.9 | Moyenne | **Corrigé** : le nom accessible reprend le texte visible (« Modifier X » / « Edit X »). Tests unitaires adaptés |
| A-05 | À 320 px, sept libellés de jours du graphique des ventes du tableau de bord faisaient défiler la page horizontalement (constaté en CI, avec des polices plus larges que celles du poste de développement) | RGAA 10.11, WCAG 1.4.10 | Moyenne | **Corrigé** : écarts et libellés réduits, jamais de débordement ; le graphique est décoratif, le tableau qui le double porte les valeurs. Le test nomme désormais les éléments qui débordent |
| A-06 | Une première version du contrôle comparait des écrans identiques : un test de connexion n'attendait pas la fin de la connexion et auditait l'écran de connexion à la place du profil | — | Méthode | **Corrigé** dans le test, détecté justement par le contrôle « un titre par écran » |

Sans constat : langue de la page (FR et EN), un seul titre de niveau 1 par écran, une zone principale par écran, focus clavier visible sur les 6 premiers éléments tabulables de chaque écran, aucun piège au clavier, aucun défilement horizontal à 320 px, contrastes (aucune violation axe), noms accessibles et étiquettes de champs.

## 4. Reste à faire (non bloquant pour la v1)

- Essai avec un lecteur d'écran sur les trois parcours clés (achat, enrôlement A2F, import de clés) et rédaction de la déclaration d'accessibilité complète (état de conformité chiffré, voies de recours).
- Audit manuel des critères non automatisables (intitulés de liens, alternatives des visuels du tableau de bord, texte espacé, zoom texte 200 %).
- Rejouer l'audit des écrans réservés à l'administrateur en CI (nécessite un second compte avec A2F enrôlée dans la mise en place).

## 5. Rejouer l'audit

```sh
sh scripts/e2e.sh --project=chromium tests/audit-rgaa.spec.ts      # pile jetable, puis rapport dans e2e/resultats/audit-rgaa.json
```

Sous Windows (Git Bash), préfixer par `MSYS_NO_PATHCONV=1` : sans cela, le sujet du certificat de test (`/CN=localhost`) est converti en chemin et la pile ne démarre pas. Sur une pile qui vient de démarrer, Docker Desktop peut répondre en plusieurs secondes : les attentes de 10 s du parcours d'achat y sont parfois dépassées ; le CI (Linux) n'a pas ce problème.
