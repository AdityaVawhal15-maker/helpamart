#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
dbdir=$(mktemp -d /tmp/helpamart.XXXXXXXX)
export PGHOST="$dbdir" PGDATABASE=postgres PGUSER=postgres PGPORT=54627
unset PGSERVICE PGHOSTADDR PGOPTIONS PGDATABASE_URI
export LC_ALL=C
initdb -D "$dbdir/data" -U postgres -A trust --no-locale -E UTF8 >/dev/null
pg_ctl -D "$dbdir/data" -l "$dbdir/log" -o "-k $dbdir -c listen_addresses='' -c wal_level=logical -p $PGPORT" -w start
cleanup_cluster() {
  pg_ctl -D "$dbdir/data" -m fast -w stop || return
  # Remove only this invocation's disposable, stopped test cluster.
  python3 -c 'import shutil,sys; shutil.rmtree(sys.argv[1])' "$dbdir"
}
trap cleanup_cluster EXIT
export PGOPTIONS="-c client_min_messages=warning"
run_sql() {
  echo "Testing $1"
  psql -Xq -1 -v ON_ERROR_STOP=1 -f "$1"
}
run_sql tests/db/bootstrap.sql
if [[ "${1:-}" = "--upgrade" ]]; then run_sql tests/db/legacy.sql; fi
for migration in supabase/migrations/*.sql; do
  if [[ "${1:-}" == "--hosted-shape" && "$migration" == *20261219132331* ]]; then continue; fi
  run_sql "$migration"
done
run_sql tests/db/seed.sql
run_sql tests/db/check.sql
if [[ "${1:-}" != "--hosted-shape" ]]; then node scripts/schema-types.mjs "$@"; fi
# Separate backend sessions with an overlapping reservation. Exactly one can win.
race_sql="insert into public.hm_bookings(mentor_id,mentee_id,service_id,start_at,end_at,status,price_cents,payment_status)
select id,'00000000-0000-4000-8000-000000000002','race',current_date+interval '5 days 10 hours',current_date+interval '5 days 11 hours','pending',9900,'pending' from public.hm_mentors where slug='fixture';"
psql -Xq -v ON_ERROR_STOP=1 -c "begin; $race_sql select pg_sleep(0.4); commit;" >"$dbdir/a" 2>&1 &
first=$!
psql -Xq -v ON_ERROR_STOP=1 -c "$race_sql" >"$dbdir/b" 2>&1 &
second=$!
wins=0
if wait "$first"; then wins=$((wins+1)); fi
if wait "$second"; then wins=$((wins+1)); fi
test "$wins" = 1
grep -q 'Slot unavailable' "$dbdir/a" "$dbdir/b"
echo "Concurrent booking test passed"
if [[ "${1:-}" != "--hosted-shape" ]]; then run_sql tests/db/operations.sql; fi
if [[ "${1:-}" == --load ]]; then
  run_sql tests/db/performance.sql
  pgbench -n -f tests/db/read.pgbench -c 8 -j 4 -T 8 postgres
fi
if [[ "${1:-}" == --restore ]]; then
  set -o pipefail
  openssl req -x509 -newkey rsa:3072 -keyout "$dbdir/key" -out "$dbdir/cert" -nodes -subj /CN=local-test -days 1 2>/dev/null
  BACKUP_CERT="$dbdir/cert" BACKUP_DIR="$dbdir" bash scripts/backup.sh --fixture
  shasum -c "$dbdir"/*.sha256 >/dev/null
  createdb restored
  openssl cms -decrypt -binary -inform DER -in "$dbdir"/*.cms -recip "$dbdir/cert" -inkey "$dbdir/key" |
    pg_restore -O --exit-on-error -d restored
  for name in hm_profiles hm_mentors hm_bookings hm_events hm_deliveries hm_notifications; do
    check="select md5(string_agg(row_to_json(t)::text,',' order by id)) from public.$name t"
    test "$(psql -XqAt -c "$check")" = "$(psql -XqAt -d restored -c "$check")"
  done
  echo 'Restored synthetic records match in six tables'
fi
if [[ "${1:-}" == --upgrade ]]; then
  test "$(psql -XqAt -v ON_ERROR_STOP=1 -c "select count(*) from public.mentors join public.profiles using(id) where approved and language_details is null and role='mentor'")" = 1
  echo 'Legacy sentinel preserved'
fi
