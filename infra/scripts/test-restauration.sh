#!/bin/sh
# Test de restauration NON destructif (L-02) : sauvegarde la base en service, la restaure dans une base temporaire du même
# serveur, compare le nombre de lignes de CHAQUE table (donc aussi la version de migration), mesure la durée, puis supprime la
# base temporaire. La base en service n'est ni arrêtée ni modifiée ; la sauvegarde produite reste dans backups/ (c'est aussi une
# sauvegarde utilisable).
#   sh scripts/test-restauration.sh
# Appelé par le workflow de déploiement après une livraison en production, ou à la main sur la machine. Pour restaurer
# réellement la base en service après un incident : scripts/restore.sh (destructif).
# À lancer hors d'une écriture intense : une commande passée entre la sauvegarde et la comparaison ferait différer un compte.
set -eu
. "$(dirname "$0")/lib.sh"

DB=$(envval POSTGRES_DB)
ADMIN=$(envval POSTGRES_USER)
TMP_DB="${DB}_restauration"
START=$(date +%s)

psql_admin() { dc exec -T database psql -X -q -At -v ON_ERROR_STOP=1 -U "$ADMIN" "$@"; }
nettoyer() { psql_admin -d postgres -c "DROP DATABASE IF EXISTS \"$TMP_DB\" WITH (FORCE)" > /dev/null 2>&1 || true; }
trap nettoyer EXIT

# Nombre de lignes exact de chaque table de la base donnée en argument, au format « table=n,table=n »
compter() {
    psql_admin -d "$1" -c "SELECT string_agg(table_name || '=' || (xpath('/row/n/text()', query_to_xml('SELECT count(*) AS n FROM public.' || quote_ident(table_name), false, true, '')))[1]::text, ',' ORDER BY table_name)
                             FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"
}

log "sauvegarde de la base en service"
FILE=$(sh "$STACK_DIR/scripts/backup.sh" "test-restauration" | tail -n 1)
[ -s "$FILE" ] || { log "ÉCHEC : sauvegarde absente ou vide"; exit 1; }
log "sauvegarde : $(basename "$FILE") ($(wc -c < "$FILE") octets)"

T_RESTAURATION=$(date +%s)
log "restauration dans la base temporaire $TMP_DB"
nettoyer
psql_admin -d postgres -c "CREATE DATABASE \"$TMP_DB\""
# Mêmes gestes que scripts/restore.sh : le schéma public appartient à sk_owner, les objets sont recréés au nom de sk_owner
psql_admin -d "$TMP_DB" -c "ALTER SCHEMA public OWNER TO sk_owner"
dc exec -T database pg_restore --clean --if-exists --exit-on-error --single-transaction \
    --no-owner --role=sk_owner -U "$ADMIN" -d "$TMP_DB" < "$FILE"
DUREE_RESTAURATION=$(( $(date +%s) - T_RESTAURATION ))

log "comparaison des tables"
A=$(compter "$DB")
B=$(compter "$TMP_DB")
if [ -z "$A" ] || [ "$A" != "$B" ]; then
    log "ÉCHEC : les nombres de lignes diffèrent entre la base en service et la base restaurée"
    printf 'en service : %s\nrestauré   : %s\n' "$A" "$B" >&2
    exit 1
fi
NB_TABLES=$(printf '%s' "$A" | tr ',' '\n' | wc -l | tr -d ' ')

# Droits et propriétaire restaurés : l'API (sk_app) ne peut toujours ni supprimer une clé ni modifier le schéma
DROITS=$(psql_admin -d "$TMP_DB" -c "SELECT has_table_privilege('sk_app','cle_licence','UPDATE') AND NOT has_table_privilege('sk_app','cle_licence','DELETE') AND (SELECT tableowner = 'sk_owner' FROM pg_tables WHERE tablename = 'cle_licence')")
[ "$DROITS" = "t" ] || { log "ÉCHEC : propriétaire ou droits non restaurés"; exit 1; }

log "restauration vérifiée : $NB_TABLES tables identiques, droits conservés ; restauration en $DUREE_RESTAURATION s, test complet en $(( $(date +%s) - START )) s"
