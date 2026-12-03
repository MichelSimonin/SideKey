#!/bin/sh
# Génère l'ensemble des secrets d'un environnement (staging ou production), à copier dans les secrets GitHub de cet environnement.
#   sh infra/scripts/gen-secrets.sh            affiche « NOM=valeur » sur la sortie standard (rien n'est écrit sur disque)
#   sh infra/scripts/gen-secrets.sh | gh secret set -f - --env staging --repo MichelSimonin/SideKey
# Chaque environnement a ses propres secrets : ne jamais réutiliser ceux de la recette en production.
# Prérequis : openssl. Les mots de passe sont hexadécimaux (pas de caractère spécial : ils entrent tels quels dans une URL).
set -eu

hex() { openssl rand -hex "${1:-24}"; }
b64() { openssl rand -base64 32; }

PASSPHRASE=$(hex 16)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:4096 -aes-256-cbc -pass "pass:$PASSPHRASE" -out "$TMP/private.pem" 2>/dev/null
openssl pkey -in "$TMP/private.pem" -passin "pass:$PASSPHRASE" -pubout -out "$TMP/public.pem"

echo "POSTGRES_PASSWORD=$(hex)"
echo "SK_OWNER_PASSWORD=$(hex)"
echo "SK_APP_PASSWORD=$(hex)"
echo "SK_REPORTING_PASSWORD=$(hex)"
echo "SK_BACKUP_PASSWORD=$(hex)"
echo "REDIS_PASSWORD=$(hex)"
echo "APP_SECRET=$(hex 32)"
echo "LICENSE_KEY_ENC_KEY=$(b64)"
echo "LICENSE_KEY_HMAC_KEY=$(b64)"
echo "TOTP_ENC_KEY=$(b64)"
echo "JWT_PASSPHRASE=$PASSPHRASE"
# Les PEM voyagent en base64 (une seule ligne, sans retour à la ligne) ; deploy.sh les décode
echo "JWT_SECRET_KEY_B64=$(base64 < "$TMP/private.pem" | tr -d '\n')"
echo "JWT_PUBLIC_KEY_B64=$(base64 < "$TMP/public.pem" | tr -d '\n')"
echo "DEMO_PASSWORD=$(hex 12)"
