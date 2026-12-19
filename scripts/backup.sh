#!/usr/bin/env bash
# Noninteractive. Supply a client certificate whose private key is held by the owner.
set -euo pipefail
umask 077
: "${BACKUP_CERT:?Supply an owner-controlled public encryption certificate}"
: "${BACKUP_DIR:?Use an approved private volume outside the repository}"
root=$(git rev-parse --show-toplevel)
dest=$(cd "$BACKUP_DIR" && pwd -P)
case "$dest/" in "$root/"*) echo "Backup destination inside repository" >&2;exit 1;; esac
if [[ "${1:-}" == --fixture ]]; then
  [[ "$PGHOST" == /tmp/helpamart.???????? && -f "$PGHOST/data/PG_VERSION" && "$PGUSER" == postgres ]]
else
  [[ "$PGHOST" == db.evprwbxuwrmevnutrfpj.supabase.co && "$PGUSER" == postgres && "$PGDATABASE" == postgres ]]
  export PGSSLMODE=verify-full
  : "${PGSSLROOTCERT:?Use the Supabase CA certificate}"
fi
unset PGSERVICE PGHOSTADDR PGOPTIONS
file=$(mktemp "$dest/helpa-$(date -u +%Y%m%dT%H%M%SZ).XXXXXXXX")
pg_dump --no-password --format=custom --no-owner --lock-wait-timeout=3s --no-publications |
  openssl cms -encrypt -binary -stream -outform DER -aes-256-cbc -out "$file" "$BACKUP_CERT"
test -s "$file"
mv "$file" "$file.cms"
shasum -a 256 "$file.cms" > "$file.cms.sha256"
echo "Encrypted database dump and checksum saved to the approved destination"
