-- ====================================================================
-- CARGOO - RELEASE 3 (HU-09, HU-10, HU-11)
-- Cancelación/compensación, finalización/liquidación y calificaciones
-- ====================================================================

-- 1. Ampliar el ciclo de vida de las solicitudes
alter table public.solicitudes
  drop constraint if exists solicitudes_estado_check;

alter table public.solicitudes
  add constraint solicitudes_estado_check
  check (estado in ('Pendiente', 'Asignado', 'EnCurso', 'Completado', 'Cancelado'));

alter table public.solicitudes
  add column if not exists iniciado_at timestamp with time zone,
  add column if not exists completado_at timestamp with time zone,
  add column if not exists cancelado_at timestamp with time zone,
  add column if not exists cancelado_por uuid references public.usuarios(id) on delete set null,
  add column if not exists motivo_cancelacion text,
  add column if not exists comision_plataforma numeric(10,2) not null default 0 check (comision_plataforma >= 0),
  add column if not exists pago_transportista numeric(10,2) not null default 0 check (pago_transportista >= 0),
  add column if not exists compensacion numeric(10,2) not null default 0 check (compensacion >= 0);

create index if not exists idx_solicitudes_cliente_estado
  on public.solicitudes(cliente_id, estado);

create index if not exists idx_solicitudes_transportista_estado
  on public.solicitudes(transportista_id, estado);

-- Mantener visible el contacto del cliente durante el servicio en curso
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
        and s.estado in ('Asignado', 'EnCurso', 'Completado')
    )
  );

-- 2. Tabla de calificaciones del servicio (HU-11)
create table if not exists public.calificaciones (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null unique references public.solicitudes(id) on delete cascade,
  cliente_id uuid not null references public.usuarios(id) on delete cascade,
  transportista_id uuid not null references public.transportistas(id) on delete cascade,
  estrellas smallint not null check (estrellas between 1 and 5),
  comentario text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_calificaciones_cliente_id
  on public.calificaciones(cliente_id);

create index if not exists idx_calificaciones_transportista_id
  on public.calificaciones(transportista_id);

alter table public.calificaciones enable row level security;

revoke all on table public.calificaciones from anon, public;
revoke insert, update, delete on table public.calificaciones from authenticated;
grant select on table public.calificaciones to authenticated;

drop policy if exists "Clientes y transportistas ven sus calificaciones" on public.calificaciones;
create policy "Clientes y transportistas ven sus calificaciones"
  on public.calificaciones
  for select
  to authenticated
  using (auth.uid() = cliente_id or auth.uid() = transportista_id);

-- Realtime para que las calificaciones aparezcan sin recargar
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'calificaciones'
  ) then
    alter publication supabase_realtime add table public.calificaciones;
  end if;
end;
$$;

-- ====================================================================
-- RPC 1 (HU-09): Cancelar un servicio y aplicar compensaciones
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
  v_reembolso_cliente numeric := 0;
  v_compensacion numeric := 0;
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

  -- Bloquear la solicitud para evitar cancelaciones concurrentes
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
      -- Sin transportista afectado: devolución completa del depósito
      v_reembolso_cliente := v_deposito;

      update public.usuarios
      set saldo_disponible = saldo_disponible + v_reembolso_cliente,
          saldo_retenido = greatest(saldo_retenido - v_deposito, 0)
      where id = v_user_id;
    else
      -- Asignado o EnCurso: el transportista afectado recibe compensación
      if v_solicitud.estado = 'Asignado' then
        -- Antes de iniciar: se retiene el 10% del total como compensación
        v_penalidad := least(round(v_solicitud.precio_total * 0.10, 2), v_deposito);
      else
        -- Servicio en curso detenido por el cliente: pierde todo el depósito
        v_penalidad := v_deposito;
      end if;

      v_reembolso_cliente := v_deposito - v_penalidad;
      v_compensacion := v_penalidad;
      v_garantia := coalesce(v_solicitud.garantia_transportista, 0);

      update public.usuarios
      set saldo_disponible = saldo_disponible + v_reembolso_cliente,
          saldo_retenido = greatest(saldo_retenido - v_deposito, 0)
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

    -- El cliente recupera su depósito y recibe la garantía como compensación
    v_reembolso_cliente := v_deposito;
    v_compensacion := v_garantia;

    update public.usuarios
    set saldo_disponible = saldo_disponible + v_reembolso_cliente + v_compensacion,
        saldo_retenido = greatest(saldo_retenido - v_deposito, 0)
    where id = v_solicitud.cliente_id;

    -- El transportista pierde la garantía retenida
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
      cancelado_at = timezone('utc'::text, now()),
      compensacion = v_compensacion,
      updated_at = timezone('utc'::text, now())
  where id = p_solicitud_id;

  return jsonb_build_object(
    'solicitud_id', p_solicitud_id,
    'estado', 'Cancelado',
    'cancelado_por', v_cancelado_por,
    'reembolso_cliente', v_reembolso_cliente,
    'compensacion', v_compensacion,
    'reintegro_garantia', v_reintegro_garantia
  );
end;
$$;

-- ====================================================================
-- RPC 2 (HU-10): Iniciar el servicio
-- ====================================================================
create or replace function public.iniciar_servicio(p_solicitud_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_solicitud public.solicitudes%rowtype;
begin
  if v_user_id is null then
    raise exception 'Usuario no autenticado';
  end if;

  select * into v_solicitud
  from public.solicitudes
  where id = p_solicitud_id
  for update;

  if not found then
    raise exception 'Solicitud no encontrada';
  end if;

  if v_solicitud.transportista_id is distinct from v_user_id then
    raise exception 'Solo el transportista asignado puede iniciar este servicio';
  end if;

  if v_solicitud.estado is distinct from 'Asignado' then
    raise exception 'Solo puedes iniciar un servicio que esté en estado Asignado';
  end if;

  update public.solicitudes
  set estado = 'EnCurso',
      iniciado_at = timezone('utc'::text, now()),
      updated_at = timezone('utc'::text, now())
  where id = p_solicitud_id;

  return jsonb_build_object(
    'solicitud_id', p_solicitud_id,
    'estado', 'EnCurso'
  );
end;
$$;

-- ====================================================================
-- RPC 3 (HU-10): Finalizar y liquidar el servicio
-- ====================================================================
create or replace function public.finalizar_servicio(
  p_solicitud_id uuid,
  p_confirmo_efectivo boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_solicitud public.solicitudes%rowtype;
  v_deposito numeric := 0;
  v_garantia numeric := 0;
  v_comision numeric := 0;
  v_pago numeric := 0;
begin
  if v_user_id is null then
    raise exception 'Usuario no autenticado';
  end if;

  if p_confirmo_efectivo is distinct from true then
    raise exception 'Debes confirmar que cobraste el 85%% en efectivo antes de finalizar';
  end if;

  select * into v_solicitud
  from public.solicitudes
  where id = p_solicitud_id
  for update;

  if not found then
    raise exception 'Solicitud no encontrada';
  end if;

  if v_solicitud.transportista_id is distinct from v_user_id then
    raise exception 'Solo el transportista asignado puede finalizar este servicio';
  end if;

  if v_solicitud.estado not in ('Asignado', 'EnCurso') then
    raise exception 'Solo puedes finalizar un servicio asignado o en curso';
  end if;

  v_deposito := coalesce(v_solicitud.deposito_cliente, 0);
  v_garantia := coalesce(v_solicitud.garantia_transportista, 0);
  v_comision := least(round(v_solicitud.precio_total * 0.10, 2), v_deposito);
  v_pago := v_deposito - v_comision;

  -- Cliente: el depósito retenido sale de su cuenta (se transfiere al transportista)
  update public.usuarios
  set saldo_retenido = greatest(saldo_retenido - v_deposito, 0)
  where id = v_solicitud.cliente_id;

  -- Transportista: recupera su garantía y recibe el depósito menos la comisión del 10%
  update public.usuarios
  set saldo_retenido = greatest(saldo_retenido - v_garantia, 0),
      saldo_disponible = saldo_disponible + v_garantia + v_pago
  where id = v_user_id;

  update public.solicitudes
  set estado = 'Completado',
      iniciado_at = coalesce(iniciado_at, timezone('utc'::text, now())),
      completado_at = timezone('utc'::text, now()),
      comision_plataforma = v_comision,
      pago_transportista = v_pago,
      updated_at = timezone('utc'::text, now())
  where id = p_solicitud_id;

  return jsonb_build_object(
    'solicitud_id', p_solicitud_id,
    'estado', 'Completado',
    'comision_plataforma', v_comision,
    'pago_transportista', v_pago,
    'garantia_reintegrada', v_garantia
  );
end;
$$;

-- ====================================================================
-- RPC 4 (HU-11): Calificar el servicio del transportista
-- ====================================================================
create or replace function public.calificar_servicio(
  p_solicitud_id uuid,
  p_estrellas integer,
  p_comentario text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_solicitud public.solicitudes%rowtype;
  v_calificacion_id uuid;
begin
  if v_user_id is null then
    raise exception 'Usuario no autenticado';
  end if;

  if p_estrellas is null or p_estrellas < 1 or p_estrellas > 5 then
    raise exception 'La calificación debe ser un valor entre 1 y 5 estrellas';
  end if;

  select * into v_solicitud
  from public.solicitudes
  where id = p_solicitud_id
  for update;

  if not found then
    raise exception 'Solicitud no encontrada';
  end if;

  if v_solicitud.cliente_id is distinct from v_user_id then
    raise exception 'Solo el cliente que solicitó el servicio puede calificarlo';
  end if;

  if v_solicitud.estado is distinct from 'Completado' then
    raise exception 'Solo puedes calificar servicios completados';
  end if;

  if v_solicitud.transportista_id is null then
    raise exception 'La solicitud no tiene un transportista asignado';
  end if;

  insert into public.calificaciones (
    solicitud_id, cliente_id, transportista_id, estrellas, comentario
  )
  values (
    p_solicitud_id,
    v_user_id,
    v_solicitud.transportista_id,
    p_estrellas,
    nullif(trim(coalesce(p_comentario, '')), '')
  )
  on conflict (solicitud_id) do nothing
  returning id into v_calificacion_id;

  if v_calificacion_id is null then
    raise exception 'Este servicio ya fue calificado';
  end if;

  return jsonb_build_object(
    'calificacion_id', v_calificacion_id,
    'estrellas', p_estrellas
  );
end;
$$;

-- Permisos de ejecución
revoke all on function public.cancelar_solicitud(uuid, text) from public, anon;
grant execute on function public.cancelar_solicitud(uuid, text) to authenticated;

revoke all on function public.iniciar_servicio(uuid) from public, anon;
grant execute on function public.iniciar_servicio(uuid) to authenticated;

revoke all on function public.finalizar_servicio(uuid, boolean) from public, anon;
grant execute on function public.finalizar_servicio(uuid, boolean) to authenticated;

revoke all on function public.calificar_servicio(uuid, integer, text) from public, anon;
grant execute on function public.calificar_servicio(uuid, integer, text) to authenticated;
