#!/bin/sh
# Sondes de sécurité rejouables (L-01) : contrôles OWASP Top 10 contre une API en marche, avec verdict et code de sortie.
#   sh scripts/sondes-securite.sh [URL_API]        défaut : http://127.0.0.1:8000 (pile de développement, Nginx)
# Pile « type recette » du CI et des tests de bout en bout : sh scripts/sondes-securite.sh http://127.0.0.1:18000
# Prérequis : jeu d'essai chargé (comptes @sidekey.test, mot de passe de développement), curl.
# Attention : les sondes de limitation de débit consomment les tentatives de connexion de CETTE adresse (10 par 15 min) ; pour
# reprendre la main ensuite, vider les clés « rl:* » de Redis (voir docs/securite/tests-croises-owasp.md).
# Les attaques ciblées (IDOR, JWT falsifié, injection, CSRF, fichiers hostiles…) sont rejouées en détail par la suite PHPUnit
# api/tests/Security ; ce script vérifie, de l'extérieur, qu'elles sont aussi tenues par la pile réelle (Nginx, en-têtes, cookies).
set -u
API="${1:-http://127.0.0.1:8000}"
MDP="${SONDES_MOT_DE_PASSE:-SideKey-Dev-2026!}"
ECHECS=0
TMP=$(mktemp)
trap 'rm -f "$TMP"' EXIT

verdict() { # verdict <libellé> <attendu> <obtenu>
    if [ "$2" = "$3" ]; then printf '  ok    %-62s %s\n' "$1" "$3"; else printf '  ECHEC %-62s attendu %s, obtenu %s\n' "$1" "$2" "$3"; ECHECS=$((ECHECS + 1)); fi
}
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
entetes() { curl -s -D - -o /dev/null "$@" | tr -d '\r'; }
a_entete() { # a_entete <libellé> <motif insensible à la casse> <en-têtes>
    if printf '%s\n' "$3" | grep -qiE "$2"; then verdict "$1" present present; else verdict "$1" present absent; fi
}
connexion() { curl -s -X POST "$API/api/connexion" -H 'Content-Type: application/json' -d "{\"email\":\"$1\",\"motDePasse\":\"$MDP\"}"; }

echo "== A01 contrôle d'accès"
verdict "back-office sans jeton" 401 "$(code "$API/api/admin/jeux")"
verdict "commandes sans jeton" 401 "$(code "$API/api/commandes/00000000-0000-4000-8000-000000000000")"
TOKEN=$(connexion client08@sidekey.test | sed -n 's/.*"jetonAcces":"\([^"]*\)".*/\1/p')
[ -n "$TOKEN" ] || { echo "  ECHEC connexion de client08@sidekey.test impossible (jeu d'essai chargé ? limite de débit atteinte ?)"; exit 2; }
AUTH="Authorization: Bearer $TOKEN"
for route in admin/jeux admin/commandes admin/utilisateurs admin/avis admin/editeurs admin/plateformes; do
    verdict "client sur /api/$route" 403 "$(code -H "$AUTH" "$API/api/$route")"
done
verdict "client : suppression d'un jeu" 403 "$(code -X DELETE -H "$AUTH" "$API/api/admin/jeux/00000000-0000-4000-8000-000000000000/definitif")"
verdict "client : changement de rôle d'un compte" 403 "$(code -X PUT -H "$AUTH" -H 'Content-Type: application/json' -d '{"role":"ADMIN"}' "$API/api/admin/utilisateurs/00000000-0000-4000-8000-000000000000/role")"
verdict "commande d'un autre ou inconnue : même réponse (pas d'énumération)" 404 "$(code -H "$AUTH" "$API/api/commandes/00000000-0000-4000-8000-000000000000")"
verdict "clé d'un autre ou inconnue : même réponse" 404 "$(code -X POST -H "$AUTH" "$API/api/cles/00000000-0000-4000-8000-000000000000/revelation")"

echo "== A02 / A05 cookies et en-têtes"
ENT=$(entetes "$API/api/health")
a_entete "Content-Security-Policy" '^content-security-policy:.*default-src .self.' "$ENT"
a_entete "X-Content-Type-Options: nosniff" '^x-content-type-options: nosniff' "$ENT"
a_entete "X-Frame-Options" '^x-frame-options: (deny|sameorigin)' "$ENT"
a_entete "Referrer-Policy" '^referrer-policy:' "$ENT"
a_entete "Permissions-Policy" '^permissions-policy:' "$ENT"
if printf '%s\n' "$ENT" | grep -qiE '^(x-powered-by|server: .*[0-9]\.[0-9])'; then verdict "aucune version de logiciel annoncée" propre fuite; else verdict "aucune version de logiciel annoncée" propre propre; fi
COOKIES=$(curl -s -D - -o /dev/null -X POST "$API/api/connexion" -H 'Content-Type: application/json' -d "{\"email\":\"client09@sidekey.test\",\"motDePasse\":\"$MDP\"}" | tr -d '\r' | grep -i '^set-cookie')
a_entete "cookie de rafraîchissement : HttpOnly + Secure + SameSite=Strict" '^set-cookie: sk_refresh=.*secure.*httponly.*samesite=strict|^set-cookie: sk_refresh=.*httponly.*secure.*samesite=strict' "$COOKIES"
a_entete "cookie de rafraîchissement limité à /api/token/refresh" '^set-cookie: sk_refresh=.*path=/api/token/refresh' "$COOKIES"
for chemin in /.env /.git/config; do verdict "fichier sensible $chemin non servi" 403 "$(code "$API$chemin")"; done
verdict "méthode TRACE refusée" 405 "$(code -X TRACE "$API/")"
curl -s -X POST "$API/api/connexion" -H 'Content-Type: application/json' -d '{' > "$TMP"
if grep -qiE 'stack|trace|exception|\.php|sqlstate' "$TMP"; then verdict "erreur sur JSON invalide sans détail technique" propre fuite; else verdict "erreur sur JSON invalide sans détail technique" propre propre; fi
curl -s "$API/api/inexistant" > "$TMP"
if grep -qiE 'stack|trace|exception|\.php|sqlstate' "$TMP"; then verdict "404 sans détail technique" propre fuite; else verdict "404 sans détail technique" propre propre; fi

echo "== A03 injection"
verdict "recherche avec apostrophe et OR 1=1 : pas d'erreur serveur" 200 "$(code -G "$API/api/jeux" --data-urlencode "q=' OR 1=1 --")"
verdict "tri avec instruction SQL : refusé proprement" 422 "$(code -G "$API/api/jeux" --data-urlencode 'tri=prix;DROP TABLE jeu')"
verdict "slug avec instruction SQL : introuvable" 404 "$(code "$API/api/jeux/x%27%3BDROP%20TABLE%20jeu--")"
verdict "connexion avec injection dans l'e-mail : refusée" 401 "$(code -X POST "$API/api/connexion" -H 'Content-Type: application/json' -d "{\"email\":\"admin' OR '1'='1\",\"motDePasse\":\"x\"}")"

echo "== A07 / A08 rafraîchissement de session"
verdict "rafraîchissement sans en-tête Origin : refusé" 403 "$(code -X POST "$API/api/token/refresh" -H 'Cookie: sk_refresh=forge; sk_csrf=forge')"
verdict "rafraîchissement depuis une origine hostile : refusé" 403 "$(code -X POST "$API/api/token/refresh" -H 'Origin: https://evil.example' -H 'Cookie: sk_refresh=forge; sk_csrf=forge')"
verdict "préflight CORS d'une origine hostile : non autorisé" 405 "$(code -X OPTIONS "$API/api/token/refresh" -H 'Origin: https://evil.example' -H 'Access-Control-Request-Method: POST')"

echo "== A04 / A07 limitation de débit (en dernier : elle bloque cette adresse)"
LIMITE=non
for i in $(seq 1 14); do
    c=$(code -X POST "$API/api/connexion" -H 'Content-Type: application/json' -H "X-Forwarded-For: 198.51.100.$i" -d '{"email":"personne@sidekey.test","motDePasse":"x"}')
    [ "$c" = 429 ] && { LIMITE=oui; break; }
done
verdict "429 avant la 15e tentative, même en changeant X-Forwarded-For" oui "$LIMITE"

echo
if [ "$ECHECS" -eq 0 ]; then echo "Toutes les sondes sont passées."; else echo "$ECHECS sonde(s) en échec."; fi
exit "$ECHECS"
