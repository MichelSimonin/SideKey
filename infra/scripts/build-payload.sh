#!/bin/sh
# Fabrique, sur la sortie standard, le script que le workflow de déploiement envoie au serveur par SSH (« ssh ... sh -s < payload »).
#   sh infra/scripts/build-payload.sh <tag> <fichier-env|-> > payload.sh
# Le script produit, une fois exécuté sur le serveur : dépose les fichiers de infra/ dans ~/sidekey, y écrit .env.incoming
# (secrets de l'environnement GitHub), se connecte à GHCR le temps du déploiement, lance scripts/deploy.sh puis se déconnecte.
# <fichier-env> = « - » : aucun secret n'est envoyé, deploy.sh réutilise le .env déjà présent sur la machine (production hébergée
# sur la machine de recette, ADR-0011 : les secrets y sont déjà, les redéposer n'apporterait rien).
#
# Un seul flux SSH transporte tout : aucun fichier intermédiaire côté runner, aucun scp (absent de certaines configurations Windows),
# et les secrets ne passent jamais dans une ligne de commande (visible dans la liste des processus).
# Variables facultatives : REGISTRY_USER et REGISTRY_TOKEN (connexion à GHCR sur le serveur).
set -eu

TAG="${1:?usage : build-payload.sh <tag> <fichier-env>}"
ENVFILE="${2:?usage : build-payload.sh <tag> <fichier-env|->}"
cd "$(dirname "$0")/../.."

# Étiquette et utilisateur n'entrent dans le script qu'après contrôle : jamais d'injection de commande par une valeur inattendue
case "$TAG" in *[!A-Za-z0-9._-]* | '') echo "Étiquette invalide : $TAG" >&2; exit 1 ;; esac
case "${REGISTRY_USER:-}" in *[!A-Za-z0-9_-]*) echo "Utilisateur de registre invalide" >&2; exit 1 ;; esac

b64() { base64 | tr -d '\n'; }

cat <<'EOS'
set -eu
trap 'docker logout ghcr.io >/dev/null 2>&1 || true' EXIT
main() {
    DIR="${SIDEKEY_DIR:-$HOME/sidekey}"
    mkdir -p "$DIR"
    cd "$DIR"
    base64 -d <<'__SK_ARCHIVE__' | tar xzf -
EOS
tar czf - -C infra --exclude=.env.example --exclude=.env --exclude=backups . | b64
echo
cat <<'EOS'
__SK_ARCHIVE__
EOS
if [ "$ENVFILE" != "-" ]; then
    cat <<'EOS'
    ( umask 077; base64 -d > .env.incoming <<'__SK_ENV__'
EOS
    b64 < "$ENVFILE"
    echo
    cat <<'EOS'
__SK_ENV__
    )
EOS
fi
if [ -n "${REGISTRY_TOKEN:-}" ]; then
    printf "    echo '%s' | base64 -d | docker login ghcr.io -u '%s' --password-stdin >/dev/null\n" \
        "$(printf '%s' "$REGISTRY_TOKEN" | b64)" "${REGISTRY_USER:-token}"
fi
printf '    sh scripts/deploy.sh %s\n}\n' "$TAG"
# Stdin du déploiement fermé : aucune commande ne peut « manger » la suite du script
echo 'main </dev/null'
