-- F009: kategorije i proizvodi menija. RLS uključen; politike dolaze u F011.
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  position integer not null default 0 check (position >= 0),
  image_url text,
  created_at timestamptz not null default now(),
  constraint categories_id_venue_uniq unique (id, venue_id)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  category_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text check (description is null or char_length(description) <= 1000),
  price numeric(10, 2) not null check (price > 0),
  is_hidden boolean not null default false,
  is_unavailable boolean not null default false,
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  -- proizvod mora pripadati istom lokalu kao njegova kategorija; brisanje kategorije briše proizvode
  constraint products_category_fk foreign key (category_id, venue_id)
    references public.categories (id, venue_id) on delete cascade
);

create index categories_venue_id_idx on public.categories (venue_id);
create index categories_venue_position_idx on public.categories (venue_id, position);
create index products_venue_id_idx on public.products (venue_id);
create index products_category_position_idx on public.products (category_id, position);

alter table public.categories enable row level security;
alter table public.products enable row level security;

revoke all on public.categories from anon;
revoke all on public.products from anon;
grant select, insert, update, delete on public.categories to service_role, authenticated;
grant select, insert, update, delete on public.products to service_role, authenticated;
