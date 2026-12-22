-- Mapas Vocais: acesso público sem login.
-- Este script NÃO apaga músicas nem tabelas. Ele só troca as permissões de edição.

begin;

drop policy if exists songs_only_owner_write on public.songs;
create policy songs_public_write
on public.songs
for all
to anon, authenticated
using (true)
with check (true);

drop policy if exists settings_only_owner_write on public.site_settings;
create policy settings_public_write
on public.site_settings
for all
to anon, authenticated
using (true)
with check (true);

-- O SQL inicial concedia escrita apenas a usuários autenticados.
-- Como este site não usa login, também precisamos liberar as operações
-- para o papel anon (visitantes públicos).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.songs to anon, authenticated;
grant select, insert, update, delete on public.site_settings to anon, authenticated;

commit;
