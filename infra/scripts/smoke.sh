#!/bin/sh
# Tests de fumée d'une instance déployée : disponibilité, SPA, en-têtes de sécurité, fichiers qui ne doivent pas être servis.
#   sh scripts/smoke.sh https://sidekey-recette.duckdns.org
# SMOKE_INSECURE=1 : accepte un certificat de l'autorité interne de Caddy (TLS_MODE=internal).
# Code de sortie non nul au premier contrôle en échec.
set -eu

BASE="${1:?usage : smoke.sh <url de base>}"
BASE="${BASE%/}"
CURL="curl --silent --show-error --max-time 15"
[ "${SMOKE_INSECURE:-0}" = 1 ] && CURL="$CURL --insecure"

echec() { echo "ECHEC : $*" >&2; exit 1; }
ok() { echo "ok     $*"; }

corps=$(mktemp)
trap 'rm -f "$corps" "$corps.h"' EXIT
# Code HTTP d'un GET ; corps et en-têtes sont gardés pour les contrôles suivants
statut() { $CURL --output "$corps" --dump-header "$corps.h" --write-out '%{http_code}' "$@"; }
entete() { grep -i "^$1:" "$corps.h" | head -n 1 | tr -d '\r' || true; }

[ "$(statut "$BASE/api/health")" = 200 ] || echec "/api/health ne répond pas 200"
grep -q '"status":"ok"' "$corps" || echec "/api/health : corps inattendu"
ok "API en bonne santé"

[ "$(statut "$BASE/")" = 200 ] || echec "la page d'accueil ne répond pas 200"
grep -q 'id="root"' "$corps" || echec "la SPA n'est pas servie à la racine"
ok "SPA servie"

# En-têtes de sécurité sur la page d'accueil (relus avant tout autre appel : ils sont écrasés à chaque requête)
for h in Content-Security-Policy X-Content-Type-Options X-Frame-Options Referrer-Policy; do
    [ -n "$(entete "$h")" ] || echec "en-tête $h absent"
done
case "$BASE" in
    https://*) [ "${SMOKE_INSECURE:-0}" = 1 ] || [ -n "$(entete Strict-Transport-Security)" ] || echec "HSTS absent" ;;
esac
if entete Server | grep -qiE 'nginx/|caddy/'; then echec "la version du serveur est divulguée"; fi
ok "en-têtes de sécurité"

[ "$(statut "$BASE/api/jeux")" = 200 ] || echec "le catalogue public ne répond pas 200"
ok "catalogue public"

# Routes protégées : refusées sans jeton
[ "$(statut "$BASE/api/moi")" = 401 ] || echec "/api/moi devrait répondre 401 sans jeton"
[ "$(statut "$BASE/api/admin/commandes")" = 401 ] || echec "le back-office devrait répondre 401 sans jeton"
ok "routes protégées refusées sans jeton"

# Ce qui ne doit jamais être servi
for chemin in /.env /.git/config /index.php /media/x.php /api/../.env; do
    [ "$(statut --path-as-is "$BASE$chemin")" != 200 ] || echec "$chemin servi (HTTP 200)"
done
ok "fichiers sensibles non servis"

# HTTP simple redirigé vers HTTPS (hors essai local par ports décalés)
case "$BASE" in
    https://*:*) ;;
    https://*)
        code=$($CURL --output /dev/null --write-out '%{http_code}' "http://${BASE#https://}/api/health" || true)
        case "$code" in
            301|302|307|308) ok "HTTP redirigé vers HTTPS" ;;
            *) echec "HTTP n'est pas redirigé vers HTTPS (code $code)" ;;
        esac ;;
esac
echo "Tests de fumée réussis : $BASE"
