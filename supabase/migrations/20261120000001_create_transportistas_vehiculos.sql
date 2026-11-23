-- ====================================================================
-- CARGOO - RELEASE 1: HU-02 (PERFIL Y VEHÍCULO DEL TRANSPORTISTA)
-- ====================================================================

-- 1. Función de apoyo para verificar rol transportista
create or replace function public.is_transportista()
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.usuarios
    where id = auth.uid() and role = 'transportista'
  );
$$;

-- 2. Tabla public.transportistas (Datos exclusivos del conductor)
create table if not exists public.transportistas (
  id uuid primary key references public.usuarios(id) on delete cascade,
  licencia text not null unique,
  is_habilitado boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Tabla public.vehiculos (Características del vehículo asociado)
create table if not exists public.vehiculos (
  id uuid primary key default gen_random_uuid(),
  transportista_id uuid not null unique references public.transportistas(id) on delete cascade,
  categoria text not null check (categoria in ('moto', 'auto', 'camioneta', 'camion_pequeno', 'camion_grande')),
  placa text not null unique,
  marca text not null,
  modelo text not null,
  capacidad_kg integer not null check (capacidad_kg > 0),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. Habilitar Seguridad RLS
alter table public.transportistas enable row level security;
alter table public.vehiculos enable row level security;

-- 5. Configurar privilegios
revoke all on table public.transportistas from anon, public;
revoke all on table public.vehiculos from anon, public;

grant select, insert, update on table public.transportistas to authenticated;
grant select, insert, update on table public.vehiculos to authenticated;

-- 6. Políticas RLS para public.transportistas
drop policy if exists "Transportistas pueden ver su propio registro" on public.transportistas;
create policy "Transportistas pueden ver su propio registro"
  on public.transportistas
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Transportistas pueden insertar su registro" on public.transportistas;
create policy "Transportistas pueden insertar su registro"
  on public.transportistas
  for insert
  to authenticated
  with check (auth.uid() = id and public.is_transportista());

drop policy if exists "Transportistas pueden actualizar su registro" on public.transportistas;
create policy "Transportistas pueden actualizar su registro"
  on public.transportistas
  for update
  to authenticated
  using (auth.uid() = id and public.is_transportista())
  with check (auth.uid() = id and public.is_transportista());

-- 7. Políticas RLS para public.vehiculos
drop policy if exists "Transportistas pueden ver su propio vehiculo" on public.vehiculos;
create policy "Transportistas pueden ver su propio vehiculo"
  on public.vehiculos
  for select
  to authenticated
  using (auth.uid() = transportista_id);

drop policy if exists "Transportistas pueden registrar su vehiculo" on public.vehiculos;
create policy "Transportistas pueden registrar su vehiculo"
  on public.vehiculos
  for insert
  to authenticated
  with check (auth.uid() = transportista_id and public.is_transportista());

drop policy if exists "Transportistas pueden actualizar su vehiculo" on public.vehiculos;
create policy "Transportistas pueden actualizar su vehiculo"
  on public.vehiculos
  for update
  to authenticated
  using (auth.uid() = transportista_id and public.is_transportista())
  with check (auth.uid() = transportista_id and public.is_transportista());

-- 8. Trigger de sincronización de estado habilitado
-- is_habilitado solo es true cuando existe un vehículo registrado con placa válida
create or replace function public.sync_transportista_habilitado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or tg_op = 'UPDATE' then
    update public.transportistas
    set is_habilitado = (new.placa is not null and length(trim(new.placa)) >= 6),
        updated_at = timezone('utc'::text, now())
    where id = new.transportista_id;
  elsif tg_op = 'DELETE' then
    update public.transportistas
    set is_habilitado = false,
        updated_at = timezone('utc'::text, now())
    where id = old.transportista_id;
  end if;
  return new;
end;
$$;

drop trigger if exists tr_sync_transportista_habilitado on public.vehiculos;
create trigger tr_sync_transportista_habilitado
  after insert or update or delete on public.vehiculos
  for each row execute procedure public.sync_transportista_habilitado();

-- 9. Trigger de validación de integridad para transportistas
-- Asegura que is_habilitado nunca sea true si el transportista no cuenta con vehículo registrado
create or replace function public.check_transportista_habilitado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_habilitado = true then
    if not exists (
      select 1 from public.vehiculos
      where transportista_id = new.id
        and placa is not null
        and length(trim(placa)) >= 6
    ) then
      new.is_habilitado := false;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tr_check_transportista_habilitado on public.transportistas;
create trigger tr_check_transportista_habilitado
  before insert or update on public.transportistas
  for each row execute procedure public.check_transportista_habilitado();
