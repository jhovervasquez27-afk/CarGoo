-- ====================================================================
-- CARGOO - GESTIÓN DE FOTOGRAFÍAS DE TRANSPORTISTAS Y VEHÍCULOS
-- ====================================================================

-- 1. Ampliar public.usuarios con ruta de avatar y fecha de actualización
alter table public.usuarios
  add column if not exists avatar_path text,
  add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;

-- Permitir al usuario autenticado actualizar exclusivamente su propio avatar_path y updated_at
grant update (avatar_path, updated_at) on table public.usuarios to authenticated;

drop policy if exists "Los usuarios pueden actualizar su propio avatar" on public.usuarios;
create policy "Los usuarios pueden actualizar su propio avatar"
  on public.usuarios
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. Crear tabla public.vehiculo_fotos para la galería de cada vehículo
create table if not exists public.vehiculo_fotos (
  id uuid primary key default gen_random_uuid(),
  vehiculo_id uuid not null references public.vehiculos(id) on delete cascade,
  transportista_id uuid not null references public.transportistas(id) on delete cascade,
  storage_path text not null unique,
  file_name text,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size integer not null check (file_size > 0 and file_size <= 5242880),
  sort_order integer not null default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_vehiculo_fotos_vehiculo_id on public.vehiculo_fotos(vehiculo_id);
create index if not exists idx_vehiculo_fotos_transportista_id on public.vehiculo_fotos(transportista_id);

-- 3. Habilitar RLS y configurar privilegios en public.vehiculo_fotos
alter table public.vehiculo_fotos enable row level security;

revoke all on table public.vehiculo_fotos from anon, public;
grant select, insert, update, delete on table public.vehiculo_fotos to authenticated;

drop policy if exists "Transportistas pueden ver fotos de su vehiculo" on public.vehiculo_fotos;
create policy "Transportistas pueden ver fotos de su vehiculo"
  on public.vehiculo_fotos
  for select
  to authenticated
  using (auth.uid() = transportista_id);

drop policy if exists "Transportistas pueden agregar fotos a su vehiculo" on public.vehiculo_fotos;
create policy "Transportistas pueden agregar fotos a su vehiculo"
  on public.vehiculo_fotos
  for insert
  to authenticated
  with check (
    auth.uid() = transportista_id
    and public.is_transportista()
    and exists (
      select 1 from public.vehiculos v
      where v.id = vehiculo_id
        and v.transportista_id = auth.uid()
    )
  );

drop policy if exists "Transportistas pueden actualizar fotos de su vehiculo" on public.vehiculo_fotos;
create policy "Transportistas pueden actualizar fotos de su vehiculo"
  on public.vehiculo_fotos
  for update
  to authenticated
  using (auth.uid() = transportista_id and public.is_transportista())
  with check (
    auth.uid() = transportista_id
    and public.is_transportista()
    and exists (
      select 1 from public.vehiculos v
      where v.id = vehiculo_id
        and v.transportista_id = auth.uid()
    )
  );

drop policy if exists "Transportistas pueden eliminar fotos de su vehiculo" on public.vehiculo_fotos;
create policy "Transportistas pueden eliminar fotos de su vehiculo"
  on public.vehiculo_fotos
  for delete
  to authenticated
  using (auth.uid() = transportista_id and public.is_transportista());

-- 4. Crear buckets en Supabase Storage (límite 5 MB, formatos JPG/JPEG/PNG/WEBP)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vehicle-photos',
  'vehicle-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 5. Políticas RLS en storage.objects para bucket 'avatars'
drop policy if exists "Lectura publica de avatars" on storage.objects;
create policy "Lectura publica de avatars"
  on storage.objects
  for select
  to public
  using (bucket_id = 'avatars');

drop policy if exists "Usuarios suben su propio avatar" on storage.objects;
create policy "Usuarios suben su propio avatar"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Usuarios actualizan su propio avatar" on storage.objects;
create policy "Usuarios actualizan su propio avatar"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Usuarios eliminan su propio avatar" on storage.objects;
create policy "Usuarios eliminan su propio avatar"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 6. Políticas RLS en storage.objects para bucket 'vehicle-photos'
drop policy if exists "Lectura publica de fotos de vehiculos" on storage.objects;
create policy "Lectura publica de fotos de vehiculos"
  on storage.objects
  for select
  to public
  using (bucket_id = 'vehicle-photos');

drop policy if exists "Transportistas suben fotos de su vehiculo" on storage.objects;
create policy "Transportistas suben fotos de su vehiculo"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'vehicle-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_transportista()
  );

drop policy if exists "Transportistas actualizan fotos de su vehiculo" on storage.objects;
create policy "Transportistas actualizan fotos de su vehiculo"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'vehicle-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_transportista()
  )
  with check (
    bucket_id = 'vehicle-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_transportista()
  );

drop policy if exists "Transportistas eliminan fotos de su vehiculo" on storage.objects;
create policy "Transportistas eliminan fotos de su vehiculo"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'vehicle-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_transportista()
  );
