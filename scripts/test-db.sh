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
if [[ "${1:-}" == "--hosted-shape" ]]; then
  createdb historical
  (
    export PGDATABASE=historical
    sed '/^create role /d' tests/db/bootstrap.sql | psql -Xq -1 -v ON_ERROR_STOP=1
    for migration in supabase/migrations/20261218*.sql; do run_sql "$migration"; done
    run_sql tests/db/historical.sql
    psql -Xq -v ON_ERROR_STOP=1 <<'SQL'
do $$ begin
 assert public.helpamart_release_ready();
 assert to_regclass('public.hm_admin_audit_logs') is null;
end $$;
SQL
    for migration in supabase/migrations/20261219*.sql supabase/migrations/20261221*.sql; do run_sql "$migration"; done
    psql -Xq -v ON_ERROR_STOP=1 <<'SQL'
do $$ begin
 assert public.hm_operations_ready();
 assert (select count(*)=1 from public.hm_bookings b,fixture_before where to_jsonb(b) @> original
          and b.is_historical_complimentary and b.service_price_cents=0);
 assert (select count(*)=1 from public.hm_mentor_services where price_cents=12345);
 assert not exists(select from public.hm_financial_ledger);
end $$;
SQL
    echo 'Historical booking and original fields preserved'
  )
fi
for migration in supabase/migrations/*.sql; do run_sql "$migration"; done
run_sql tests/db/seed.sql
run_sql tests/db/check.sql
node scripts/schema-types.mjs "$@"
# Separate backend sessions with an overlapping reservation. Exactly one can win.
race_sql="insert into public.hm_bookings(mentor_id,mentee_id,service_id,start_at,end_at,status,price_cents,service_price_cents,cashfree_order_id,payment_status)
select id,'00000000-0000-4000-8000-000000000002',(select id::text from public.hm_mentor_services where active and mentor_id=hm_mentors.id limit 1),current_date+interval '5 days 10 hours',current_date+interval '5 days 10 hours 30 minutes','reserved',9900,9900,gen_random_uuid()::text,'pending' from public.hm_mentors where slug='fixture';"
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
run_sql tests/db/operations.sql
run_sql tests/db/financial.sql
run_sql tests/db/concierge.sql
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
  for name in hm_profiles hm_mentors hm_bookings hm_events hm_deliveries hm_notifications hm_payment_orders hm_payment_attempts hm_payment_events hm_refunds hm_financial_ledger; do
    check="select md5(string_agg(row_to_json(t)::text,',' order by id)) from public.$name t"
    test "$(psql -XqAt -c "$check")" = "$(psql -XqAt -d restored -c "$check")"
  done
  echo 'Restored synthetic records match in eleven tables'
fi
if [[ "${1:-}" == --upgrade ]]; then
  test "$(psql -XqAt -v ON_ERROR_STOP=1 -c "select count(*) from public.mentors join public.profiles using(id) where approved and language_details is null and role='mentor'")" = 1
  echo 'Legacy sentinel preserved'
fi
