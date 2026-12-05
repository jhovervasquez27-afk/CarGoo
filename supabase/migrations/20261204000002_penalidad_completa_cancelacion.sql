-- ====================================================================
-- CARGOO - PENALIDAD COMPLETA POR CANCELACIÓN
-- La parte que cancela pierde el 100% de su adelanto retenido.
-- Si la compensación transferida al transportista es menor que la
-- penalidad, la plataforma retiene la diferencia.
-- ====================================================================

-- ====================================================================
-- Cancelar un servicio y aplicar penalidades/compensaciones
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
      -- Sin transportista afectado: devolución completa del adelanto
      v_penalidad := 0;
      v_compensacion := 0;
      v_plataforma := 0;
      v_reembolso_cliente := v_deposito;

      update public.usuarios
      set saldo_disponible = saldo_disponible + v_reembolso_cliente,
          saldo_retenido = greatest(saldo_retenido - v_deposito, 0)
      where id = v_user_id;
    else
      -- La penalidad es el 100% del adelanto del cliente.
      v_penalidad := v_deposito;
      -- Compensación al transportista: 10% del total, sin superar la penalidad.
      v_compensacion := least(round(v_solicitud.precio_total * 0.10, 2), v_penalidad);
      -- La plataforma retiene lo que no se transfiere al transportista.
      v_plataforma := greatest(v_penalidad - v_compensacion, 0);
      v_reembolso_cliente := 0;
      v_garantia := coalesce(v_solicitud.garantia_transportista, 0);

      -- El cliente pierde todo su adelanto retenido.
      update public.usuarios
      set saldo_retenido = greatest(saldo_retenido - v_deposito, 0)
      where id = v_user_id;

      if v_solicitud.transportista_id is not null then
        -- El transportista recupera su garantía y recibe la compensación.
        update public.usuarios
        set saldo_disponible = saldo_disponible + v_garantia + v_compensacion,
            saldo_retenido = greatest(saldo_retenido - v_garantia, 0)
        where id = v_solicitud.transportista_id;

        v_reintegro_garantia := v_garantia;
      end if;
      -- v_plataforma queda retenido por la plataforma.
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

    -- La penalidad es el 100% de la garantía del transportista.
    v_penalidad := v_garantia;
    -- El cliente recupera su depósito y recibe la garantía completa.
    v_compensacion := v_garantia;
    v_plataforma := 0;
    v_reembolso_cliente := v_deposito;

    update public.usuarios
    set saldo_disponible = saldo_disponible + v_reembolso_cliente + v_compensacion,
        saldo_retenido = greatest(saldo_retenido - v_deposito, 0)
    where id = v_solicitud.cliente_id;

    -- El transportista pierde toda su garantía retenida.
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
