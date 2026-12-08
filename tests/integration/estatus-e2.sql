-- Estatus de equipos · E2: cerrar el día con V°B°, reabrir con motivo y auditoría (solo se agrega).
-- Aplicado con execute_sql (sin migraciones). Solo agrega; reemplaza funciones del propio módulo (E1).

-- 1. Auditoría de reaperturas y recierres. Las fotos (antes/después) guardan solo ids y los datos del día;
--    el código del equipo sale por join al leerlas. Sin update ni delete: solo se agrega.
create table public.estatus_auditoria (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id),
  reporte_id uuid not null,
  accion text not null check (accion in ('REAPERTURA', 'RECIERRE')),
  persona_id uuid not null,
  motivo text check (motivo is null or length(motivo) <= 500),
  antes jsonb,
  despues jsonb,
  creado_en timestamptz not null default clock_timestamp(),  -- no now(): dentro de una transacción empataría el orden
  check (accion <> 'REAPERTURA' or length(btrim(coalesce(motivo, ''))) >= 5),
  foreign key (reporte_id, empresa_id) references public.estatus_reportes (id, empresa_id),
  foreign key (persona_id, empresa_id) references public.personas (id, empresa_id)
);
create index estatus_auditoria_reporte_idx on public.estatus_auditoria (reporte_id, creado_en);

create or replace function public.estatus_auditoria_inmutable()
returns trigger language plpgsql set search_path to '' as $$
begin
  raise exception 'la auditoría solo se agrega' using errcode = '42501';
end $$;
create trigger estatus_auditoria_inmutable before update or delete on public.estatus_auditoria
  for each row execute function public.estatus_auditoria_inmutable();

alter table public.estatus_auditoria enable row level security;
revoke all on public.estatus_auditoria from anon, authenticated;
grant select on public.estatus_auditoria to authenticated;
create policy estatus_auditoria_leer on public.estatus_auditoria for select to authenticated
  using (empresa_id = (select public.mi_empresa_id())
    and (select public.mi_rol()) in ('PLANIFICADOR', 'SUPERVISOR'));

-- 2. Foto del día: quién cerró, V°B° y el estado de cada equipo (solo ids y datos propios del día).
create or replace function public._estatus_foto(p_reporte uuid)
returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'cerrado_por', r.cerrado_por, 'cerrado_en', r.cerrado_en, 'vb_persona_id', r.vb_persona_id,
    'equipos', coalesce((select jsonb_agg(jsonb_build_object(
        'equipo_id', d.equipo_id, 'estado', d.estado, 'horas', d.horas,
        'motivo', d.motivo, 'ubicacion_id', d.ubicacion_id) order by d.equipo_id)
      from public.estatus_reporte_equipos d where d.reporte_id = r.id), '[]'::jsonb))
  from public.estatus_reportes r where r.id = p_reporte;
$$;
revoke all on function public._estatus_foto(uuid) from public, anon, authenticated;

-- 3. Cerrar el día. V°B° opcional: solo un supervisor activo con firma; si no es quien cierra,
--    hace falta la confirmación de autorización.
create or replace function public.cerrar_estatus_reporte(p_reporte uuid, p_vb_persona uuid, p_autorizado boolean)
returns void
language plpgsql security definer set search_path to '' as $$
declare a record; v_sit text; v_antes jsonb;
begin
  select * into a from public._acceso_trabajo();
  if a.rol not in ('PLANIFICADOR', 'SUPERVISOR') then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  select r.situacion into v_sit from public.estatus_reportes r
   where r.id = p_reporte and r.empresa_id = a.empresa for update;
  if not found then raise exception 'reporte no existe' using errcode = 'P0002'; end if;
  if v_sit <> 'BORRADOR' then raise exception 'reporte_cerrado' using errcode = 'MT004'; end if;
  if not exists (select 1 from public.estatus_reporte_equipos d where d.reporte_id = p_reporte) then
    raise exception 'sin_equipos' using errcode = '23514';
  end if;
  -- Parado: motivo y horas obligatorios (disponible = 0 h y horas ≥ 0 ya los exige la tabla).
  if exists (select 1 from public.estatus_reporte_equipos d
              where d.reporte_id = p_reporte and d.estado in ('INOPERATIVO', 'CON_PARO')
                and (d.horas is null or coalesce(btrim(d.motivo), '') = '')) then
    raise exception 'datos_faltantes' using errcode = '23514';
  end if;
  if p_vb_persona is not null then
    if not exists (select 1 from public.usuarios u join public.personas p on p.id = u.persona_id
                    where u.persona_id = p_vb_persona and u.empresa_id = a.empresa and u.rol = 'SUPERVISOR'
                      and u.estado = 'ACTIVA' and p.estado = 'ACTIVA') then
      raise exception 'vb_no_valido' using errcode = '23514';
    end if;
    if (select p.firma_archivo_id from public.personas p where p.id = p_vb_persona) is null then
      raise exception 'vb_sin_firma' using errcode = '23514';
    end if;
    if p_vb_persona <> a.persona and not coalesce(p_autorizado, false) then
      raise exception 'autorizacion_obligatoria' using errcode = '23514';
    end if;
  end if;

  update public.estatus_reportes r
     set situacion = 'CERRADO', cerrado_por = a.persona, cerrado_en = now(),
         vb_persona_id = p_vb_persona,
         vb_insertado_por = case when p_vb_persona is not null and p_vb_persona <> a.persona then a.persona end
   where r.id = p_reporte;
  update public.estatus_reporte_equipos d set nuevo = false where d.reporte_id = p_reporte and d.nuevo;

  -- Recierre: queda cómo estaba al reabrir y cómo quedó (las diferencias las arma la app).
  select x.antes into v_antes from public.estatus_auditoria x
   where x.reporte_id = p_reporte and x.accion = 'REAPERTURA' order by x.creado_en desc limit 1;
  if found then
    insert into public.estatus_auditoria (empresa_id, reporte_id, accion, persona_id, antes, despues)
    values (a.empresa, p_reporte, 'RECIERRE', a.persona, v_antes, public._estatus_foto(p_reporte));
  end if;
end $$;

-- 4. Reabrir con motivo (5 a 500). Guarda la foto de cómo estaba y borra el V°B°.
create or replace function public.reabrir_estatus_reporte(p_reporte uuid, p_motivo text)
returns void
language plpgsql security definer set search_path to '' as $$
declare a record; v_sit text; v_motivo text := btrim(coalesce(p_motivo, ''));
begin
  select * into a from public._acceso_trabajo();
  if a.rol not in ('PLANIFICADOR', 'SUPERVISOR') then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  select r.situacion into v_sit from public.estatus_reportes r
   where r.id = p_reporte and r.empresa_id = a.empresa for update;
  if not found then raise exception 'reporte no existe' using errcode = 'P0002'; end if;
  if v_sit <> 'CERRADO' then raise exception 'reporte_no_cerrado' using errcode = 'MT004'; end if;
  if length(v_motivo) < 5 then raise exception 'motivo_obligatorio' using errcode = '23514'; end if;
  if length(v_motivo) > 500 then raise exception 'motivo_largo' using errcode = '23514'; end if;

  insert into public.estatus_auditoria (empresa_id, reporte_id, accion, persona_id, motivo, antes)
  values (a.empresa, p_reporte, 'REAPERTURA', a.persona, v_motivo, public._estatus_foto(p_reporte));
  update public.estatus_reportes r
     set situacion = 'BORRADOR', cerrado_por = null, cerrado_en = null, vb_persona_id = null, vb_insertado_por = null
   where r.id = p_reporte;
end $$;

-- 5. Eliminar borrador: además, nunca si fue reabierto (tiene auditoría).
create or replace function public.eliminar_estatus_borrador(p_reporte uuid)
returns void
language plpgsql security definer set search_path to '' as $$
declare a record; r record;
begin
  select * into a from public._acceso_trabajo();
  if a.rol is distinct from 'PLANIFICADOR' then raise exception 'no autorizado' using errcode = '42501'; end if;
  select x.situacion into r from public.estatus_reportes x
   where x.id = p_reporte and x.empresa_id = a.empresa for update;
  if not found then raise exception 'reporte no existe' using errcode = 'P0002'; end if;
  if r.situacion <> 'BORRADOR' then raise exception 'reporte_cerrado' using errcode = 'MT004'; end if;
  if exists (select 1 from public.estatus_auditoria x where x.reporte_id = p_reporte) then
    raise exception 'fue_reabierto' using errcode = 'MT004';
  end if;
  delete from public.estatus_reporte_equipos d where d.reporte_id = p_reporte and d.empresa_id = a.empresa;
  delete from public.estatus_reportes x where x.id = p_reporte and x.empresa_id = a.empresa;
end $$;

-- 6. Cabecera del día con nombres (por join) para los 4 roles: el técnico no lee personas.
create or replace function public.estatus_reporte(p_fecha date)
returns table (
  id uuid, fecha date, situacion text, observaciones text, reporte_base_id uuid, base_fecha date,
  cerrado_en timestamptz, cerrado_por text, vb_persona_id uuid, vb_nombre text, vb_insertado_por text,
  reabierto boolean
)
language sql stable security definer set search_path to '' as $$
  select r.id, r.fecha, r.situacion, r.observaciones, r.reporte_base_id, b.fecha, r.cerrado_en,
         pc.nombres || ' ' || pc.apellidos, r.vb_persona_id, pv.nombres || ' ' || pv.apellidos,
         pi.nombres || ' ' || pi.apellidos,
         exists (select 1 from public.estatus_auditoria x where x.reporte_id = r.id)
    from public.estatus_reportes r
    left join public.estatus_reportes b on b.id = r.reporte_base_id
    left join public.personas pc on pc.id = r.cerrado_por
    left join public.personas pv on pv.id = r.vb_persona_id
    left join public.personas pi on pi.id = r.vb_insertado_por
   where r.fecha = p_fecha and r.empresa_id = (select public.mi_empresa_id())
     and (select public.mi_rol()) in ('PLANIFICADOR', 'SUPERVISOR', 'TECNICO', 'GERENTE');
$$;

-- 7. Quiénes pueden figurar en el V°B°: supervisores activos (con o sin firma; sin firma, no se eligen).
create or replace function public.estatus_supervisores()
returns table (persona_id uuid, nombre text, cargo text, tiene_firma boolean)
language sql stable security definer set search_path to '' as $$
  select pe.id, pe.nombres || ' ' || pe.apellidos, c.nombre, pe.firma_archivo_id is not null
    from public.usuarios u join public.personas pe on pe.id = u.persona_id
    left join public.cargos c on c.id = pe.cargo_id
   where u.empresa_id = (select public.mi_empresa_id()) and u.rol = 'SUPERVISOR'
     and u.estado = 'ACTIVA' and pe.estado = 'ACTIVA'
     and (select public.mi_rol()) in ('PLANIFICADOR', 'SUPERVISOR')
   order by pe.apellidos, pe.nombres;
$$;

-- 8. Auditoría de un día con el nombre de quien actuó y los códigos de los equipos de las fotos.
create or replace function public.estatus_auditoria_de(p_reporte uuid)
returns table (accion text, creado_en timestamptz, persona text, motivo text, antes jsonb, despues jsonb, codigos jsonb)
language sql stable security definer set search_path to '' as $$
  select x.accion, x.creado_en, p.nombres || ' ' || p.apellidos, x.motivo, x.antes, x.despues,
         (select coalesce(jsonb_object_agg(e.id, e.codigo), '{}'::jsonb) from public.equipos e
           where e.id in (select (j ->> 'equipo_id')::uuid
                            from jsonb_array_elements(coalesce(x.antes -> 'equipos', '[]'::jsonb)
                                                   || coalesce(x.despues -> 'equipos', '[]'::jsonb)) j))
    from public.estatus_auditoria x join public.personas p on p.id = x.persona_id
   where x.reporte_id = p_reporte and x.empresa_id = (select public.mi_empresa_id())
     and (select public.mi_rol()) in ('PLANIFICADOR', 'SUPERVISOR')
   order by x.creado_en;
$$;

revoke all on function public.cerrar_estatus_reporte(uuid, uuid, boolean), public.reabrir_estatus_reporte(uuid, text),
  public.estatus_reporte(date), public.estatus_supervisores(), public.estatus_auditoria_de(uuid) from public, anon;
grant execute on function public.cerrar_estatus_reporte(uuid, uuid, boolean), public.reabrir_estatus_reporte(uuid, text),
  public.estatus_reporte(date), public.estatus_supervisores(), public.estatus_auditoria_de(uuid) to authenticated;

-- 9. Respaldo: estatus_auditoria (con empresa_id) entra en _tablas_respaldo.
CREATE OR REPLACE FUNCTION public._tablas_respaldo()
 RETURNS TABLE(tabla text, nivel text)
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select t, 'EMPRESA' from unnest(array[
    'archivos','backlog_archivos','backlog_firmas','backlog_historial_estados','backlogs','cargos','intervencion_analisis','intervencion_firmas','intervencion_historial_vb',
    'intervencion_materiales','intervencion_pendientes','intervencion_sistemas','intervencion_tareas',
    'categorias_equipo','equipos','estatus_auditoria','estatus_reporte_equipos','estatus_reportes','eventos_neumatico','instalaciones_neumatico','lecturas_horometro',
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
