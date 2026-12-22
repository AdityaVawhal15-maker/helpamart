-- Minimal stand-ins for Supabase-managed objects, disposable local cluster only.
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.role() returns text language sql stable as $$select current_user::text$$;
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text, name text);
alter table storage.objects enable row level security;
grant usage on schema auth,storage to anon,authenticated,service_role;
grant all on storage.objects to anon,authenticated;
alter default privileges in schema public grant all on tables to service_role;
create publication supabase_realtime;
create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;

alter default privileges in schema public grant all on tables to anon,authenticated;
alter default privileges in schema public grant all on functions to anon,authenticated;
alter table auth.users add column email_confirmed_at timestamptz default now(), add column raw_app_meta_data jsonb default '{}',
 add column banned_until timestamptz, add column deleted_at timestamptz;
create table auth.mfa_factors(user_id uuid,status text,factor_type text);
