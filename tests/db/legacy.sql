-- Deliberately incompatible existing schema. No copied customer data.
create table public.profiles(id uuid primary key, role text not null);
create table public.mentors(id uuid primary key references public.profiles, language_details jsonb, approved boolean);
create table public.bookings(id uuid primary key, start_time timestamptz);
insert into public.profiles values ('10000000-0000-4000-8000-000000000099','mentor');
insert into public.mentors select id,null,true from public.profiles;
