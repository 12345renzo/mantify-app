-- acceso-rls, paso 1 (aplicado 2026-12-06): tablas sin política → política explícita "nadie directo".
-- Solo se llega a ellas por funciones security definer (dueño, sin FORCE RLS) y triggers. La app no las lee con from().
create policy neumaticos_sin_acceso_directo on public.neumaticos as restrictive for all to anon, authenticated using (false) with check (false);
create policy eventos_auditoria_sin_acceso_directo on public.eventos_auditoria as restrictive for all to anon, authenticated using (false) with check (false);
create policy secuencias_empresa_sin_acceso_directo on public.secuencias_empresa as restrictive for all to anon, authenticated using (false) with check (false);

-- PASO 2 (aplicado 2026-12-06; probado: sesión falsa → false, 0 equipos visibles): es_superadmin() deja de confiar solo en el JWT; exige sesión viva y cuenta vigente vía mi_acceso().
-- Definición anterior: select coalesce(auth.jwt() -> 'app_metadata' ->> 'rol', '') = 'SUPERADMIN'  (stable, sin security definer)
create or replace function public.es_superadmin() returns boolean
language sql stable security definer set search_path to '' as $$
  select coalesce((select a.rol = 'SUPERADMIN' and a.habilitado from public.mi_acceso() a), false)
$$;

-- PASO 3 (aplicado 2026-12-06): todas las políticas a `authenticated` (59 estaban en `public`) y es_superadmin()
-- envuelta en (select …) para que se evalúe una vez por consulta. Hecho con un DO que reescribe cada política:
--   alter policy <p> on public.<t> to authenticated using (<qual con (select public.es_superadmin())>) with check (...);
-- Comprobación (debe dar 0 y 0):
select count(*) filter (where roles = '{public}') as en_public,
       count(*) filter (where coalesce(qual,'')||' '||coalesce(with_check,'') ~ '(?<!SELECT )es_superadmin\(\)') as sin_envolver
from pg_policies where schemaname = 'public';

-- PASO 4 (aplicado 2026-12-06): cupo_cuentas(null) = la empresa del usuario, para pedirla a la vez que el acceso.
-- Antes: exigía p_empresa_id explícito (mismas validaciones).
CREATE OR REPLACE FUNCTION public.cupo_cuentas(p_empresa_id uuid)
 RETURNS integer LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
declare v uuid := coalesce(p_empresa_id, public.mi_empresa_id());
begin
  if v is null or not (coalesce(public.es_superadmin(), false) or coalesce(public.mi_empresa_id() = v, false)) then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  return public._cupo_cuentas(v);
end $function$;

-- PASO 5 (aplicado 2026-12-06): la fila propia de usuarios solo con acceso vigente (antes se veía con la sesión revocada).
-- Antes: using ((id = (select auth.uid())) or (select public.es_superadmin()) or (...planificador/gerente...))
alter policy usuarios_select on public.usuarios using (
  ((id = (select auth.uid())) and ((select public.mi_rol()) is not null))
  or (select public.es_superadmin())
  or ((empresa_id = (select public.mi_empresa_id())) and ((select public.mi_rol()) = any (array['PLANIFICADOR','GERENTE'])))
);

-- VERIFICACIÓN (solo lectura). Con sesión revocada de un usuario real, todas las tablas dan 0 filas
-- (salvo `planes`, catálogo público de precios). Correr con rollback al final.
-- begin;
-- select set_config('request.jwt.claims', json_build_object('sub', u.id, 'role','authenticated','session_id', gen_random_uuid())::text, true)
--   from public.usuarios u where u.rol = 'PLANIFICADOR' and u.estado = 'ACTIVA' limit 1;
-- set local role authenticated;
-- ... select count(*) por tabla ...
-- rollback;
-- Prueba de punta a punta con sesiones reales: node --env-file=.env tests/integration/acceso-rls-sesion.mjs
