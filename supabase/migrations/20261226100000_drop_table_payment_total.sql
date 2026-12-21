-- F164 (AS-190): odluka korisnika: osoblje kuca račune ručno, aplikacija ne računa iznos stola.
-- Uklanja funkciju koju je dodao F098 (20261225100000_table_payment_total.sql, ta migracija ostaje netaknuta).
drop function if exists public.table_payment_total(uuid);
