-- Permitir que un transportista registre más de un vehículo en su cuenta
alter table public.vehiculos
  drop constraint if exists vehiculos_transportista_id_key;

create index if not exists idx_vehiculos_transportista_id
  on public.vehiculos(transportista_id);

grant delete on table public.vehiculos to authenticated;

drop policy if exists "Transportistas pueden eliminar su vehiculo" on public.vehiculos;
create policy "Transportistas pueden eliminar su vehiculo"
  on public.vehiculos
  for delete
  to authenticated
  using (auth.uid() = transportista_id and public.is_transportista());
