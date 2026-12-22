-- Banda SAIS: armazenamento online da foto da página Sobre.
-- Execute este script no Supabase > SQL Editor > New query > Run.
begin;

create table if not exists public.band_settings (
  id integer primary key default 1 check (id = 1),
  photo_url text
);
grant select, insert, update on public.band_settings to anon, authenticated;
drop policy if exists band_settings_public_read on public.band_settings;
create policy band_settings_public_read on public.band_settings for select to anon, authenticated using (true);
drop policy if exists band_settings_public_write on public.band_settings;
create policy band_settings_public_write on public.band_settings for all to anon, authenticated using (true) with check (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sais-assets', 'sais-assets', true, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 10485760, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists sais_assets_public_read on storage.objects;
create policy sais_assets_public_read on storage.objects for select to anon, authenticated using (bucket_id = 'sais-assets');
drop policy if exists sais_assets_public_upload on storage.objects;
create policy sais_assets_public_upload on storage.objects for insert to anon, authenticated with check (bucket_id = 'sais-assets');
drop policy if exists sais_assets_public_update on storage.objects;
create policy sais_assets_public_update on storage.objects for update to anon, authenticated using (bucket_id = 'sais-assets') with check (bucket_id = 'sais-assets');

commit;
