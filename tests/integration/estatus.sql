-- Estatus de equipos · E1 (base). SPEC-estatus-equipos.md, PLAN-estatus-equipos.md.
-- Aplicado con execute_sql (sin migraciones). Solo agrega: no borra ni cambia datos existentes.
-- Relaciones solo por id con FK compuesta (x_id, empresa_id); nada copiado de equipos.

-- 1. Equipos: excluir del reporte diario. Por defecto todos entran (89 filas, ninguna cambia de comportamiento).
alter table public.equipos add column incluir_en_estatus boolean not null default true;

-- 2. Un reporte por empresa y fecha.
create table public.estatus_reportes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id),
  fecha date not null,
  situacion text not null default 'BORRADOR' check (situacion in ('BORRADOR', 'CERRADO')),
  reporte_base_id uuid,
  observaciones text check (length(observaciones) <= 1000),
  cerrado_por uuid,
  cerrado_en timestamptz,
  vb_persona_id uuid,
  vb_insertado_por uuid,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  creado_por uuid,
  actualizado_por uuid,
  creado_por_persona uuid references public.personas (id),
  actualizado_por_persona uuid references public.personas (id),
  unique (id, empresa_id),
  unique (empresa_id, fecha),
  check ((situacion = 'CERRADO') = (cerrado_en is not null and cerrado_por is not null)),
  check (vb_persona_id is not null or vb_insertado_por is null),
  foreign key (reporte_base_id, empresa_id) references public.estatus_reportes (id, empresa_id),
  foreign key (cerrado_por, empresa_id) references public.personas (id, empresa_id),
  foreign key (vb_persona_id, empresa_id) references public.personas (id, empresa_id),
  foreign key (vb_insertado_por, empresa_id) references public.personas (id, empresa_id),
  foreign key (creado_por, empresa_id) references public.usuarios (id, empresa_id),
  foreign key (actualizado_por, empresa_id) references public.usuarios (id, empresa_id)
);

-- 3. Estado de cada equipo ese día. Código, categoría y nombre de la ubicación salen con join.
create table public.estatus_reporte_equipos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id),
  reporte_id uuid not null,
  equipo_id uuid not null,
  estado text not null default 'OPERATIVO' check (estado in ('OPERATIVO', 'STAND_BY', 'INOPERATIVO', 'CON_PARO')),
  -- null = parado y aún sin horas (el cierre lo exige)
  horas numeric(8, 2) check (horas >= 0),
  motivo text check (length(motivo) <= 300),
  ubicacion_id uuid,
  nuevo boolean not null default false,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  creado_por uuid,
  actualizado_por uuid,
  creado_por_persona uuid references public.personas (id),
  actualizado_por_persona uuid references public.personas (id),
  unique (reporte_id, equipo_id),
  check (estado in ('INOPERATIVO', 'CON_PARO') or horas = 0),
  foreign key (reporte_id, empresa_id) references public.estatus_reportes (id, empresa_id),
  foreign key (equipo_id, empresa_id) references public.equipos (id, empresa_id),
  foreign key (ubicacion_id, empresa_id) references public.ubicaciones (id, empresa_id),
  foreign key (creado_por, empresa_id) references public.usuarios (id, empresa_id),
  foreign key (actualizado_por, empresa_id) references public.usuarios (id, empresa_id)
);
create index estatus_reporte_equipos_equipo_idx on public.estatus_reporte_equipos (equipo_id);
create index estatus_reportes_base_idx on public.estatus_reportes (reporte_base_id);

create trigger estatus_reportes_auditar before insert or update on public.estatus_reportes
  for each row execute function public.catalogo_auditar();
create trigger zz_persona_auditar before insert or update on public.estatus_reportes
  for each row execute function public.persona_auditar();
create trigger estatus_reporte_equipos_auditar before insert or update on public.estatus_reporte_equipos
  for each row execute function public.catalogo_auditar();
create trigger zz_persona_auditar before insert or update on public.estatus_reporte_equipos
  for each row execute function public.persona_auditar();

-- 4. RLS: leen los 4 roles de su empresa. Sin políticas de escritura: todo por funciones.
alter table public.estatus_reportes enable row level security;
alter table public.estatus_reporte_equipos enable row level security;
revoke all on public.estatus_reportes, public.estatus_reporte_equipos from anon, authenticated;
grant select on public.estatus_reportes, public.estatus_reporte_equipos to authenticated;
create policy estatus_reportes_leer on public.estatus_reportes for select to authenticated
  using (empresa_id = (select public.mi_empresa_id())
    and (select public.mi_rol()) in ('PLANIFICADOR', 'SUPERVISOR', 'TECNICO', 'GERENTE'));
create policy estatus_reporte_equipos_leer on public.estatus_reporte_equipos for select to authenticated
  using (empresa_id = (select public.mi_empresa_id())
    and (select public.mi_rol()) in ('PLANIFICADOR', 'SUPERVISOR', 'TECNICO', 'GERENTE'));

-- 5. Totales por día (un solo cálculo; pantalla, PDF y Excel lo leen de aquí).
create view public.v_estatus_resumen with (security_invoker = true) as
select r.id, r.empresa_id, r.fecha, r.situacion,
  count(d.id)::int as total,
  count(d.id) filter (where d.estado = 'OPERATIVO')::int as operativos,
  count(d.id) filter (where d.estado = 'STAND_BY')::int as stand_by,
  count(d.id) filter (where d.estado = 'INOPERATIVO')::int as inoperativos,
  count(d.id) filter (where d.estado = 'CON_PARO')::int as con_paro,
  coalesce(sum(d.horas) filter (where d.estado in ('INOPERATIVO', 'CON_PARO')), 0)::numeric(10, 2) as horas
from public.estatus_reportes r
left join public.estatus_reporte_equipos d on d.reporte_id = r.id
group by r.id;
revoke all on public.v_estatus_resumen from anon;
grant select on public.v_estatus_resumen to authenticated;

-- 6. Equipos que entran al reporte: activos, movilizados e incluidos.
create or replace function public._estatus_equipos_activos(p_empresa uuid)
returns table (id uuid, ubicacion_id uuid)
language sql stable security definer set search_path to '' as $$
  select e.id, e.ubicacion_id from public.equipos e
   where e.empresa_id = p_empresa and e.eliminado_en is null
     and e.estado_movilizacion <> 'DESMOVILIZADO' and e.incluir_en_estatus;
$$;
revoke all on function public._estatus_equipos_activos(uuid) from public, anon, authenticated;

-- 7. Crear el día: copia del último CERRADO con detalle anterior a la fecha.
create or replace function public.crear_estatus_reporte(p_fecha date)
returns uuid
language plpgsql security definer set search_path to '' as $$
declare a record; v_id uuid; v_base uuid;
begin
  select * into a from public._acceso_trabajo();
  if a.rol not in ('PLANIFICADOR', 'SUPERVISOR', 'TECNICO') then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  if p_fecha is null then raise exception 'fecha_obligatoria' using errcode = '23514'; end if;
  if p_fecha > (now() at time zone a.zona)::date then raise exception 'fecha_futura' using errcode = '23514'; end if;
  if exists (select 1 from public.estatus_reportes r where r.empresa_id = a.empresa and r.fecha = p_fecha) then
    raise exception 'ya_existe' using errcode = '23505';
  end if;
  if not exists (select 1 from public._estatus_equipos_activos(a.empresa)) then
    raise exception 'maestro_vacio' using errcode = '23514';
  end if;

  select r.id into v_base from public.estatus_reportes r
   where r.empresa_id = a.empresa and r.situacion = 'CERRADO' and r.fecha < p_fecha
     and exists (select 1 from public.estatus_reporte_equipos d where d.reporte_id = r.id)
   order by r.fecha desc limit 1;

  begin
    insert into public.estatus_reportes (empresa_id, fecha, reporte_base_id)
    values (a.empresa, p_fecha, v_base) returning id into v_id;
  exception when unique_violation then
    raise exception 'ya_existe' using errcode = '23505';
  end;

  -- Parados: mismas horas y motivo (hay que revisarlas). Disponibles: 0 h y sin motivo.
  insert into public.estatus_reporte_equipos (empresa_id, reporte_id, equipo_id, estado, horas, motivo, ubicacion_id, nuevo)
  select a.empresa, v_id, e.id,
         coalesce(b.estado, 'OPERATIVO'),
         case when b.estado in ('INOPERATIVO', 'CON_PARO') then b.horas else 0 end,
         case when b.estado in ('INOPERATIVO', 'CON_PARO') then b.motivo end,
         case when b.id is not null then b.ubicacion_id else e.ubicacion_id end,
         v_base is not null and b.id is null
    from public._estatus_equipos_activos(a.empresa) e
    left join public.estatus_reporte_equipos b on b.reporte_id = v_base and b.equipo_id = e.id;
  return v_id;
end $$;

-- 8. Guardar un equipo (autoguardado). Solo en BORRADOR.
-- p_datos: { estado, horas (null o número), motivo, ubicacion_id, ubicacion_nueva }
create or replace function public.guardar_estatus_equipo(p_reporte uuid, p_equipo uuid, p_datos jsonb)
returns void
language plpgsql security definer set search_path to '' as $$
declare
  a record; v_sit text; v_ub uuid; v_activa boolean;
  v_estado text := p_datos ->> 'estado';
  v_horas numeric := nullif(p_datos ->> 'horas', '')::numeric;
  v_motivo text := nullif(btrim(p_datos ->> 'motivo'), '');
  v_nueva text := nullif(btrim(p_datos ->> 'ubicacion_nueva'), '');
begin
  select * into a from public._acceso_trabajo();
  if a.rol not in ('PLANIFICADOR', 'SUPERVISOR', 'TECNICO') then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  -- Compartido con otras capturas; el cierre lo toma exclusivo.
  select r.situacion into v_sit from public.estatus_reportes r
   where r.id = p_reporte and r.empresa_id = a.empresa for share;
  if not found then raise exception 'reporte no existe' using errcode = 'P0002'; end if;
  if v_sit <> 'BORRADOR' then raise exception 'reporte_cerrado' using errcode = 'MT004'; end if;
  if v_estado is null or v_estado not in ('OPERATIVO', 'STAND_BY', 'INOPERATIVO', 'CON_PARO') then
    raise exception 'estado_no_valido' using errcode = '23514';
  end if;
  if v_estado in ('OPERATIVO', 'STAND_BY') then v_horas := 0; end if;
  if v_horas is not null then v_horas := round(v_horas, 2); end if;

  v_ub := nullif(p_datos ->> 'ubicacion_id', '')::uuid;
  if v_nueva is not null then
    -- Crear en el catálogo es solo del planificador (igual que la política de ubicaciones).
    if a.rol <> 'PLANIFICADOR' then raise exception 'no autorizado' using errcode = '42501'; end if;
    if length(v_nueva) > 80 then raise exception 'ubicacion_larga' using errcode = '23514'; end if;
    insert into public.ubicaciones (empresa_id, nombre, tipo) values (a.empresa, v_nueva, 'LUGAR')
    on conflict (empresa_id, tipo, public.normalizar_nombre(nombre)) do nothing
    returning id into v_ub;
    if v_ub is null then
      select u.id, u.activo into v_ub, v_activa from public.ubicaciones u
       where u.empresa_id = a.empresa and u.tipo = 'LUGAR'
         and public.normalizar_nombre(u.nombre) = public.normalizar_nombre(v_nueva);
      if not v_activa then raise exception 'ubicacion_inactiva' using errcode = '23514'; end if;
    end if;
  elsif v_ub is not null and not exists (select 1 from public.ubicaciones u where u.id = v_ub and u.empresa_id = a.empresa) then
    raise exception 'ubicacion_no_valida' using errcode = '23514';
  end if;

  update public.estatus_reporte_equipos d
     set estado = v_estado, horas = v_horas, motivo = v_motivo, ubicacion_id = v_ub
   where d.reporte_id = p_reporte and d.equipo_id = p_equipo and d.empresa_id = a.empresa;
  if not found then raise exception 'equipo no está en el reporte' using errcode = 'P0002'; end if;
end $$;

-- 9. Observaciones del día. Solo en BORRADOR.
create or replace function public.guardar_estatus_observaciones(p_reporte uuid, p_texto text)
returns void
language plpgsql security definer set search_path to '' as $$
declare a record;
begin
  select * into a from public._acceso_trabajo();
  if a.rol not in ('PLANIFICADOR', 'SUPERVISOR', 'TECNICO') then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  update public.estatus_reportes r set observaciones = nullif(btrim(p_texto), '')
   where r.id = p_reporte and r.empresa_id = a.empresa and r.situacion = 'BORRADOR';
  if not found then raise exception 'reporte_cerrado' using errcode = 'MT004'; end if;
end $$;

-- 10. Agregar los activos que faltan. No quita los que se desactivaron después.
create or replace function public.agregar_estatus_equipos_nuevos(p_reporte uuid)
returns integer
language plpgsql security definer set search_path to '' as $$
declare a record; v_sit text; v_n integer;
begin
  select * into a from public._acceso_trabajo();
  if a.rol not in ('PLANIFICADOR', 'SUPERVISOR', 'TECNICO') then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  select r.situacion into v_sit from public.estatus_reportes r
   where r.id = p_reporte and r.empresa_id = a.empresa for update;
  if not found then raise exception 'reporte no existe' using errcode = 'P0002'; end if;
  if v_sit <> 'BORRADOR' then raise exception 'reporte_cerrado' using errcode = 'MT004'; end if;
  insert into public.estatus_reporte_equipos (empresa_id, reporte_id, equipo_id, estado, horas, ubicacion_id, nuevo)
  select a.empresa, p_reporte, e.id, 'OPERATIVO', 0, e.ubicacion_id, true
    from public._estatus_equipos_activos(a.empresa) e
   where not exists (select 1 from public.estatus_reporte_equipos d where d.reporte_id = p_reporte and d.equipo_id = e.id);
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- 11. Eliminar un borrador: solo planificador y solo si nunca se reabrió.
-- E2 agrega: no si tiene un evento de reapertura (en E1 aún no se puede cerrar ni reabrir).
create or replace function public.eliminar_estatus_borrador(p_reporte uuid)
returns void
language plpgsql security definer set search_path to '' as $$
declare a record; r record;
begin
  select * into a from public._acceso_trabajo();
  if a.rol is distinct from 'PLANIFICADOR' then raise exception 'no autorizado' using errcode = '42501'; end if;
  select x.situacion, x.cerrado_en into r from public.estatus_reportes x
   where x.id = p_reporte and x.empresa_id = a.empresa for update;
  if not found then raise exception 'reporte no existe' using errcode = 'P0002'; end if;
  if r.situacion <> 'BORRADOR' then raise exception 'reporte_cerrado' using errcode = 'MT004'; end if;
  delete from public.estatus_reporte_equipos d where d.reporte_id = p_reporte and d.empresa_id = a.empresa;
  delete from public.estatus_reportes x where x.id = p_reporte and x.empresa_id = a.empresa;
end $$;

-- 12. Detalle del día con código, categoría y ubicación (el técnico no lee equipos).
create or replace function public.estatus_detalle(p_reporte uuid)
returns table (
  equipo_id uuid, codigo text, marca text, modelo text, categoria_id uuid, categoria text, categoria_orden integer,
  estado text, horas numeric, motivo text, ubicacion_id uuid, ubicacion text, nuevo boolean,
  ubicacion_maestro text
)
language sql stable security definer set search_path to '' as $$
  select d.equipo_id, e.codigo, e.marca, e.modelo, c.id, c.nombre, c.orden,
         d.estado, d.horas, d.motivo, d.ubicacion_id, u.nombre, d.nuevo, um.nombre
    from public.estatus_reporte_equipos d
    join public.equipos e on e.id = d.equipo_id
    join public.categorias_equipo c on c.id = e.categoria_id
    left join public.ubicaciones u on u.id = d.ubicacion_id
    left join public.ubicaciones um on um.id = e.ubicacion_id
   where d.reporte_id = p_reporte
     and d.empresa_id = (select public.mi_empresa_id())
     and (select public.mi_rol()) in ('PLANIFICADOR', 'SUPERVISOR', 'TECNICO', 'GERENTE')
   order by c.orden nulls last, c.nombre, e.codigo;
$$;

revoke all on function public.crear_estatus_reporte(date), public.guardar_estatus_equipo(uuid, uuid, jsonb),
  public.guardar_estatus_observaciones(uuid, text), public.agregar_estatus_equipos_nuevos(uuid),
  public.eliminar_estatus_borrador(uuid), public.estatus_detalle(uuid) from public, anon;
grant execute on function public.crear_estatus_reporte(date), public.guardar_estatus_equipo(uuid, uuid, jsonb),
  public.guardar_estatus_observaciones(uuid, text), public.agregar_estatus_equipos_nuevos(uuid),
  public.eliminar_estatus_borrador(uuid), public.estatus_detalle(uuid) to authenticated;

-- 13. Respaldo: las dos tablas nuevas (con empresa_id) entran en _tablas_respaldo (reportes.sql punto 6).
CREATE OR REPLACE FUNCTION public._tablas_respaldo()
 RETURNS TABLE(tabla text, nivel text)
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select t, 'EMPRESA' from unnest(array[
    'archivos','backlog_archivos','backlog_firmas','backlog_historial_estados','backlogs','cargos','intervencion_analisis','intervencion_firmas','intervencion_historial_vb',
    'intervencion_materiales','intervencion_pendientes','intervencion_sistemas','intervencion_tareas',
    'categorias_equipo','equipos','estatus_reporte_equipos','estatus_reportes','eventos_neumatico','instalaciones_neumatico','lecturas_horometro',
    'mediciones_neumatico','motivos_parada','motivos_retiro_neumatico','neumaticos','nombres_plan_preventivo',
    'ordenes_trabajo','intervencion_archivos','intervenciones','parametros_neumatico','personas','planes_engrase',
    'planes_preventivos','plantillas_actividades','plantillas_disposicion_neumatico','plantillas_puntos_engrase',
    'posiciones_neumatico','preventivo_actividades','preventivo_archivos','preventivo_firmas',
    'preventivo_historial_estados','preventivo_personal','preventivo_repuestos','preventivos','puntos_engrase',
    'registros_engrase','registros_engrase_puntos','reportes_mantenimiento','requisiciones','secuencias_empresa',
    'sesiones_medicion_neumatico','sistemas_mantenimiento','tipos_grasa','ubicaciones','usuarios']) t
  union all
  select t, 'SUPERADMIN' from unnest(array['avisos_membresia','eventos_auditoria','membresias','pagos']) t
$function$;

-- 14. (2026-12-08, con OK) Cambiar solo «Estatus de equipos» también sube la versión del equipo
-- (bloqueo optimista del formulario de Equipos). Igual que antes salvo la columna agregada.
CREATE OR REPLACE FUNCTION public.equipos_antes_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if pg_trigger_depth() = 1 and (new.horometro_actual is distinct from old.horometro_actual
      or new.horometro_actual_en is distinct from old.horometro_actual_en) then
    raise exception 'el horómetro solo cambia con una lectura' using errcode = '42501';
  end if;
  if (new.codigo, new.marca, new.modelo, new.numero_serie, new.categoria_id, new.ubicacion_id,
      new.estado_operativo, new.id_externo, new.estado_movilizacion, new.eliminado_en,
      new.incluir_en_estatus)
     is distinct from
     (old.codigo, old.marca, old.modelo, old.numero_serie, old.categoria_id, old.ubicacion_id,
      old.estado_operativo, old.id_externo, old.estado_movilizacion, old.eliminado_en,
      old.incluir_en_estatus) then
    new.version := old.version + 1;
  else
    new.version := old.version;
  end if;
  return new;
end $function$;
