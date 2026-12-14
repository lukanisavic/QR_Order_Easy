-- F136 (AS-086, AS-085): tables.token se ne mijenja poslije kreiranja (stampani QR kod mora vazeti zauvijek).
-- Izmjenu blokira trigger za svaku prijavljenu ulogu (vlasnik, osoblje, superadmin); dozvoljena je samo
-- servisnoj ulozi / direktnoj vezi (auth.uid() is null). Postojeci redovi (64-hex) se NE diraju.
create function public.tables_token_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.token is distinct from old.token and auth.uid() is not null then
    raise exception 'Token stola se ne moze mijenjati' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.tables_token_guard() from public, anon, authenticated;
create trigger tables_token_guard_trg before update on public.tables
  for each row execute function public.tables_token_guard();

-- Podrazumijevani token usklađen sa aplikacijom: 22 znaka base62 (CSPRNG, odbacivanje pristrasnih bajtova).
-- Aplikacija i dalje sama salje token; ovo vazi samo za redove ubacene bez tokena. Stari 64-hex tokeni ostaju validni.
create function private.new_table_token() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  out text := '';
  bytes bytea;
  b int;
begin
  while char_length(out) < 22 loop
    bytes := extensions.gen_random_bytes(32);
    for i in 0..31 loop
      b := get_byte(bytes, i);
      if b < 248 and char_length(out) < 22 then
        out := out || substr(alphabet, (b % 62) + 1, 1);
      end if;
    end loop;
  end loop;
  return out;
end $$;
alter table public.tables alter column token set default private.new_table_token();
