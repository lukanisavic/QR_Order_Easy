-- F010: stolovi, porudžbine, stavke i zahtjevi gosta. RLS uključen; politike dolaze u F011.
create type public.order_status as enum ('pending', 'accepted', 'preparing', 'ready', 'served', 'rejected');
create type public.service_request_kind as enum ('waiter', 'pay_card', 'pay_cash');

create table public.tables (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  number integer not null check (number > 0),
  token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
    check (char_length(token) >= 22),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint tables_id_venue_uniq unique (id, venue_id),
  constraint tables_venue_number_uniq unique (venue_id, number)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  table_id uuid not null,
  device_token text not null check (char_length(device_token) between 8 and 200),
  status public.order_status not null default 'pending',
  note text check (note is null or char_length(note) <= 200),
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 300),
  accepted_by uuid references public.profiles (id) on delete set null,
  accepted_by_name text check (accepted_by_name is null or char_length(accepted_by_name) <= 80),
  served_by uuid references public.profiles (id) on delete set null,
  served_by_name text check (served_by_name is null or char_length(served_by_name) <= 80),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  preparing_at timestamptz,
  ready_at timestamptz,
  served_at timestamptz,
  rejected_at timestamptz,
  order_day date not null default ((now() at time zone 'Europe/Podgorica')::date),
  daily_number integer not null default 0,
  constraint orders_id_venue_uniq unique (id, venue_id),
  constraint orders_table_fk foreign key (table_id, venue_id)
    references public.tables (id, venue_id) on delete cascade
);

create unique index orders_daily_number_uniq on public.orders (venue_id, order_day, daily_number);
create index orders_venue_status_idx on public.orders (venue_id, status);
create index orders_venue_created_idx on public.orders (venue_id, created_at desc);
create index orders_table_id_idx on public.orders (table_id);
create index orders_device_token_idx on public.orders (device_token);
create index orders_accepted_by_idx on public.orders (accepted_by);
create index orders_served_by_idx on public.orders (served_by);

-- Dnevni redni broj po lokalu (dan u Europe/Podgorica); dodjeljuje baza.
create function public.orders_before_insert() returns trigger
language plpgsql set search_path = public as $$
begin
  new.order_day := (new.created_at at time zone 'Europe/Podgorica')::date;
  perform pg_advisory_xact_lock(hashtext(new.venue_id::text || new.order_day::text));
  select coalesce(max(daily_number), 0) + 1 into new.daily_number
    from public.orders where venue_id = new.venue_id and order_day = new.order_day;
  return new;
end $$;
create trigger orders_before_insert_trg before insert on public.orders
  for each row execute function public.orders_before_insert();

-- Snimak imena zaposlenog da istorija preživi brisanje naloga.
create function public.orders_snapshot_staff_names() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.accepted_by is not null and new.accepted_by_name is null then
    select left(coalesce(display_name, username::text), 80) into new.accepted_by_name
      from public.profiles where id = new.accepted_by;
  end if;
  if new.served_by is not null and new.served_by_name is null then
    select left(coalesce(display_name, username::text), 80) into new.served_by_name
      from public.profiles where id = new.served_by;
  end if;
  return new;
end $$;
create trigger orders_snapshot_staff_names_trg before insert or update on public.orders
  for each row execute function public.orders_snapshot_staff_names();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  name_snapshot text not null check (char_length(btrim(name_snapshot)) between 1 and 120),
  price_snapshot numeric(10, 2) not null check (price_snapshot > 0),
  quantity integer not null check (quantity between 1 and 20),
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_product_id_idx on public.order_items (product_id);

create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  table_id uuid not null,
  device_token text not null check (char_length(device_token) between 8 and 200),
  kind public.service_request_kind not null,
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_by_name text check (resolved_by_name is null or char_length(resolved_by_name) <= 80),
  created_at timestamptz not null default now(),
  constraint service_requests_table_fk foreign key (table_id, venue_id)
    references public.tables (id, venue_id) on delete cascade
);
create index service_requests_venue_open_idx on public.service_requests (venue_id, created_at desc) where resolved_at is null;
create index service_requests_table_id_idx on public.service_requests (table_id);
create index service_requests_device_idx on public.service_requests (device_token, kind, created_at desc);
create index service_requests_resolved_by_idx on public.service_requests (resolved_by);

create index tables_venue_id_idx on public.tables (venue_id);

alter table public.tables enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.service_requests enable row level security;

revoke all on public.tables, public.orders, public.order_items, public.service_requests from anon;
grant select, insert, update, delete on public.tables, public.orders, public.order_items, public.service_requests
  to service_role, authenticated;
