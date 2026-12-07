-- ====================================================================
-- CARGOO - FOTO DE CARGA, FOTOS DEL VEHICULO ASIGNADO Y OPERATIVIDAD
-- Se aplica despues de 20261205000001_disponibilidad_transportistas_espera.sql
-- ====================================================================

-- ====================================================================
-- 1. OPERATIVIDAD POR VEHICULO Y FOTO DE CARGA EN SOLICITUDES
-- ====================================================================
alter table public.vehiculos
  add column if not exists operativo boolean not null default true;

alter table public.solicitudes
  add column if not exists foto_carga_path text,
  add column if not exists vehiculo_id uuid references public.vehiculos(id) on delete set null;

create index if not exists idx_solicitudes_vehiculo_id
  on public.solicitudes(vehiculo_id);

-- ====================================================================
-- 2. VISIBILIDAD DE VEHICULOS Y SUS FOTOS PARA CLIENTES
-- ====================================================================
create or replace function public.puede_ver_vehiculo(p_vehiculo_id uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.vehiculos v
    where v.id = p_vehiculo_id
      and (
        v.transportista_id = auth.uid()
        or exists (
          select 1
          from public.solicitudes s
          where s.vehiculo_id = v.id
            and (s.cliente_id = auth.uid() or s.transportista_id = auth.uid())
        )
        or (
          auth.uid() is not null
          and exists (
            select 1
            from public.transportistas t
            where t.id = v.transportista_id
              and t.is_habilitado = true
              and t.disponible = true
              and (t.disponible_hasta is null or t.disponible_hasta > now())
          )
        )
      )
  );
$$;

revoke all on function public.puede_ver_vehiculo(uuid) from public, anon;
grant execute on function public.puede_ver_vehiculo(uuid) to authenticated;

drop policy if exists "Ver vehiculos disponibles o asignados" on public.vehiculos;
create policy "Ver vehiculos disponibles o asignados"
  on public.vehiculos
  for select
  to authenticated
  using (public.puede_ver_vehiculo(id));

drop policy if exists "Ver fotos de vehiculos disponibles o asignados" on public.vehiculo_fotos;
create policy "Ver fotos de vehiculos disponibles o asignados"
  on public.vehiculo_fotos
  for select
  to authenticated
  using (public.puede_ver_vehiculo(vehiculo_id));

-- ====================================================================
-- 3. RPC: LISTAR TRANSPORTISTAS DISPONIBLES CON VEHICULO, AVATAR,
--    CALIFICACIONES Y FOTOS DEL VEHICULO
-- ====================================================================
drop function if exists public.transportistas_disponibles();

create or replace function public.transportistas_disponibles()
returns table (
  transportista_id uuid,
  full_name text,
  avatar_path text,
  vehiculo_id uuid,
  categoria text,
  placa text,
  marca text,
  modelo text,
  capacidad_kg integer,
  disponible_hasta timestamp with time zone,
  promedio_calificacion numeric,
  total_calificaciones bigint,
  foto_paths text[]
)
language sql
security definer
set search_path = ''
stable
as $$
  select
    q.transportista_id,
    q.full_name,
    q.avatar_path,
    q.vehiculo_id,
    q.categoria,
    q.placa,
    q.marca,
    q.modelo,
    q.capacidad_kg,
    q.disponible_hasta,
    q.promedio_calificacion,
    q.total_calificaciones,
    q.foto_paths
  from (
    select distinct on (u.id, v.categoria)
      u.id as transportista_id,
      u.full_name,
      u.avatar_path,
      v.id as vehiculo_id,
      v.categoria,
      v.placa,
      v.marca,
      v.modelo,
      v.capacidad_kg,
      t.disponible_hasta,
      coalesce(
        (
          select round(avg(c.estrellas)::numeric, 1)
          from public.calificaciones c
          where c.transportista_id = t.id
        ),
        0
      ) as promedio_calificacion,
      (
        select count(*)
        from public.calificaciones c
        where c.transportista_id = t.id
      ) as total_calificaciones,
      coalesce(
        (
          select array_agg(vf.storage_path order by vf.sort_order, vf.created_at)
          from public.vehiculo_fotos vf
          where vf.vehiculo_id = v.id
        ),
        '{}'::text[]
      ) as foto_paths
    from public.usuarios u
    join public.transportistas t on t.id = u.id
    join public.vehiculos v on v.transportista_id = t.id
    where u.role = 'transportista'
      and t.is_habilitado = true
      and t.disponible = true
      and (t.disponible_hasta is null or t.disponible_hasta > now())
      and v.operativo = true
    order by u.id, v.categoria, v.created_at asc
  ) q
  order by q.full_name, q.categoria;
$$;

revoke all on function public.transportistas_disponibles() from public, anon;
grant execute on function public.transportistas_disponibles() to authenticated;

-- ====================================================================
-- 4. RPC: OBTENER VEHICULO ASIGNADO Y SUS FOTOS PARA EL CLIENTE
-- ====================================================================
create or replace function public.obtener_vehiculo_asignado(p_solicitud_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_solicitud public.solicitudes%rowtype;
  v_vehiculo public.vehiculos%rowtype;
  v_nombre text;
  v_avatar text;
  v_fotos text[];
begin
  if auth.uid() is null then
    raise exception 'Usuario no autenticado';
  end if;

  select *
  into v_solicitud
  from public.solicitudes
  where id = p_solicitud_id;

  if not found then
    raise exception 'Solicitud no encontrada';
  end if;

  if auth.uid() is distinct from v_solicitud.cliente_id
     and auth.uid() is distinct from v_solicitud.transportista_id then
    raise exception 'No tienes acceso a este servicio';
  end if;

  if v_solicitud.vehiculo_id is null then
    return null;
  end if;

  select *
  into v_vehiculo
  from public.vehiculos
  where id = v_solicitud.vehiculo_id;

  if not found then
    return null;
  end if;

  select u.full_name, u.avatar_path
  into v_nombre, v_avatar
  from public.usuarios u
  where u.id = v_vehiculo.transportista_id;

  select coalesce(
    array_agg(vf.storage_path order by vf.sort_order, vf.created_at),
    '{}'::text[]
  )
  into v_fotos
  from public.vehiculo_fotos vf
  where vf.vehiculo_id = v_vehiculo.id;

  return jsonb_build_object(
    'vehiculo_id', v_vehiculo.id,
    'categoria', v_vehiculo.categoria,
    'placa', v_vehiculo.placa,
    'marca', v_vehiculo.marca,
    'modelo', v_vehiculo.modelo,
    'capacidad_kg', v_vehiculo.capacidad_kg,
    'transportista_nombre', v_nombre,
    'avatar_path', v_avatar,
    'foto_paths', v_fotos
  );
end;
$$;

revoke all on function public.obtener_vehiculo_asignado(uuid) from public, anon;
grant execute on function public.obtener_vehiculo_asignado(uuid) to authenticated;

-- ====================================================================
-- 5. PUBLICAR SOLICITUD CON FOTO DE CARGA
-- ====================================================================
drop function if exists public.confirmar_y_publicar_solicitud(
  text, text, boolean, text, text, numeric, date, time, numeric, uuid[], integer
);

create or replace function public.confirmar_y_publicar_solicitud(
  p_categoria_vehiculo text,
  p_descripcion_carga text,
  p_requiere_ayudantes boolean,
  p_origen_texto text,
  p_destino_texto text,
  p_distancia_km numeric,
  p_fecha_servicio date,
  p_hora_salida time,
  p_precio_total numeric,
  p_transportista_ids uuid[] default null,
  p_minutos_espera integer default 30,
  p_foto_carga_path text default null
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
  v_ids uuid[];
  v_minutos integer := coalesce(p_minutos_espera, 30);
begin
  if v_cliente_id is null then
    raise exception 'Usuario no autenticado';
  end if;

  if v_minutos < 30 then
    raise exception 'El tiempo minimo de espera es de 30 minutos';
  end if;

  if v_minutos > 1440 then
    raise exception 'El tiempo maximo de espera es de 24 horas';
  end if;

  if p_foto_carga_path is not null
     and p_foto_carga_path not like (v_cliente_id::text || '/%') then
    raise exception 'La foto de la carga no pertenece al usuario autenticado';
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
    raise exception 'Saldo insuficiente (requieres S/ % para el deposito del 15%%). Recarga tu billetera primero.', v_deposito;
  end if;

  -- Filtrar la seleccion a transportistas habilitados con vehiculo operativo compatible.
  if p_transportista_ids is not null and coalesce(array_length(p_transportista_ids, 1), 0) > 0 then
    select array_agg(distinct t.id)
    into v_ids
    from public.transportistas t
    where t.id = any(p_transportista_ids)
      and t.is_habilitado = true
      and exists (
        select 1
        from public.vehiculos v
        where v.transportista_id = t.id
          and v.categoria = p_categoria_vehiculo
          and v.operativo = true
      );

    if v_ids is null or coalesce(array_length(v_ids, 1), 0) = 0 then
      raise exception 'Ninguno de los transportistas seleccionados esta habilitado para esta categoria';
    end if;
  end if;

  update public.usuarios
  set saldo_disponible = saldo_disponible - v_deposito,
      saldo_retenido = saldo_retenido + v_deposito
  where id = v_cliente_id;

  insert into public.solicitudes (
    cliente_id, categoria_vehiculo, descripcion_carga, requiere_ayudantes,
    origen_texto, destino_texto, distancia_km, fecha_servicio, hora_salida,
    precio_total, deposito_cliente, estado, transportistas_permitidos,
    expira_at, publicada_at, foto_carga_path
  )
  values (
    v_cliente_id, p_categoria_vehiculo, p_descripcion_carga, coalesce(p_requiere_ayudantes, false),
    p_origen_texto, p_destino_texto, p_distancia_km, p_fecha_servicio, p_hora_salida,
    round(p_precio_total, 2), v_deposito, 'Pendiente', v_ids,
    now() + make_interval(mins => v_minutos), now(),
    nullif(trim(coalesce(p_foto_carga_path, '')), '')
  )
  returning id into v_solicitud_id;

  return v_solicitud_id;
end;
$$;

revoke all on function public.confirmar_y_publicar_solicitud(
  text, text, boolean, text, text, numeric, date, time, numeric, uuid[], integer, text
) from public, anon;
grant execute on function public.confirmar_y_publicar_solicitud(
  text, text, boolean, text, text, numeric, date, time, numeric, uuid[], integer, text
) to authenticated;

-- ====================================================================
-- 6. ACEPTAR SOLICITUD ASIGNANDO UNA UNIDAD OPERATIVA COMPATIBLE
-- ====================================================================
create or replace function public.aceptar_solicitud_transportista(p_solicitud_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_transportista_id uuid := auth.uid();
  v_habilitado boolean;
  v_vehiculo_id uuid;
  v_categoria_vehiculo text;
  v_solicitud record;
  v_garantia numeric;
  v_saldo numeric;
  v_cliente record;
begin
  if v_transportista_id is null then
    raise exception 'Usuario no autenticado';
  end if;

  select t.is_habilitado
  into v_habilitado
  from public.transportistas t
  where t.id = v_transportista_id;

  if not found or v_habilitado is distinct from true then
    raise exception 'Debes registrar un vehiculo valido para estar habilitado antes de aceptar viajes';
  end if;

  select *
  into v_solicitud
  from public.solicitudes
  where id = p_solicitud_id and estado = 'Pendiente'
  for update;

  if not found then
    raise exception 'Esta solicitud ya fue tomada por otro transportista o ya no esta disponible';
  end if;

  if v_solicitud.expira_at is not null and v_solicitud.expira_at <= now() then
    raise exception 'El tiempo de espera para aceptar esta solicitud ha vencido';
  end if;

  if v_solicitud.transportistas_permitidos is not null
     and not (v_transportista_id = any(v_solicitud.transportistas_permitidos)) then
    raise exception 'El cliente no habilito tu perfil para esta solicitud';
  end if;

  select v.id, v.categoria
  into v_vehiculo_id, v_categoria_vehiculo
  from public.vehiculos v
  where v.transportista_id = v_transportista_id
    and v.operativo = true
    and v.categoria = v_solicitud.categoria_vehiculo
  order by v.created_at asc
  limit 1;

  if v_vehiculo_id is null then
    raise exception 'No tienes una unidad operativa compatible con esta solicitud. Activa una unidad de tipo % en Mis vehiculos.', v_solicitud.categoria_vehiculo;
  end if;

  v_garantia := round(v_solicitud.precio_total * 0.25, 2);

  select saldo_disponible
  into v_saldo
  from public.usuarios
  where id = v_transportista_id
  for update;

  if v_saldo < v_garantia then
    raise exception 'Saldo insuficiente (requieres S/ % para la garantia del 25%%). Recarga tu billetera.', v_garantia;
  end if;

  update public.usuarios
  set saldo_disponible = saldo_disponible - v_garantia,
      saldo_retenido = saldo_retenido + v_garantia
  where id = v_transportista_id;

  update public.solicitudes
  set transportista_id = v_transportista_id,
      vehiculo_id = v_vehiculo_id,
      garantia_transportista = v_garantia,
      estado = 'Asignado',
      updated_at = now()
  where id = p_solicitud_id and estado = 'Pendiente';

  select full_name, phone, email
  into v_cliente
  from public.usuarios
  where id = v_solicitud.cliente_id;

  return jsonb_build_object(
    'solicitud_id', p_solicitud_id,
    'estado', 'Asignado',
    'vehiculo_id', v_vehiculo_id,
    'garantia_retenida', v_garantia,
    'cliente', jsonb_build_object(
      'full_name', v_cliente.full_name,
      'phone', v_cliente.phone,
      'email', v_cliente.email
    )
  );
end;
$$;

revoke all on function public.aceptar_solicitud_transportista(uuid) from public, anon;
grant execute on function public.aceptar_solicitud_transportista(uuid) to authenticated;

-- ====================================================================
-- 7. BUCKET DE FOTOS DE CARGA
-- ====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cargo-photos',
  'cargo-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Lectura publica de fotos de carga" on storage.objects;
create policy "Lectura publica de fotos de carga"
  on storage.objects
  for select
  to public
  using (bucket_id = 'cargo-photos');

drop policy if exists "Clientes suben fotos de su carga" on storage.objects;
create policy "Clientes suben fotos de su carga"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'cargo-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Clientes actualizan fotos de su carga" on storage.objects;
create policy "Clientes actualizan fotos de su carga"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'cargo-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'cargo-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Clientes eliminan fotos de su carga" on storage.objects;
create policy "Clientes eliminan fotos de su carga"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'cargo-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
