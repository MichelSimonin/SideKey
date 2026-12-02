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
