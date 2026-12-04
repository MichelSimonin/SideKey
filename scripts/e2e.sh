#!/bin/sh
# Tests de bout en bout (P-03) : monte la stack « type recette » (scripts/stack-recette.sh, projet « sidekey-e2e »), puis
# lance Playwright depuis e2e/ sur https://127.0.0.1:18443. Arguments transmis à Playwright (ex. --project=chromium).
# Prérequis : front/dist compilé, dépendances de e2e/ installées et navigateurs Playwright téléchargés.
set -eu
cd "$(dirname "$0")/.."
PROJET=sidekey-e2e
. scripts/stack-recette.sh
trap stack_recette_down EXIT
stack_recette_up
(cd e2e && E2E_BASE_URL="https://127.0.0.1:$RECETTE_TLS_PORT" npx playwright test "$@") # sous-shell : le trap démonte depuis la racine
# Sondes de sécurité OWASP (L-01) contre la même pile, une fois les parcours joués : limites de débit remises à zéro (Playwright a
# consommé les connexions de cette adresse), puis contrôles de l'extérieur (accès, en-têtes, cookies, injections, CSRF, limitation).
$DC exec -T redis sh -c 'redis-cli -a "$REDIS_PASSWORD" --no-auth-warning --scan --pattern "rl:*" | xargs -r redis-cli -a "$REDIS_PASSWORD" --no-auth-warning del' > /dev/null
sh scripts/sondes-securite.sh "http://127.0.0.1:$API_PORT"
