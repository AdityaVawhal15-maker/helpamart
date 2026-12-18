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
  case "$1" in
    */20261016000000_*) psql -Xq -v ON_ERROR_STOP=1 -f "$1" ;;
    *) psql -Xq -1 -v ON_ERROR_STOP=1 -f "$1" ;;
  esac
}
run_sql tests/db/bootstrap.sql
for migration in supabase/migrations/*.sql; do run_sql "$migration"; done
run_sql tests/db/seed.sql
run_sql tests/db/check.sql
node scripts/schema-types.mjs "$@"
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
