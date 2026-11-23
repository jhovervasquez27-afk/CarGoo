-- Trigger de validación de integridad para transportistas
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

-- Sincronizar registros existentes sin borrar nada
update public.transportistas t
set is_habilitado = false
where not exists (
  select 1 from public.vehiculos v
  where v.transportista_id = t.id
);
