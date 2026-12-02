# shellcheck shell=sh
# Fonctions communes aux scripts d'exploitation (à charger avec « . scripts/lib.sh »). POSIX sh, aucun bashisme :
# les scripts tournent dans WSL2 (Ubuntu) sur la machine de recette, ou sur n'importe quel Linux avec Docker.
STACK_DIR=$(cd "$(dirname "$0")/.." && pwd)
cd "$STACK_DIR" || exit 1

# docker compose sur la pile de production, quel que soit le dossier d'appel
dc() { docker compose -f docker-compose.prod.yml "$@"; }   # le dossier courant est celui de la pile (cd ci-dessus)

# Valeur d'une variable du .env (sans les guillemets). Le .env n'est jamais « sourcé » : il contient des clés PEM.
envval() { sed -n "s/^$1=//p" "$STACK_DIR/.env" | tail -n 1 | sed 's/^"//; s/"$//'; }

# Remplace l'étiquette des images dans le .env (droits 0600 conservés)
set_tag() {
    umask 077
    { grep -v '^IMAGE_TAG=' "$STACK_DIR/.env" || true; printf 'IMAGE_TAG=%s\n' "$1"; } > "$STACK_DIR/.env.new"
    mv "$STACK_DIR/.env.new" "$STACK_DIR/.env"
}

log() { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }

# Opération ponctuelle dans le conteneur « outils ». « docker compose run » échoue parfois à s'attacher à un conteneur dont la commande
# est déjà terminée (« container ... is not running ») : une reprise, les trois opérations (rôles, migrations, jeu d'essai) sont idempotentes.
# Un vrai échec se reproduit à l'identique à la seconde tentative et fait échouer le déploiement.
outils() {
    dc run --rm -T outils "$@" && return 0
    log "échec ou conteneur déjà terminé : nouvel essai"
    sleep 2
    dc run --rm -T outils "$@"
}
