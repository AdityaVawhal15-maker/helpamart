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
  : "${PGPASSFILE:?Use an owner-controlled 0600 PostgreSQL password file}"
  test -s "$PGPASSFILE" && test -r "$PGPASSFILE" || { echo 'Missing password file' >&2; exit 1; }
  python3 - "$PGPASSFILE" <<'PYTHON'
import os,stat,sys
s=os.lstat(sys.argv[1])
if not stat.S_ISREG(s.st_mode) or s.st_uid!=os.getuid() or s.st_mode & 0o077:
    sys.exit("Expected a private password file owned by this user")
PYTHON
  unset PGPASSWORD
  export PGSSLMODE=verify-full PGPORT=5432 PGCONNECT_TIMEOUT=10
  : "${PGSSLROOTCERT:?Use the Supabase CA certificate}"
fi
unset PGSERVICE PGHOSTADDR PGOPTIONS
if [[ "${1:-}" != --fixture ]]; then
  test -s "$PGSSLROOTCERT" && test -s "$BACKUP_CERT" || exit 1
  openssl x509 -in "$BACKUP_CERT" -noout -checkend 0 >/dev/null
  # Fail before opening an archive if authentication or target validation fails.
  test "$(psql -XwqAt -v ON_ERROR_STOP=1 -c "select current_database()='postgres' and current_user='postgres' and exists(select from pg_stat_ssl where pid=pg_backend_pid() and ssl) and to_regclass('public.hm_bookings') is not null")" = t
  if [[ "${1:-}" == --preflight ]]; then echo 'Verified database authentication, TLS and target marker'; exit 0; fi
fi
file=$(mktemp "$dest/helpa-$(date -u +%Y%m%dT%H%M%SZ).XXXXXXXX")
pg_dump --no-password --format=custom --no-owner --lock-wait-timeout=3s --no-publications |
  openssl cms -encrypt -binary -stream -outform DER -aes-256-cbc -out "$file" "$BACKUP_CERT"
test -s "$file"
mv "$file" "$file.cms"
shasum -a 256 "$file.cms" > "$file.cms.sha256"
echo "Encrypted database dump and checksum saved to the approved destination"
