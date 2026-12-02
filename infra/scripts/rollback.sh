#!/bin/sh
# Retour arrière : redéploie les images d'une version précédente (aucune reconstruction : les images existent déjà dans GHCR).
#   sh scripts/rollback.sh              revient à la version déployée juste avant
#   sh scripts/rollback.sh <tag>        revient à une version précise (SHA de recette ou vX.Y.Z)
# Si une migration de base de données a déjà été jouée et qu'elle n'est pas compatible avec l'ancien code, restaurer aussi la
# sauvegarde prise avant le déploiement : sh scripts/restore.sh backups/<fichier>.dump (voir docs/exploitation/).
set -eu
. "$(dirname "$0")/lib.sh"

CURRENT=$(cat .release 2>/dev/null || true)
TARGET="${1:-$(cat .release.previous 2>/dev/null || true)}"
[ -n "$TARGET" ] || { echo "Aucune version précédente connue : préciser l'étiquette à redéployer." >&2; exit 1; }
START=$(date +%s)

log "retour arrière : ${CURRENT:-?} -> $TARGET"
set_tag "$TARGET"
# Sans connexion à GHCR (retour lancé à la main), les images de la version précédente sont normalement déjà présentes sur la machine
[ "${SK_NO_PULL:-0}" = 1 ] || dc pull --quiet || log "images non récupérées : celles présentes sur la machine sont utilisées"
dc up -d --wait --wait-timeout 180 --remove-orphans
printf '%s\n' "$TARGET" > .release
[ -z "$CURRENT" ] || printf '%s\n' "$CURRENT" > .release.previous
log "version $TARGET en service en $(( $(date +%s) - START )) s"
