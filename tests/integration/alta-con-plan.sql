-- Alta con plan (2026-12-07): al crear la empresa el plan elegido corre desde hoy, sea Demo, Estándar o Pro.
-- «Renovar» queda para cuando el plan está por vencer o ya venció. Reemplaza el trigger de la Demo
-- (_empresa_demo_membresia) por uno para todos los planes. No toca datos existentes.

begin;

drop trigger empresas_demo_membresia on public.empresas;
drop function public._empresa_demo_membresia();

create function public._empresa_membresia_inicial()
returns trigger language plpgsql security definer set search_path to ''
as $$
declare
  v_codigo text;
  v_dias integer;
  v_membresia uuid;
  v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  select p.codigo, p.dias into v_codigo, v_dias from public.planes p where p.id = new.plan_id;
  if v_codigo = 'DEMO' then
    -- Prueba gratis: membresía de monto 0, sin pago.
    insert into public.membresias (empresa_id, plan_id, fecha_inicio, fecha_fin, monto, moneda)
    values (new.id, new.plan_id, v_hoy, v_hoy + v_dias - 1, 0, new.moneda);
  elsif public.es_superadmin() then
    -- Alta desde el panel = transferencia confirmada: membresía + pago manual al precio copiado del plan.
    -- Los scripts de prueba que insertan como postgres (sin sesión) arman su propia membresía.
    insert into public.membresias (empresa_id, plan_id, fecha_inicio, fecha_fin, monto, moneda)
    values (new.id, new.plan_id, v_hoy, v_hoy + v_dias - 1, new.precio_mensual, new.moneda)
    returning id into v_membresia;
    insert into public.pagos (empresa_id, membresia_id, monto, moneda, proveedor, estado)
    values (new.id, v_membresia, new.precio_mensual, new.moneda, 'MANUAL', 'PAGADO');
  end if;
  return null;
end
$$;
create trigger empresas_membresia_inicial
  after insert on public.empresas
  for each row execute function public._empresa_membresia_inicial();

commit;

-- Aplicado el 2026-12-07. Pruebas OK ese día (bloque DO revertido), como superadmin con sesión:
-- a) Alta Estándar: membresía hoy..hoy+29 de 380, pago MANUAL PAGADO, estado AL_DIA, sin botón Renovar.
-- b) Alta Demo: igual que antes (hoy..hoy+6, monto 0, sin pago).
-- c) Insert como postgres (scripts de prueba): sin membresía automática.
