-- ====================================================================
-- CARGOO - RELEASE 2 (HU-06, HU-07, HU-08): BILLETERA Y SOLICITUDES
-- Migración transaccional con seguridad defensiva y concurrencia
-- ====================================================================

-- 1. Agregar columnas de billetera a public.usuarios (HU-06)
alter table public.usuarios
  add column if not exists saldo_disponible numeric(10,2) not null default 0 check (saldo_disponible >= 0),
  add column if not exists saldo_retenido numeric(10,2) not null default 0 check (saldo_retenido >= 0);

-- 2. Crear tabla public.solicitudes (HU-07 y HU-08)
create table if not exists public.solicitudes (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.usuarios(id) on delete cascade,
  transportista_id uuid references public.transportistas(id) on delete set null,
  categoria_vehiculo text not null check (categoria_vehiculo in ('moto', 'auto', 'camioneta', 'camion_pequeno', 'camion_grande')),
  descripcion_carga text not null,
  requiere_ayudantes boolean not null default false,
  origen_texto text not null,
  destino_texto text not null,
  distancia_km numeric(10,2) not null check (distancia_km > 0),
  fecha_servicio date not null,
  hora_salida time not null,
  precio_total numeric(10,2) not null check (precio_total > 0),
  deposito_cliente numeric(10,2) not null check (deposito_cliente >= 0),
  garantia_transportista numeric(10,2) not null default 0 check (garantia_transportista >= 0),
  estado text not null default 'Pendiente' check (estado in ('Pendiente', 'Asignado', 'Completado', 'Cancelado')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Habilitar RLS y restringir permisos directos (todo cambio pasa por RPC)
alter table public.solicitudes enable row level security;

revoke all on table public.solicitudes from anon, public;
revoke insert, update, delete on table public.solicitudes from authenticated;
grant select on table public.solicitudes to authenticated;

-- 4. Políticas RLS para public.solicitudes
drop policy if exists "Clientes ven sus propias solicitudes" on public.solicitudes;
create policy "Clientes ven sus propias solicitudes"
  on public.solicitudes
  for select
  to authenticated
  using (auth.uid() = cliente_id);

drop policy if exists "Transportistas habilitados ven solicitudes compatibles o asignadas" on public.solicitudes;
create policy "Transportistas habilitados ven solicitudes compatibles o asignadas"
  on public.solicitudes
  for select
  to authenticated
  using (
    public.is_transportista() and (
      transportista_id = auth.uid()
      or (
        estado = 'Pendiente'
        and exists (
          select 1
          from public.transportistas t
          join public.vehiculos v on v.transportista_id = t.id
          where t.id = auth.uid()
            and t.is_habilitado = true
            and v.categoria = solicitudes.categoria_vehiculo
        )
      )
    )
  );

-- 5. Política adicional en public.usuarios para cruce de contacto al asignar (HU-08)
drop policy if exists "Transportista asignado puede ver datos de contacto del cliente" on public.usuarios;
create policy "Transportista asignado puede ver datos de contacto del cliente"
  on public.usuarios
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.solicitudes s
      where s.cliente_id = usuarios.id
        and s.transportista_id = auth.uid()
        and s.estado in ('Asignado', 'Completado')
    )
  );

-- 6. Habilitar Realtime para que el panel del transportista se actualice al instante
alter publication supabase_realtime add table public.solicitudes;

-- ====================================================================
-- FUNCIONES RPC ATÓMICAS (SECURITY DEFINER)
-- ====================================================================

-- RPC 1 (HU-06): Recargar saldo virtual simulado del usuario autenticado
create or replace function public.recargar_billetera(p_monto numeric)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_nuevo_saldo numeric;
begin
  if v_user_id is null then
    raise exception 'Usuario no autenticado';
  end if;

  if p_monto is null or p_monto <= 0 then
    raise exception 'El monto de recarga debe ser mayor a S/ 0.00';
  end if;

  update public.usuarios
  set saldo_disponible = saldo_disponible + round(p_monto, 2)
  where id = v_user_id
  returning saldo_disponible into v_nuevo_saldo;

  if not found then
    raise exception 'Perfil de usuario no encontrado';
  end if;

  return v_nuevo_saldo;
end;
$$;

-- RPC 2 (HU-07): Confirmar cotización, retener 15% al cliente y publicar solicitud
create or replace function public.confirmar_y_publicar_solicitud(
  p_categoria_vehiculo text,
  p_descripcion_carga text,
  p_requiere_ayudantes boolean,
  p_origen_texto text,
  p_destino_texto text,
  p_distancia_km numeric,
  p_fecha_servicio date,
  p_hora_salida time,
  p_precio_total numeric
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cliente_id uuid := auth.uid();
  v_role text;
  v_saldo numeric;
  v_deposito numeric := round(p_precio_total * 0.15, 2);
  v_solicitud_id uuid;
begin
  if v_cliente_id is null then
    raise exception 'Usuario no autenticado';
  end if;

  select role, saldo_disponible
  into v_role, v_saldo
  from public.usuarios
  where id = v_cliente_id
  for update;

  if v_role is distinct from 'cliente' then
    raise exception 'Solo los usuarios con rol cliente pueden publicar solicitudes';
  end if;

  if v_saldo < v_deposito then
    raise exception 'Saldo insuficiente (requieres S/ % para el depósito del 15%%). Recarga tu billetera primero.', v_deposito;
  end if;

  -- Mover 15% de disponible a retenido
  update public.usuarios
  set saldo_disponible = saldo_disponible - v_deposito,
      saldo_retenido = saldo_retenido + v_deposito
  where id = v_cliente_id;

  -- Crear solicitud en estado Pendiente
  insert into public.solicitudes (
    cliente_id, categoria_vehiculo, descripcion_carga, requiere_ayudantes,
    origen_texto, destino_texto, distancia_km, fecha_servicio, hora_salida,
    precio_total, deposito_cliente, estado
  )
  values (
    v_cliente_id, p_categoria_vehiculo, p_descripcion_carga, coalesce(p_requiere_ayudantes, false),
    p_origen_texto, p_destino_texto, p_distancia_km, p_fecha_servicio, p_hora_salida,
    round(p_precio_total, 2), v_deposito, 'Pendiente'
  )
  returning id into v_solicitud_id;

  return v_solicitud_id;
end;
$$;

-- RPC 3 (HU-08): Aceptar solicitud con control de concurrencia y retención del 25%
create or replace function public.aceptar_solicitud_transportista(p_solicitud_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_transportista_id uuid := auth.uid();
  v_habilitado boolean;
  v_categoria_vehiculo text;
  v_solicitud record;
  v_garantia numeric;
  v_saldo numeric;
  v_cliente record;
begin
  if v_transportista_id is null then
    raise exception 'Usuario no autenticado';
  end if;

  -- Validar que el transportista esté habilitado y obtener su categoría de vehículo
  select t.is_habilitado, v.categoria
  into v_habilitado, v_categoria_vehiculo
  from public.transportistas t
  join public.vehiculos v on v.transportista_id = t.id
  where t.id = v_transportista_id;

  if not found or v_habilitado is distinct from true then
    raise exception 'Debes registrar un vehículo válido para estar habilitado antes de aceptar viajes';
  end if;

  -- Bloquear fila de solicitud si sigue Pendiente (evita doble asignación)
  select *
  into v_solicitud
  from public.solicitudes
  where id = p_solicitud_id and estado = 'Pendiente'
  for update;

  if not found then
    raise exception 'Esta solicitud ya fue tomada por otro transportista o ya no está disponible';
  end if;

  if v_solicitud.categoria_vehiculo is distinct from v_categoria_vehiculo then
    raise exception 'Esta solicitud requiere un vehículo de tipo %, incompatible con el tuyo', v_solicitud.categoria_vehiculo;
  end if;

  v_garantia := round(v_solicitud.precio_total * 0.25, 2);

  -- Bloquear saldo del transportista y validar cobertura del 25%
  select saldo_disponible
  into v_saldo
  from public.usuarios
  where id = v_transportista_id
  for update;

  if v_saldo < v_garantia then
    raise exception 'Saldo insuficiente (requieres S/ % para la garantía del 25%%). Recarga tu billetera.', v_garantia;
  end if;

  -- Retener 25% al transportista
  update public.usuarios
  set saldo_disponible = saldo_disponible - v_garantia,
      saldo_retenido = saldo_retenido + v_garantia
  where id = v_transportista_id;

  -- Asignar solicitud asegurando que sigue Pendiente
  update public.solicitudes
  set transportista_id = v_transportista_id,
      garantia_transportista = v_garantia,
      estado = 'Asignado',
      updated_at = timezone('utc'::text, now())
  where id = p_solicitud_id and estado = 'Pendiente';

  -- Obtener datos de contacto del cliente para mostrarlos al transportista
  select full_name, phone, email
  into v_cliente
  from public.usuarios
  where id = v_solicitud.cliente_id;

  return jsonb_build_object(
    'solicitud_id', p_solicitud_id,
    'estado', 'Asignado',
    'garantia_retenida', v_garantia,
    'cliente', jsonb_build_object(
      'full_name', v_cliente.full_name,
      'phone', v_cliente.phone,
      'email', v_cliente.email
    )
  );
end;
$$;

-- Permisos de ejecución para usuarios autenticados
grant execute on function public.recargar_billetera(numeric) to authenticated;
grant execute on function public.confirmar_y_publicar_solicitud(text, text, boolean, text, text, numeric, date, time, numeric) to authenticated;
grant execute on function public.aceptar_solicitud_transportista(uuid) to authenticated;