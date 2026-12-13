-- F008: tabele lokala (venues) i profila (profiles). RLS uključen; politike dolaze u F011.
create extension if not exists citext with schema extensions;

create type public.venue_status as enum ('pending', 'trial', 'active', 'disabled', 'rejected');
create type public.user_role as enum ('superadmin', 'owner', 'staff');

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  status public.venue_status not null default 'pending',
  trial_ends_at timestamptz,
  paid_until date,
  logo_url text,
  brand_color text check (brand_color is null or brand_color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null,
  username extensions.citext not null unique
    check (username::text ~ '^[a-z0-9._]{3,30}$'),
  venue_id uuid references public.venues (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) <= 80),
  created_at timestamptz not null default now(),
  constraint profiles_venue_role_chk check (
    (role = 'superadmin' and venue_id is null)
    or (role <> 'superadmin' and venue_id is not null)
  )
);

create index profiles_venue_id_idx on public.profiles (venue_id);
-- Jedan vlasnik = jedan lokal
create unique index profiles_one_owner_per_venue on public.profiles (venue_id) where role = 'owner';

alter table public.venues enable row level security;
alter table public.profiles enable row level security;

revoke all on public.venues from anon;
revoke all on public.profiles from anon;
