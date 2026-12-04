#!/bin/sh
# Captures d'écran du dossier de projet (L-03) prises dans l'application réelle, sur la stack « type recette »
# (scripts/stack-recette.sh). L'A2F factice de l'administrateur du jeu d'essai est retirée pour qu'il s'enrôle.
# Résultat : docs/dossier-projet/captures/*.png. Prérequis : ceux de scripts/e2e.sh.
set -eu
cd "$(dirname "$0")/.."
PROJET=sidekey-captures
. scripts/stack-recette.sh
trap stack_recette_down EXIT
stack_recette_up
$DC exec -T database sh -c 'psql -q -U "$POSTGRES_USER" -d sidekey_dev -c "DELETE FROM code_secours WHERE utilisateur_id = (SELECT id FROM utilisateur WHERE email = '"'"'admin@sidekey.test'"'"'); UPDATE utilisateur SET a2f_active = false, totp_secret_chiffre = NULL WHERE email = '"'"'admin@sidekey.test'"'"';"'
mkdir -p docs/dossier-projet/captures
(cd e2e && E2E_BASE_URL="https://127.0.0.1:$RECETTE_TLS_PORT" npx playwright test --config playwright.captures.config.ts "$@")
