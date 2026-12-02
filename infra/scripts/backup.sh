#!/bin/sh
# Sauvegarde logique de la base (pg_dump -Fc, compte sk_backup en lecture seule), horodatée, dans ./backups (0600).
#   sh scripts/backup.sh [étiquette]        ex. : sh scripts/backup.sh avant-v1.2.0
# Les clés de licence restent CHIFFRÉES dans la sauvegarde ; LICENSE_KEY_ENC_KEY (secret GitHub) n'en fait jamais partie :
# sans elle, la sauvegarde est inutilisable. SK_BACKUP_KEEP=N (défaut 14) : nombre de sauvegardes conservées.
set -eu
. "$(dirname "$0")/lib.sh"

LABEL="${1:-manuelle}"
DB=$(envval POSTGRES_DB)
DIR="$STACK_DIR/backups"
FILE="$DIR/${DB}_$(date -u +%Y%m%dT%H%M%SZ)_${LABEL}.dump"
mkdir -p "$DIR"
umask 077
dc exec -T -e PGPASSWORD="$(envval SK_BACKUP_PASSWORD)" database \
    pg_dump --format=custom --compress=6 --no-owner -h 127.0.0.1 -U sk_backup -d "$DB" > "$FILE.part"
# Une archive illisible n'est pas une sauvegarde
dc exec -T database pg_restore --list < "$FILE.part" > /dev/null
mv "$FILE.part" "$FILE"
KEEP="${SK_BACKUP_KEEP:-14}"
# shellcheck disable=SC2012
ls -1t "$DIR/${DB}_"*.dump | tail -n +"$((KEEP + 1))" | while read -r old; do rm -f -- "$old"; done
echo "$FILE"
