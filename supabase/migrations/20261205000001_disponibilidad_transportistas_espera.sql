-- ====================================================================
-- CARGOO - DISPONIBILIDAD DE TRANSPORTISTAS, VISIBILIDAD Y ESPERA
-- Incluye además la penalidad completa por cancelación para que este
-- archivo sea suficiente al aplicarlo sobre la base actual.
-- ====================================================================

-- ====================================================================
-- 1. DISPONIBILIDAD DEL TRANSPORTISTA
-- ====================================================================
alter table public.transportistas
  add column if not exists disponible boolean not null default false,
  add column if not exists disponible_hasta timestamp with time zone,
  add column if not exists disponibilidad_actualizada_at timestamp with time zone;

create index if not exists idx_transportistas_disponible
  on public.transportistas(disponible, disponible_hasta);

-- ====================================================================
-- 2. VISIBILIDAD Y LÍMITE DE ESPERA DE LAS SOLICITUDES
-- ====================================================================
alter table public.solicitudes
  add column if not exists transportistas_permitidos uuid[],
  add column if not exists expira_at timestamp with time zone,
  add column if not exists publicada_at timestamp with time zone default now();

create index if not exists idx_solicitudes_pendientes_expira
  on public.solicitudes(estado, expira_at);

create index if not exists idx_solicitudes_transportistas_permitidos
  on public.solicitudes using gin (transportistas_permitidos);

-- ====================================================================
-- 3. ACTUALIZAR RLS: SOLO TRANSPORTISTAS HABILITADOS, SELECCIONADOS
--    Y DENTRO DEL PLAZO PUEDEN VER SOLICITUDES PENDIENTES
-- ====================================================================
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
        and (expira_at is null or expira_at > now())
        and (
          transportistas_permitidos is null
          or auth.uid() = any(transportistas_permitidos)
        )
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

-- ====================================================================
-- 4. RPC: LISTAR TRANSPORTISTAS DISPONIBLES CON SU VEHÍCULO
-- ====================================================================
create or replace function public.transportistas_disponibles()
returns table (
  transportista_id uuid,
  full_name text,
  categoria text,
  marca text,
  modelo text,
  capacidad_kg integer,
  disponible_hasta timestamp with time zone,
  promedio_calificacion numeric,
  total_calificaciones bigint
)
language sql
security definer
set search_path = ''
stable
as $$
  select
    u.id as transportista_id,
    u.full_name,
    v.categoria,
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
    ) as total_calificaciones
  from public.usuarios u
  join public.transportistas t on t.id = u.id
  join public.vehiculos v on v.transportista_id = t.id
  where u.role = 'transportista'
    and t.is_habilitado = true
    and t.disponible = true
    and (t.disponible_hasta is null or t.disponible_hasta > now())
  order by u.full_name;
$$;

revoke all on function public.transportistas_disponibles() from public, anon;
grant execute on function public.transportistas_disponibles() to authenticated;

-- ====================================================================
-- 5. RPC: ACTIVAR / DESACTIVAR DISPONIBILIDAD (1 HORA MÁXIMO)
-- ====================================================================
create or replace function public.cambiar_disponibilidad_transportista(
  p_disponible boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_habilitado boolean;
  v_hasta timestamp with time zone;
begin
  if v_user_id is null then
    raise exception 'Usuario no autenticado';
  end if;

  select is_habilitado
  into v_habilitado
  from public.transportistas
  where id = v_user_id
  for update;

  if not found then
    raise exception 'Registro de transportista no encontrado';
  end if;

  if v_habilitado is distinct from true then
    raise exception 'Registra y valida tu vehículo antes de activar tu disponibilidad';
  end if;

  if coalesce(p_disponible, false) then
    v_hasta := now() + interval '1 hour';
  else
    v_hasta := null;
  end if;

  update public.transportistas
  set disponible = coalesce(p_disponible, false),
      disponible_hasta = v_hasta,
      disponibilidad_actualizada_at = now()
  where id = v_user_id;

  return jsonb_build_object(
    'disponible', coalesce(p_disponible, false),
    'disponible_hasta', v_hasta
  );
end;
$$;

revoke all on function public.cambiar_disponibilidad_transportista(boolean) from public, anon;
grant execute on function public.cambiar_disponibilidad_transportista(boolean) to authenticated;

-- ====================================================================
-- 6. RPC: EXPIRAR DISPONIBILIDAD AUTOMÁTICAMENTE
-- ====================================================================
create or replace function public.expirar_disponibilidad_transportistas()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.transportistas
  set disponible = false,
      disponible_hasta = null,
      disponibilidad_actualizada_at = now()
  where disponible = true
    and disponible_hasta is not null
    and disponible_hasta <= now();

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.expirar_disponibilidad_transportistas() from public, anon;
grant execute on function public.expirar_disponibilidad_transportistas() to authenticated;

-- ====================================================================
-- 7. RPC: CANCELAR SOLICITUDES SIN ACEPTACIÓN Y DEVOLVER EL ADELANTO
-- ====================================================================
create or replace function public.expirar_solicitudes_pendientes()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_solicitud record;
  v_count integer := 0;
begin
  for v_solicitud in
    select id, cliente_id, deposito_cliente
    from public.solicitudes
    where estado = 'Pendiente'
      and expira_at is not null
      and expira_at <= now()
    for update skip locked
  loop
    update public.usuarios
    set saldo_disponible = saldo_disponible + coalesce(v_solicitud.deposito_cliente, 0),
        saldo_retenido = greatest(saldo_retenido - coalesce(v_solicitud.deposito_cliente, 0), 0)
    where id = v_solicitud.cliente_id;

    update public.solicitudes
    set estado = 'Cancelado',
        cancelado_at = now(),
        motivo_cancelacion = 'Sin aceptación de transportistas antes del límite de espera',
        compensacion = 0,
        updated_at = now()
    where id = v_solicitud.id;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.expirar_solicitudes_pendientes() from public, anon;
grant execute on function public.expirar_solicitudes_pendientes() to authenticated;

-- ====================================================================
-- 8. NUEVA VERSIÓN DE PUBLICAR SOLICITUD CON FILTRO Y ESPERA
-- ====================================================================
drop function if exists public.confirmar_y_publicar_solicitud(
  text, text, boolean, text, text, numeric, date, time, numeric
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
  p_minutos_espera integer default 30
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
    raise exception 'El tiempo mínimo de espera es de 30 minutos';
  end if;

  if v_minutos > 1440 then
    raise exception 'El tiempo máximo de espera es de 24 horas';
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

  -- Filtrar la selección a transportistas habilitados con vehículo compatible.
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
      );

    if v_ids is null or coalesce(array_length(v_ids, 1), 0) = 0 then
      raise exception 'Ninguno de los transportistas seleccionados está habilitado para esta categoría';
    end if;
  end if;

  -- Mover 15% de disponible a retenido
  update public.usuarios
  set saldo_disponible = saldo_disponible - v_deposito,
      saldo_retenido = saldo_retenido + v_deposito
  where id = v_cliente_id;

  -- Crear solicitud en estado Pendiente con visibilidad y vencimiento
  insert into public.solicitudes (
    cliente_id, categoria_vehiculo, descripcion_carga, requiere_ayudantes,
    origen_texto, destino_texto, distancia_km, fecha_servicio, hora_salida,
    precio_total, deposito_cliente, estado, transportistas_permitidos,
    expira_at, publicada_at
  )
  values (
    v_cliente_id, p_categoria_vehiculo, p_descripcion_carga, coalesce(p_requiere_ayudantes, false),
    p_origen_texto, p_destino_texto, p_distancia_km, p_fecha_servicio, p_hora_salida,
    round(p_precio_total, 2), v_deposito, 'Pendiente', v_ids,
    now() + make_interval(mins => v_minutos), now()
  )
  returning id into v_solicitud_id;

  return v_solicitud_id;
end;
$$;

revoke all on function public.confirmar_y_publicar_solicitud(
  text, text, boolean, text, text, numeric, date, time, numeric, uuid[], integer
) from public, anon;
grant execute on function public.confirmar_y_publicar_solicitud(
  text, text, boolean, text, text, numeric, date, time, numeric, uuid[], integer
) to authenticated;

-- ====================================================================
-- 9. ACEPTAR SOLICITUD: VALIDAR VISIBILIDAD Y VENCIMIENTO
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
  v_categoria_vehiculo text;
  v_solicitud record;
  v_garantia numeric;
  v_saldo numeric;
  v_cliente record;
begin
  if v_transportista_id is null then
    raise exception 'Usuario no autenticado';
  end if;

  select t.is_habilitado, v.categoria
  into v_habilitado, v_categoria_vehiculo
  from public.transportistas t
  join public.vehiculos v on v.transportista_id = t.id
  where t.id = v_transportista_id;

  if not found or v_habilitado is distinct from true then
    raise exception 'Debes registrar un vehículo válido para estar habilitado antes de aceptar viajes';
  end if;

  select *
  into v_solicitud
  from public.solicitudes
  where id = p_solicitud_id and estado = 'Pendiente'
  for update;

  if not found then
    raise exception 'Esta solicitud ya fue tomada por otro transportista o ya no está disponible';
  end if;

  if v_solicitud.expira_at is not null and v_solicitud.expira_at <= now() then
    raise exception 'El tiempo de espera para aceptar esta solicitud ha vencido';
  end if;

  if v_solicitud.transportistas_permitidos is not null
     and not (v_transportista_id = any(v_solicitud.transportistas_permitidos)) then
    raise exception 'El cliente no habilitó tu perfil para esta solicitud';
  end if;

  if v_solicitud.categoria_vehiculo is distinct from v_categoria_vehiculo then
    raise exception 'Esta solicitud requiere un vehículo de tipo %, incompatible con el tuyo', v_solicitud.categoria_vehiculo;
  end if;

  v_garantia := round(v_solicitud.precio_total * 0.25, 2);

  select saldo_disponible
  into v_saldo
  from public.usuarios
  where id = v_transportista_id
  for update;

  if v_saldo < v_garantia then
    raise exception 'Saldo insuficiente (requieres S/ % para la garantía del 25%%). Recarga tu billetera.', v_garantia;
  end if;

  update public.usuarios
  set saldo_disponible = saldo_disponible - v_garantia,
      saldo_retenido = saldo_retenido + v_garantia
  where id = v_transportista_id;

  update public.solicitudes
  set transportista_id = v_transportista_id,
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
-- 10. PENALIDAD COMPLETA POR CANCELACIÓN (incluida en este archivo)
-- ====================================================================
create or replace function public.cancelar_solicitud(
  p_solicitud_id uuid,
  p_motivo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_solicitud public.solicitudes%rowtype;
  v_deposito numeric := 0;
  v_garantia numeric := 0;
  v_penalidad numeric := 0;
  v_compensacion numeric := 0;
  v_plataforma numeric := 0;
  v_reembolso_cliente numeric := 0;
  v_reintegro_garantia numeric := 0;
  v_cancelado_por text;
begin
  if v_user_id is null then
    raise exception 'Usuario no autenticado';
  end if;

  select role into v_role
  from public.usuarios
  where id = v_user_id;

  if v_role is null then
    raise exception 'Perfil de usuario no encontrado';
  end if;

  select * into v_solicitud
  from public.solicitudes
  where id = p_solicitud_id
  for update;

  if not found then
    raise exception 'Solicitud no encontrada';
  end if;

  if v_solicitud.estado in ('Completado', 'Cancelado') then
    raise exception 'Esta solicitud ya se encuentra % y no puede cancelarse', lower(v_solicitud.estado);
  end if;

  if v_role = 'cliente' then
    if v_solicitud.cliente_id is distinct from v_user_id then
      raise exception 'Solo el cliente dueño de la solicitud puede cancelarla';
    end if;

    v_deposito := coalesce(v_solicitud.deposito_cliente, 0);
    v_cancelado_por := 'cliente';

    if v_solicitud.estado = 'Pendiente' then
      v_penalidad := 0;
      v_compensacion := 0;
      v_plataforma := 0;
      v_reembolso_cliente := v_deposito;

      update public.usuarios
      set saldo_disponible = saldo_disponible + v_reembolso_cliente,
          saldo_retenido = greatest(saldo_retenido - v_deposito, 0)
      where id = v_user_id;
    else
      v_penalidad := v_deposito;
      v_compensacion := least(round(v_solicitud.precio_total * 0.10, 2), v_penalidad);
      v_plataforma := greatest(v_penalidad - v_compensacion, 0);
      v_reembolso_cliente := 0;
      v_garantia := coalesce(v_solicitud.garantia_transportista, 0);

      update public.usuarios
      set saldo_retenido = greatest(saldo_retenido - v_deposito, 0)
      where id = v_user_id;

      if v_solicitud.transportista_id is not null then
        update public.usuarios
        set saldo_disponible = saldo_disponible + v_garantia + v_compensacion,
            saldo_retenido = greatest(saldo_retenido - v_garantia, 0)
        where id = v_solicitud.transportista_id;

        v_reintegro_garantia := v_garantia;
      end if;
    end if;
  elsif v_role = 'transportista' then
    if v_solicitud.transportista_id is distinct from v_user_id then
      raise exception 'Solo el transportista asignado puede cancelar este servicio';
    end if;

    if v_solicitud.estado = 'Pendiente' then
      raise exception 'El servicio aún no te ha sido asignado';
    end if;

    v_cancelado_por := 'transportista';
    v_deposito := coalesce(v_solicitud.deposito_cliente, 0);
    v_garantia := coalesce(v_solicitud.garantia_transportista, 0);

    v_penalidad := v_garantia;
    v_compensacion := v_garantia;
    v_plataforma := 0;
    v_reembolso_cliente := v_deposito;

    update public.usuarios
    set saldo_disponible = saldo_disponible + v_reembolso_cliente + v_compensacion,
        saldo_retenido = greatest(saldo_retenido - v_deposito, 0)
    where id = v_solicitud.cliente_id;

    update public.usuarios
    set saldo_retenido = greatest(saldo_retenido - v_garantia, 0)
    where id = v_user_id;
  else
    raise exception 'Rol no autorizado para cancelar solicitudes';
  end if;

  update public.solicitudes
  set estado = 'Cancelado',
      cancelado_por = v_user_id,
      motivo_cancelacion = nullif(trim(coalesce(p_motivo, '')), ''),
      cancelado_at = now(),
      compensacion = v_compensacion,
      updated_at = now()
  where id = p_solicitud_id;

  return jsonb_build_object(
    'solicitud_id', p_solicitud_id,
    'estado', 'Cancelado',
    'cancelado_por', v_cancelado_por,
    'penalidad', v_penalidad,
    'reembolso_cliente', v_reembolso_cliente,
    'compensacion', v_compensacion,
    'plataforma', v_plataforma,
    'reintegro_garantia', v_reintegro_garantia
  );
end;
$$;

revoke all on function public.cancelar_solicitud(uuid, text) from public, anon;
grant execute on function public.cancelar_solicitud(uuid, text) to authenticated;

-- ====================================================================
-- 11. REALTIME PARA VER CAMBIOS DE DISPONIBILIDAD EN VIVO
-- ====================================================================
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'transportistas'
  ) then
    execute 'alter publication supabase_realtime add table public.transportistas';
  end if;
end;
$$;
