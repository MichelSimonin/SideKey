#!/bin/sh
# Scan OWASP ZAP « baseline » (P-02, ENF-09) : passif, avec robot classique et robot AJAX (la SPA est rendue en JavaScript).
# Monte la stack « type recette » (scripts/stack-recette.sh, projet « sidekey-zap »), scanne http://nginx/,
# puis échoue s'il reste une alerte de risque élevé. Rapports : zap-report/ (HTML et JSON, ignorés par Git).
# Prérequis : front/dist compilé (cd front && npm run build).
set -eu
cd "$(dirname "$0")/.."

IMAGE_ZAP="${IMAGE_ZAP:-ghcr.io/zaproxy/zaproxy:stable}"
PROJET=sidekey-zap
. scripts/stack-recette.sh
trap stack_recette_down EXIT
stack_recette_up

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
