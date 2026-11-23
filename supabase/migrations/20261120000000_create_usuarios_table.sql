-- ====================================================================
-- CARGOO - RELEASE 1 (HU-01): ESQUEMA DEFENSIVO DE USUARIOS
-- Migración inicial para entorno local
-- ====================================================================

-- 1. Crear tabla de perfiles de usuario
create table if not exists public.usuarios (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  phone text,
  role text not null check (role in ('cliente', 'transportista')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Habilitar Seguridad a Nivel de Fila (RLS)
alter table public.usuarios enable row level security;

-- 3. Restricción estricta de privilegios: Solo SELECT para authenticated
revoke all on table public.usuarios from anon, public;
revoke insert, update, delete on table public.usuarios from authenticated;
grant select on table public.usuarios to authenticated;

-- 4. Limpiar políticas existentes
drop policy if exists "Los usuarios solo pueden consultar su propio perfil" on public.usuarios;

-- 5. ÚNICA POLÍTICA RLS PERMITIDA: Cada usuario consulta exclusivamente su propio perfil
create policy "Los usuarios solo pueden consultar su propio perfil"
  on public.usuarios
  for select
  to authenticated
  using (auth.uid() = id);

-- 6. Función trigger con SECURITY DEFINER y search_path seguro
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_role text;
begin
  -- Extraer rol o asignar 'cliente' por defecto
  user_role := coalesce(new.raw_user_meta_data->>'role', 'cliente');
  
  -- Validación defensiva: Solo se admiten 'cliente' y 'transportista'
  if user_role not in ('cliente', 'transportista') then
    user_role := 'cliente';
  end if;

  -- Inserción directa con privilegios de definer
  insert into public.usuarios (id, email, full_name, phone, role, created_at)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.raw_user_meta_data->>'phone',
    user_role,
    timezone('utc'::text, now())
  );
  
  return new;
end;
$$;

-- 7. Trigger asociado al evento de creación en auth.users
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
