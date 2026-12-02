#!/bin/sh
# Scan OWASP ZAP « baseline » (P-02, ENF-09) : passif, avec robot classique et robot AJAX (la SPA est rendue en JavaScript).
# Monte une stack isolée (projet Compose « sidekey-zap », ports décalés), charge le jeu d'essai, scanne http://nginx/,
# puis échoue s'il reste une alerte de risque élevé. Rapports : zap-report/ (HTML et JSON, ignorés par Git).
# Prérequis : front/dist compilé (cd front && npm run build).
set -eu
cd "$(dirname "$0")/.."

PROJET=sidekey-zap
IMAGE_ZAP="${IMAGE_ZAP:-ghcr.io/zaproxy/zaproxy:stable}"
DC="docker compose -p $PROJET -f compose.yaml -f docker/zap/compose.zap.yaml"
# Secret jetable : en prod, APP_SECRET n'a pas de valeur par défaut (la clé du journal d'audit en dérive).
export ZAP_APP_SECRET="$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')"
export API_PORT="${ZAP_API_PORT:-18000}" FRONT_PORT=15173 POSTGRES_PORT=15432 REDIS_PORT=16379 POSTGRES_DB=sidekey_dev

test -f .env || cp .env.example .env
test -f api/.env || cp api/.env.example api/.env
test -f front/dist/index.html || { echo "front/dist absent : lancer « npm run build » dans front/ d'abord." >&2; exit 1; }

nettoyer() { [ "${ZAP_GARDER:-0}" = 1 ] || $DC down -v --remove-orphans >/dev/null 2>&1 || true; }
trap nettoyer EXIT

$DC up -d --wait database redis
$DC up -d php nginx
$DC exec -T php composer install --no-interaction --no-progress --prefer-dist --quiet
$DC exec -T php php bin/console lexik:jwt:generate-keypair --skip-if-exists --no-interaction
$DC exec -T php sh sql/bin/db-seed.sh --reset
$DC exec -T php php bin/console cache:clear --no-interaction

i=0
until $DC exec -T nginx wget -qO- http://127.0.0.1/api/health >/dev/null 2>&1; do
    i=$((i + 1)); [ "$i" -lt 30 ] || { echo "L'API ne répond pas." >&2; $DC logs php nginx | tail -40; exit 1; }
    sleep 2
done

rm -rf zap-report && mkdir -p zap-report && chmod 777 zap-report
# -I : le code de sortie ne dépend pas des avertissements ; la décision est prise plus bas sur le niveau de risque.
docker run --rm --network "${PROJET}_default" -v "$PWD/zap-report:/zap/wrk:rw" -v "$PWD/docker/zap/rules.tsv:/zap/rules.tsv:ro" \
    "$IMAGE_ZAP" zap-baseline.py -t http://nginx/ -j -m 2 -c /zap/rules.tsv -J zap.json -r zap.html -I

python3 - <<'PY'
import json, sys
rapport = json.load(open("zap-report/zap.json"))
risques = {"3": "ÉLEVÉ", "2": "MOYEN", "1": "FAIBLE", "0": "INFO"}
eleves = 0
for site in rapport.get("site", []):
    for a in site.get("alerts", []):
        print(f"[{risques.get(a['riskcode'], a['riskcode'])}] {a['pluginid']} {a['alert']} ({a.get('count', '?')} URL)")
        eleves += a["riskcode"] == "3"
print(f"{eleves} alerte(s) de risque élevé.")
sys.exit(1 if eleves else 0)
PY
