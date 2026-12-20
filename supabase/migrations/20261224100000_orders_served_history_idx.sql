-- F060: istorija posluženih (AS-137) čita po lokalu, najnovije posluženo prvo, sa stabilnim ključem (served_at, id).
create index if not exists orders_venue_served_idx on public.orders (venue_id, served_at desc, id desc) where status = 'served';
