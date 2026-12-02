#!/bin/sh
# Stack « type recette » jetable, partagée par le scan ZAP (P-02) et les tests de bout en bout (P-03). À sourcer :
#   PROJET=sidekey-e2e . scripts/stack-recette.sh && stack_recette_up   ...   stack_recette_down
# Base sidekey_dev rechargée avec le jeu d'essai, secrets aléatoires à chaque montage, API joignable sur
# http://127.0.0.1:$API_PORT (https sur $RECETTE_TLS_PORT) et, depuis un conteneur, sur http://nginx/ (réseau « ${PROJET}_default »).
# Prérequis : front/dist compilé (cd front && npm run build).
PROJET="${PROJET:-sidekey-recette}"
DC="docker compose -p $PROJET -f compose.yaml -f docker/compose.recette.yaml"

hex16() { od -An -N16 -tx1 /dev/urandom | tr -d ' \n'; }
b64_32() { head -c 32 /dev/urandom | base64 | tr -d '\n'; }

export RECETTE_APP_SECRET="$(hex16)" RECETTE_LICENSE_KEY_ENC_KEY="$(b64_32)" RECETTE_LICENSE_KEY_HMAC_KEY="$(b64_32)" RECETTE_TOTP_ENC_KEY="$(b64_32)"
export RECETTE_TLS_PORT="${RECETTE_TLS_PORT:-18443}"
export API_PORT="${RECETTE_PORT:-18000}" FRONT_PORT=15173 POSTGRES_PORT=15432 REDIS_PORT=16379 POSTGRES_DB=sidekey_dev

stack_recette_up() {
    test -f .env || cp .env.example .env
    test -f api/.env || cp api/.env.example api/.env
    mkdir -p docker/nginx/tls   # certificat autosigné jetable, refait à chaque montage, pour l'HTTPS local
    openssl req -x509 -newkey rsa:2048 -nodes -days 7 -subj "/CN=localhost" \
        -addext "subjectAltName=DNS:localhost,DNS:nginx,IP:127.0.0.1" \
        -keyout docker/nginx/tls/recette.key -out docker/nginx/tls/recette.crt 2>/dev/null
    chmod 644 docker/nginx/tls/recette.key   # lue par nginx dans le conteneur ; clé de test sans valeur
    test -f front/dist/index.html || { echo "front/dist absent : lancer « npm run build » dans front/ d'abord." >&2; return 1; }
    $DC up -d --wait database redis
    $DC up -d php nginx
    $DC exec -T php composer install --no-interaction --no-progress --prefer-dist --quiet
    $DC exec -T php php bin/console lexik:jwt:generate-keypair --skip-if-exists --no-interaction
    $DC exec -T php sh sql/bin/db-seed.sh --reset
    $DC exec -T php php bin/console cache:clear --no-interaction
    i=0
    until $DC exec -T nginx wget -qO- http://127.0.0.1/api/health >/dev/null 2>&1; do
        i=$((i + 1)); [ "$i" -lt 30 ] || { echo "L'API ne répond pas." >&2; $DC logs php nginx | tail -40; return 1; }
        sleep 2
    done
}

stack_recette_down() {
    [ "${GARDER_STACK:-0}" = 1 ] || $DC down -v --remove-orphans >/dev/null 2>&1 || true
}
