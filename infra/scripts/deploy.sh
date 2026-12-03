#!/bin/sh
# Déploie une version sur la machine : variables -> images -> rôles SQL -> sauvegarde -> migrations -> relance -> contrôle.
#   sh scripts/deploy.sh <tag>      <tag> = SHA du commit (recette) ou vX.Y.Z (production)
# Appelé par le workflow de déploiement (SSH), qui dépose avant un fichier .env.incoming issu des secrets de l'environnement GitHub.
# Rejouable sans risque : chaque étape est idempotente. La durée totale est affichée (ENF-13 : moins de 10 minutes).
set -eu
. "$(dirname "$0")/lib.sh"

TAG="${1:?usage : deploy.sh <tag>}"
START=$(date +%s)

# --- 1. Fichier d'environnement --------------------------------------------------------------------------------
# Les clés JWT arrivent en base64 (une ligne) ; le .env les porte en PEM sur une ligne avec des « \n », comme Compose l'attend.
pem() { sed -n "s/^$1=//p" .env.incoming | tail -n 1 | base64 -d | awk 'BEGIN { ORS = "" } { print $0 "\\n" }'; }
if [ -f .env.incoming ]; then
    umask 077
    {
        grep -vE '^(JWT_SECRET_KEY_B64|JWT_PUBLIC_KEY_B64|JWT_SECRET_KEY|JWT_PUBLIC_KEY|IMAGE_TAG)=' .env.incoming || true
        printf 'JWT_SECRET_KEY="%s"\n' "$(pem JWT_SECRET_KEY_B64)"
        printf 'JWT_PUBLIC_KEY="%s"\n' "$(pem JWT_PUBLIC_KEY_B64)"
        # Origine autorisée par CORS (voir docker-compose.prod.yml) : PUBLIC_URL sans « / » final, points échappés pour l'expression régulière
        printf "CORS_ORIGIN_RE='%s'\n" "$(sed -n 's/^PUBLIC_URL=//p' .env.incoming | tail -n 1 | sed 's:/*$::; s/\./\\./g')"
    } > .env.new
    mv .env.new .env
    rm -f .env.incoming
fi
[ -f .env ] || { echo "Aucun .env : le déploiement doit déposer .env.incoming (secrets de l'environnement)." >&2; exit 1; }
PREVIOUS=$(cat .release 2>/dev/null || true)
set_tag "$TAG"

# --- 2. Images ----------------------------------------------------------------------------------------------------
log "récupération des images $TAG"
[ "${SK_NO_PULL:-0}" = 1 ] || dc pull --quiet   # SK_NO_PULL=1 : images déjà présentes (essai local)
log "démarrage de PostgreSQL et Redis"
dc up -d --wait database redis

# --- 3. Rôles SQL (idempotent, remet aussi à jour les mots de passe : la rotation d'un secret prend effet ici) ---------
log "rôles PostgreSQL"
outils sh -c 'psql -X -q -v ON_ERROR_STOP=1 \
    -v owner_pw="$SK_OWNER_PASSWORD" -v app_pw="$SK_APP_PASSWORD" \
    -v reporting_pw="$SK_REPORTING_PASSWORD" -v backup_pw="$SK_BACKUP_PASSWORD" -f sql/roles/01_roles.sql'

# --- 4. Sauvegarde avant migration (seulement si la base contient déjà le schéma) --------------------------------------
ADMIN=$(envval POSTGRES_USER)
DB=$(envval POSTGRES_DB)
SCHEMA=$(dc exec -T database psql -X -At -U "$ADMIN" -d "$DB" -c "SELECT to_regclass('public.doctrine_migration_versions') IS NOT NULL")
if [ "$SCHEMA" = "t" ]; then
    log "sauvegarde avant migration"
    sh "$STACK_DIR/scripts/backup.sh" "avant-$TAG"
else
    log "base vide : première installation, pas de sauvegarde"
fi

# --- 5. Migrations (compte propriétaire du schéma) ----------------------------------------------------------------
log "migrations Doctrine"
outils php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration

# --- 6. Jeu d'essai de la recette (seulement si DEMO_PASSWORD est renseigné : jamais en production) --------------------
if [ -n "$(envval DEMO_PASSWORD)" ]; then
    log "jeu d'essai de recette"
    outils sh sql/bin/seed-recette.sh
fi

# --- 7. Relance de l'application ---------------------------------------------------------------------------------------
log "relance de l'application"
if ! dc up -d --wait --wait-timeout 180 --remove-orphans; then
    log "ÉCHEC : l'application ne devient pas saine"
    dc logs --tail 40 php nginx || true
    if [ -n "$PREVIOUS" ] && [ "$PREVIOUS" != "$TAG" ]; then
        log "retour automatique à $PREVIOUS (la base a pu être migrée : voir docs/exploitation/)"
        sh "$STACK_DIR/scripts/rollback.sh" "$PREVIOUS" || true
    fi
    exit 1
fi

[ -z "$PREVIOUS" ] || [ "$PREVIOUS" = "$TAG" ] || printf '%s\n' "$PREVIOUS" > .release.previous
printf '%s\n' "$TAG" > .release
docker image prune -f --filter "until=168h" > /dev/null 2>&1 || true
log "version $TAG en service en $(( $(date +%s) - START )) s"
