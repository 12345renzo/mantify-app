-- Plan Demo (SPEC-plan-demo.md): 5 cuentas, gratis, 7 días, solo en el alta. Una transacción.
-- Nada se borra: se agregan columna, plan, triggers; se amplían 4 CHECK y se reescriben
-- reactivar_empresa, v_empresas_estado (cuentas = solo activas) y mis_pendientes (+ días de la demo).

begin;

-- 1. Duración por plan (antes 30 fijo en la app) y el plan Demo.
alter table public.planes
  add column dias integer not null default 30
  constraint planes_dias_check check (dias between 1 and 366);

alter table public.planes drop constraint planes_codigo_check;
alter table public.planes add constraint planes_codigo_check
  check (codigo = any (array['ESTANDAR', 'PRO', 'DEMO']));
-- Solo la Demo es gratis; los planes de pago siguen con precio mayor que 0.
alter table public.planes drop constraint planes_precio_mensual_check;
alter table public.planes add constraint planes_precio_mensual_check
  check ((codigo = 'DEMO' and precio_mensual = 0) or (codigo <> 'DEMO' and precio_mensual > 0));
-- La empresa copia el precio de su plan y la membresía Demo cuesta 0.
alter table public.empresas drop constraint empresas_precio_check;
alter table public.empresas add constraint empresas_precio_check check (precio_mensual >= 0);
alter table public.membresias drop constraint membresias_monto_check;
alter table public.membresias add constraint membresias_monto_check check (monto >= 0);

insert into public.planes (codigo, nombre, max_accesos, precio_mensual, moneda, dias)
values ('DEMO', 'Demo', 5, 0, 'USD', 7);

-- 2. La Demo solo al crear la empresa: sin días de gracia, y nunca por un cambio de plan.
create or replace function public._empresa_plan_demo()
returns trigger language plpgsql set search_path to ''
as $$
begin
  if exists (select 1 from public.planes p where p.id = new.plan_id and p.codigo = 'DEMO') then
    if tg_op = 'UPDATE' and new.plan_id is distinct from old.plan_id then
      raise exception 'la demo solo se elige al crear la empresa' using errcode = '23514';
    end if;
    new.dias_gracia := 0;
  end if;
  return new;
end
$$;
create trigger empresas_plan_demo
  before insert or update of plan_id on public.empresas
  for each row execute function public._empresa_plan_demo();

-- 3. Alta con Demo: la membresía de 7 días (monto 0, sin pago) nace con la empresa, en la misma transacción.
create or replace function public._empresa_demo_membresia()
returns trigger language plpgsql security definer set search_path to ''
as $$
declare
  v_dias integer;
  v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  select p.dias into v_dias from public.planes p where p.id = new.plan_id and p.codigo = 'DEMO';
  if v_dias is not null then
    insert into public.membresias (empresa_id, plan_id, fecha_inicio, fecha_fin, monto, moneda)
    values (new.id, new.plan_id, v_hoy, v_hoy + v_dias - 1, 0, new.moneda);
  end if;
  return null;
end
$$;
create trigger empresas_demo_membresia
  after insert on public.empresas
  for each row execute function public._empresa_demo_membresia();

-- 4. Renovar: nunca la Demo; el cupo cuenta solo cuentas ACTIVAS; desde la Demo el pago empieza
--    el día elegido (la app manda hoy) y la Demo se cierra antes; vuelve la gracia de 1 día.
create or replace function public.reactivar_empresa(
  p_empresa_id uuid, p_plan_id uuid, p_fecha_inicio date, p_fecha_fin date, p_referencia text)
returns uuid language plpgsql set search_path to ''
as $$
declare
  v_demo boolean;
begin
  if not public.es_superadmin() then raise exception 'no autorizado' using errcode = '42501'; end if;
  if exists (select 1 from public.planes p where p.id = p_plan_id and p.codigo = 'DEMO') then
    raise exception 'la demo solo se elige al crear la empresa' using errcode = '23514';
  end if;
  select p.codigo = 'DEMO' into v_demo
    from public.empresas e join public.planes p on p.id = e.plan_id where e.id = p_empresa_id;
  -- Siempre toma el precio vigente del plan elegido (también si es el mismo plan).
  update public.empresas e
     set plan_id = p.id, precio_mensual = p.precio_mensual, moneda = p.moneda,
         dias_gracia = case when v_demo and e.dias_gracia = 0 then 1 else e.dias_gracia end,
         estado = 'ACTIVA', motivo_inactivacion = null, inactivada_en = null, actualizado_en = now()
    from public.planes p
   where e.id = p_empresa_id and p.id = p_plan_id and p.activo;
  if not found then raise exception 'empresa o plan no existe' using errcode = 'P0002'; end if;
  -- La fila de la empresa ya está bloqueada: no puede entrar otra cuenta mientras se cuenta.
  if exists (select 1 from public.planes p where p.id = p_plan_id
             and p.max_accesos < (select count(*) from public.usuarios u
                                   where u.empresa_id = p_empresa_id and u.estado = 'ACTIVA')) then
    raise exception 'el plan no cubre las cuentas actuales' using errcode = 'MT001';
  end if;
  if v_demo then
    update public.membresias m set estado = 'ANULADA', actualizado_en = now()
      from public.planes p
     where p.id = m.plan_id and p.codigo = 'DEMO' and m.empresa_id = p_empresa_id
       and m.estado = 'VIGENTE' and m.fecha_inicio >= p_fecha_inicio;
    update public.membresias m set fecha_fin = p_fecha_inicio - 1, actualizado_en = now()
      from public.planes p
     where p.id = m.plan_id and p.codigo = 'DEMO' and m.empresa_id = p_empresa_id
       and m.estado = 'VIGENTE' and m.fecha_fin >= p_fecha_inicio;
  end if;
  return public.registrar_pago_manual(p_empresa_id, p_fecha_inicio, p_fecha_fin, p_referencia);
end
$$;

-- 5. Cuentas de la lista de empresas = solo activas (las que cuentan para el plan). Misma vista, mismas columnas.
create or replace view public.v_empresas_estado with (security_invoker = true) as
 WITH hoy AS (
         SELECT ((now() AT TIME ZONE 'America/Lima'::text))::date AS f
        )
 SELECT e.id AS empresa_id,
        CASE
            WHEN ((e.estado = 'INACTIVA'::text) OR (m.id IS NULL)) THEN 'INACTIVA'::text
            WHEN ((m.fecha_fin - hoy.f) > 7) THEN 'AL_DIA'::text
            WHEN (m.fecha_fin >= hoy.f) THEN 'POR_VENCER'::text
            WHEN ((hoy.f - m.fecha_fin) <= e.dias_gracia) THEN 'EN_GRACIA'::text
            ELSE 'VENCIDA'::text
        END AS estado,
    m.id AS membresia_id,
    m.fecha_fin,
    e.nombre,
    e.ruc,
    COALESCE(( SELECT a.plan_id
           FROM membresias a
          WHERE ((a.empresa_id = e.id) AND (a.estado = 'VIGENTE'::text) AND (a.fecha_inicio <= hoy.f))
          ORDER BY a.fecha_inicio DESC
         LIMIT 1), e.plan_id) AS plan_id,
    e.dias_gracia,
    e.estado AS estado_empresa,
    e.motivo_inactivacion,
    m.fecha_inicio,
    e.creado_en,
    ( SELECT (count(*))::integer AS count
           FROM usuarios u
          WHERE ((u.empresa_id = e.id) AND (u.estado = 'ACTIVA'::text))) AS cuentas,
    e.razon_social,
    e.correo_contacto,
    e.logo_ruta
   FROM ((empresas e
     CROSS JOIN hoy)
     LEFT JOIN LATERAL ( SELECT membresias.id,
            membresias.fecha_inicio,
            membresias.fecha_fin
           FROM membresias
          WHERE ((membresias.empresa_id = e.id) AND (membresias.estado = 'VIGENTE'::text))
          ORDER BY membresias.fecha_fin DESC
         LIMIT 1) m ON (true));

-- 6. Pendientes + días que le quedan a la demo (null si no está en demo). Cambia el tipo: drop + create
--    (solo la llama la app; nada en la base depende de ella).
drop function public.mis_pendientes();
create function public.mis_pendientes()
returns table (sin_firma boolean, sin_codigos boolean, dias_demo integer)
language sql stable security definer set search_path to ''
as $$
  select p.firma_archivo_id is null,
         coalesce(e.codigo_registro_intervencion = 'EMPRESA SIN CODIGO', false),
         (select m.fecha_fin - (now() at time zone 'America/Lima')::date
            from public.membresias m join public.planes pl on pl.id = m.plan_id
           where m.empresa_id = a.empresa_id and m.estado = 'VIGENTE' and pl.codigo = 'DEMO'
             and (now() at time zone 'America/Lima')::date between m.fecha_inicio and m.fecha_fin
           limit 1)
    from public.mi_acceso() a
    left join public.personas p on p.id = a.persona_id
    left join public.empresas e on e.id = a.empresa_id
   where a.habilitado
$$;
revoke execute on function public.mis_pendientes() from public, anon;
grant execute on function public.mis_pendientes() to authenticated;

commit;

-- Aplicado el 2026-12-07. Pruebas (bloques DO que se deshacen al final), todas OK ese día:
-- a) Alta con DEMO: dias_gracia = 0 y membresía hoy..hoy+6, monto 0, sin pago; estado POR_VENCER.
-- b) Cambiar plan_id a DEMO (update) → 23514. reactivar_empresa con DEMO → 23514.
-- c) Cupo DEMO = 5; la 6.ª cuenta activa → MT001.
-- d) Demo→Estándar hoy: demo de hoy ANULADA (o cortada a ayer), membresía Estándar desde hoy, tope 18,
--    dias_gracia = 1, sin solaparse (exclusión de membresías).
-- e) Renovar a Estándar con 6 activas y muchas inactivas → ok (solo cuentan activas).
-- f) mis_pendientes(): dias_demo = 6 el primer día; null en Estándar/Pro.
-- Resultado: a) gracia=0, membresía 0..6 monto 0, POR_VENCER; c) 6.ª cuenta MT001; b) ambos rechazados;
-- baja → INACTIVA → Estándar: Demo ANULADA, Estándar 0..29, gracia 1, cupo 18; e) vista cuentas=6 y pasó;
-- f) dias_demo=6 en Demo, null en Pro.

-- 7. Cambio del 2026-12-07 (decisión del usuario): de la Demo a pago empieza al día siguiente del fin
--    de la Demo, como los planes de pago (lo calcula la app; reactivar_empresa no cambia).
--    Aplicado ese día:
--    - _empresa_plan_demo: deja volver a la Demo solo si es su membresía vigente (dar de baja descarta
--      un pago que no empezó y devuelve el plan a la Demo; antes fallaba).
--    - mis_pendientes: sin «prueba termina en N días» si ya tiene pagado el plan que sigue.
--    Prueba (revertida): Demo termina mañana → Estándar 2..31; AL_DIA; dias_demo null;
--    baja → Estándar ANULADA, Demo cortada a hoy, plan DEMO, INACTIVA.
