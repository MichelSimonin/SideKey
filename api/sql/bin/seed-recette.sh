#!/bin/sh
# Jeu d'essai de la RECETTE (T-04) : charge sql/seed/01_jeu_essai.sql une seule fois (base sans utilisateur), puis impose
# DEMO_PASSWORD (argon2id) aux comptes @sidekey.test. Jamais en production.
# Non destructif : ne recrée pas la base, ne touche à rien si des comptes existent déjà (à la différence de db-seed.sh --reset).
# Le mot de passe du dépôt (publié) ne doit pas protéger une recette accessible depuis Internet : il est remplacé par un secret
# propre à l'environnement lors du chargement du jeu d'essai.
# Les déploiements suivants ne touchent PAS aux comptes existants : sinon chaque déploiement effaçait l'A2F enrôlée sur
# admin@sidekey.test et le mot de passe changé depuis l'application. Pour réimposer DEMO_PASSWORD (rotation du secret, compte
# verrouillé), renseigner la variable d'environnement GitHub DEMO_RESET=1, redéployer, puis la supprimer.
# Connexion : variables PG* (compte administrateur de PostgreSQL).
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
SQL_DIR=$(dirname "$HERE")

[ -n "${DEMO_PASSWORD:-}" ] || { echo "DEMO_PASSWORD absent : jeu d'essai non chargé." >&2; exit 1; }
[ "${APP_ENV:-}" = prod ] || { echo "Refus : APP_ENV doit valoir prod." >&2; exit 1; }

EXISTANTS=$(psql -X -At -c "SELECT count(*) FROM utilisateur")
IMPOSER=0
if [ "$EXISTANTS" = 0 ]; then
    echo "-> chargement du jeu d'essai"
    psql -X -q -v ON_ERROR_STOP=1 --single-transaction -f "$SQL_DIR/seed/01_jeu_essai.sql"
    IMPOSER=1
else
    echo "-> comptes déjà présents : jeu d'essai conservé"
fi
[ "${DEMO_RESET:-}" = 1 ] && IMPOSER=1

if [ "$IMPOSER" = 1 ]; then
    # Mot de passe de la recette ; l'A2F du jeu d'essai (faux secret TOTP) est retirée : chacun enrôle la sienne à la première connexion
    HASH=$(php -r 'echo password_hash(getenv("DEMO_PASSWORD"), PASSWORD_ARGON2ID);')
    printf '%s\n' "UPDATE utilisateur SET mot_de_passe_hash = :'hash', a2f_active = false, totp_secret_chiffre = NULL WHERE email LIKE '%@sidekey.test';" \
        | psql -X -q -v ON_ERROR_STOP=1 -v hash="$HASH" -f -
    echo "-> mot de passe de recette appliqué aux comptes @sidekey.test"
else
    echo "-> mots de passe et A2F des comptes inchangés (DEMO_RESET=1 pour les réimposer)"
fi
