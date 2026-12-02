#!/bin/sh
# Restaure une sauvegarde (.dump de backup.sh) : arrête l'application, vide puis recharge la base, relance l'application.
#   sh scripts/restore.sh backups/sidekey_20261202T101500Z_avant-v1.2.0.dump
# DESTRUCTIF : le contenu actuel de la base est remplacé par celui de la sauvegarde. La durée est affichée (RTO, ENF-14 : 1 h).
set -eu
. "$(dirname "$0")/lib.sh"

FILE="${1:?usage : restore.sh fichier.dump}"
[ -f "$FILE" ] || { echo "Fichier introuvable : $FILE" >&2; exit 1; }
DB=$(envval POSTGRES_DB)
ADMIN=$(envval POSTGRES_USER)
START=$(date +%s)

log "arrêt de l'application (la base reste démarrée)"
dc stop caddy nginx php worker
dc up -d --wait database
log "restauration de $FILE"
dc exec -T database psql -X -q -v ON_ERROR_STOP=1 -U "$ADMIN" -d "$DB" -c "ALTER SCHEMA public OWNER TO sk_owner"
dc exec -T database pg_restore --clean --if-exists --exit-on-error --single-transaction \
    --no-owner --role=sk_owner -U "$ADMIN" -d "$DB" < "$FILE"
log "redémarrage de l'application"
dc up -d --wait
log "restauration terminée en $(( $(date +%s) - START )) s"
