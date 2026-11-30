-- Fase 2 (2026-11-30): supervisor asignado y visibilidad por rol en Registro de intervenciones.
-- Planificador y gerente ven toda la empresa; los demás, lo que crearon, donde son responsables o donde son el supervisor asignado.
-- El ranking de fallas sigue sumando toda la empresa (solo equipo y horas).
begin;
alter table public.intervenciones add column supervisor_id uuid,
  add constraint intervenciones_supervisor_id_empresa_id_fkey foreign key (supervisor_id, empresa_id) references public.usuarios(id, empresa_id);
create index intervenciones_supervisor on public.intervenciones (supervisor_id) where supervisor_id is not null;

create function public._ve_intervencion(p_creado uuid, p_resp uuid, p_sup uuid)
 returns boolean language sql stable set search_path to '' as $f$
  select (select public.mi_rol()) in ('PLANIFICADOR','GERENTE')
      or p_creado = (select auth.uid())
      or p_sup = (select auth.uid())
      or (p_resp is not null and p_resp = (select public.mi_persona_id()))
$f$;
revoke all on function public._ve_intervencion(uuid, uuid, uuid) from public, anon;
grant execute on function public._ve_intervencion(uuid, uuid, uuid) to authenticated, service_role;

drop policy intervenciones_leer on public.intervenciones;
create policy intervenciones_leer on public.intervenciones for select to authenticated using (
  empresa_id = (select public.mi_empresa_id())
  and (select public.mi_rol()) in ('PLANIFICADOR','SUPERVISOR','TECNICO','GERENTE')
  and public._ve_intervencion(creado_por, responsable_id, supervisor_id));
drop policy intervencion_archivos_leer on public.intervencion_archivos;
create policy intervencion_archivos_leer on public.intervencion_archivos for select to authenticated using (
  empresa_id = (select public.mi_empresa_id())
  and exists (select 1 from public.intervenciones i where i.id = intervencion_id));

drop function public.intervenciones_reporte(date, date, boolean, uuid, uuid);
CREATE OR REPLACE FUNCTION public.intervenciones_reporte(p_desde date, p_hasta date, p_abiertas boolean DEFAULT false, p_id uuid DEFAULT NULL::uuid, p_equipo uuid DEFAULT NULL::uuid)
 RETURNS TABLE(id uuid, codigo text, equipo_id uuid, equipo text, motivo_codigo text, motivo text, es_planificado boolean, inicio text, fin text, duracion_horas numeric, horometro_inicio numeric, horometro_fin numeric, responsable_id uuid, responsable text, descripcion text, hallazgo text, area_demora text, area_parada text, estado text, cruce_confirmado boolean, backlog_id uuid, backlog_codigo text, version integer, creado_por uuid, supervisor_id uuid)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_empresa uuid := (select public.mi_empresa_id()); v_zona text;
begin
  if v_empresa is null or (select public.mi_rol()) not in ('PLANIFICADOR','SUPERVISOR','TECNICO','GERENTE') then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  if p_id is null and (p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 366) then
    raise exception 'rango_no_valido' using errcode = '22023';
  end if;
  select zona_horaria into v_zona from public.empresas where empresas.id = v_empresa;
  return query
  select p.id, p.codigo, p.equipo_id, e.codigo, m.codigo, m.nombre, p.es_planificado,
    to_char(p.inicio at time zone v_zona, 'YYYY-MM-DD"T"HH24:MI'), to_char(p.fin at time zone v_zona, 'YYYY-MM-DD"T"HH24:MI'),
    p.duracion_horas, p.horometro_inicio, p.horometro_fin, p.responsable_id,
    coalesce(pe.nombres || ' ' || pe.apellidos, p.responsable_externo), p.descripcion, p.hallazgo, ad.nombre, ap.nombre,
    p.estado, p.cruce_confirmado, b.id, b.codigo, p.version, p.creado_por, p.supervisor_id
  from public.intervenciones p
  join public.equipos e on e.id = p.equipo_id
  join public.motivos_parada m on m.id = p.motivo_id
  left join public.personas pe on pe.id = p.responsable_id
  left join public.areas_responsables ad on ad.id = p.area_demora_id
  left join public.areas_responsables ap on ap.id = p.area_parada_id
  left join public.backlogs b on b.intervencion_id = p.id and b.eliminado_en is null
  where p.empresa_id = v_empresa and p.eliminado_en is null
    and public._ve_intervencion(p.creado_por, p.responsable_id, p.supervisor_id)
    and (p_id is null or p.id = p_id)
    and (p_equipo is null or p.equipo_id = p_equipo)
    and (p_id is not null
      or (p.inicio at time zone v_zona)::date between p_desde and p_hasta
      or (p_abiertas and p.estado = 'ABIERTA'))
  order by p.inicio, p.codigo
  limit 5000;
end $function$
;
revoke all on function public.intervenciones_reporte(date, date, boolean, uuid, uuid) from public, anon;
grant execute on function public.intervenciones_reporte(date, date, boolean, uuid, uuid) to authenticated, service_role;

create function public.intervenciones_ranking(p_desde date, p_hasta date)
 returns table(equipo_id uuid, equipo text, es_planificado boolean, inicio text, duracion_horas numeric)
 language plpgsql stable security definer set search_path to '' as $f$
declare v_empresa uuid := (select public.mi_empresa_id()); v_zona text;
begin
  if v_empresa is null or (select public.mi_rol()) not in ('PLANIFICADOR','SUPERVISOR','TECNICO','GERENTE') then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 366 then
    raise exception 'rango_no_valido' using errcode = '22023';
  end if;
  select zona_horaria into v_zona from public.empresas where empresas.id = v_empresa;
  return query
  select p.equipo_id, e.codigo, p.es_planificado, to_char(p.inicio at time zone v_zona, 'YYYY-MM-DD"T"HH24:MI'), p.duracion_horas
  from public.intervenciones p join public.equipos e on e.id = p.equipo_id
  where p.empresa_id = v_empresa and p.eliminado_en is null and not p.es_planificado
    and (p.inicio at time zone v_zona)::date between p_desde and p_hasta
  limit 5000;
end $f$;
revoke all on function public.intervenciones_ranking(date, date) from public, anon;
grant execute on function public.intervenciones_ranking(date, date) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.cerrar_intervencion(p_intervencion uuid, p_datos jsonb, p_fotos text[], p_confirmar_cruce boolean, p_clave uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a record; p record; v_fin timestamptz; v_horo numeric := (p_datos->>'horometro_fin')::numeric;
  v_dem uuid := nullif(p_datos->>'area_demora_id','')::uuid; v_par uuid := nullif(p_datos->>'area_parada_id','')::uuid;
  v_cruce boolean; v_fotos int; r text;
begin
  select * into a from public._acceso_trabajo();
  if a.rol not in ('PLANIFICADOR','SUPERVISOR','TECNICO') then raise exception 'no autorizado' using errcode = '42501'; end if;
  select * into p from public.intervenciones where id = p_intervencion and empresa_id = a.empresa and eliminado_en is null for update;
  if not found then raise exception 'intervencion no existe' using errcode = 'P0002'; end if;
  -- Solo la cierra quien la creó o su responsable; el planificador, cualquiera.
  if a.rol <> 'PLANIFICADOR' and p.creado_por is distinct from a.uid and p.responsable_id is distinct from a.persona then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  if p.clave_cierre = p_clave then return; end if;
  if p.estado <> 'ABIERTA' then raise exception 'estado_cambio' using errcode = 'MT004'; end if;
  v_fin := (p_datos->>'fin')::timestamp at time zone a.zona;
  if v_fin <= p.inicio then raise exception 'salida_antes' using errcode = '23514'; end if;
  if v_fin > now() then raise exception 'fecha_futura' using errcode = '23514'; end if;
  if v_horo < p.horometro_inicio then raise exception 'horometro_baja' using errcode = '23514'; end if;
  if v_dem is not null then
    perform 1 from public.areas_responsables where id = v_dem and empresa_id = a.empresa and tipo = 'DEMORA' and activo;
    if not found then raise exception 'area_no_valida' using errcode = '23503'; end if;
  end if;
  if v_par is not null then
    perform 1 from public.areas_responsables where id = v_par and empresa_id = a.empresa and tipo = 'PARADA' and activo;
    if not found then raise exception 'area_no_valida' using errcode = '23503'; end if;
  end if;
  select count(*) into v_fotos from public.intervencion_archivos where intervencion_id = p.id;
  if v_fotos + coalesce(array_length(p_fotos, 1), 0) > 5 then raise exception 'fotos_maximo' using errcode = '23514'; end if;
  v_cruce := public._intervencion_cruce(a.empresa, p.equipo_id, p.inicio, v_fin, p.id);
  if v_cruce and not coalesce(p_confirmar_cruce, false) then raise exception 'cruce' using errcode = 'MT005'; end if;
  foreach r in array coalesce(p_fotos, '{}') loop
    insert into public.intervencion_archivos (empresa_id, intervencion_id, archivo_id, creado_por)
    values (a.empresa, p.id, public._registrar_archivo(a.empresa, a.uid, r), a.uid);
  end loop;
  update public.intervenciones set estado = 'CERRADA', fin = v_fin, horometro_fin = v_horo,
    descripcion = nullif(btrim(p_datos->>'descripcion'), ''), hallazgo = nullif(btrim(p_datos->>'hallazgo'), ''),
    area_demora_id = v_dem, area_parada_id = v_par, cruce_confirmado = p.cruce_confirmado or v_cruce,
    clave_cierre = p_clave, cerrado_por = a.uid, cerrado_en = now(),
    version = version + 1, actualizado_en = now(), actualizado_por = a.uid
   where id = p.id;
  perform public._intervencion_lectura(a.empresa, p.equipo_id, v_horo, (v_fin at time zone a.zona)::date, p.id);
  perform public._intervencion_estado_equipo(a.empresa, p.equipo_id);
end $function$
;
CREATE OR REPLACE FUNCTION public.importar_intervenciones(p_filas jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a record; f jsonb; v_res jsonb := '[]'::jsonb; v_equipo uuid; v_motivo uuid; v_plan boolean; v_resp record;
  v_dem uuid; v_par uuid; v_inicio timestamptz; v_fin timestamptz; v_id uuid; v_cruce boolean; v_backlog boolean; v_codigo text;
begin
  select * into a from public._acceso_trabajo();
  if a.rol <> 'PLANIFICADOR' then raise exception 'no autorizado' using errcode = '42501'; end if;
  if jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) > 1000 then
    raise exception 'demasiadas filas' using errcode = '22023';
  end if;
  for f in select * from jsonb_array_elements(p_filas) loop
    if exists (select 1 from public.intervenciones where empresa_id = a.empresa and id_importacion = btrim(f->>'id_importacion')) then
      v_res := v_res || jsonb_build_object('fila', f->'fila', 'accion', 'OMITIDO');
      continue;
    end if;
    select id into v_equipo from public.equipos where empresa_id = a.empresa and upper(codigo) = upper(f->>'equipo') and eliminado_en is null;
    if not found then v_res := v_res || jsonb_build_object('fila', f->'fila', 'error', 'EQUIPO'); continue; end if;
    select id, es_planificado and codigo <> 'MCI' into v_motivo, v_plan from public.motivos_parada
     where empresa_id = a.empresa and activo
       and (codigo = upper(btrim(f->>'motivo')) or public.normalizar_nombre(nombre) = public.normalizar_nombre(f->>'motivo'))
     limit 1;
    if not found then v_res := v_res || jsonb_build_object('fila', f->'fila', 'error', 'MOTIVO'); continue; end if;
    select id into v_dem from public.areas_responsables where empresa_id = a.empresa and activo and tipo = 'DEMORA'
      and public.normalizar_nombre(nombre) = public.normalizar_nombre(f->>'area_demora');
    select id into v_par from public.areas_responsables where empresa_id = a.empresa and activo and tipo = 'PARADA'
      and public.normalizar_nombre(nombre) = public.normalizar_nombre(f->>'area_parada');
    if (nullif(btrim(f->>'area_demora'), '') is not null and v_dem is null) or (nullif(btrim(f->>'area_parada'), '') is not null and v_par is null) then
      v_res := v_res || jsonb_build_object('fila', f->'fila', 'error', 'AREA'); continue;
    end if;
    select * into v_resp from public._intervencion_responsable(a.empresa, f->>'responsable');
    v_backlog := false;
    begin
      v_inicio := (f->>'inicio')::timestamp at time zone a.zona;
      v_fin := (f->>'fin')::timestamp at time zone a.zona;
      if v_fin > now() then raise exception 'fecha_futura' using errcode = '23514'; end if;
      v_cruce := public._intervencion_cruce(a.empresa, v_equipo, v_inicio, v_fin, null);
      insert into public.intervenciones (empresa_id, codigo, equipo_id, motivo_id, es_planificado, inicio, fin, horometro_inicio, horometro_fin,
        responsable_id, responsable_externo, descripcion, hallazgo, area_demora_id, area_parada_id, estado, cruce_confirmado,
        id_importacion, cerrado_por, cerrado_en, creado_por, actualizado_por)
      values (a.empresa, public.siguiente_codigo(a.empresa, 'INTERVENCION'), v_equipo, v_motivo, v_plan, v_inicio, v_fin,
        (f->>'horometro_inicio')::numeric, (f->>'horometro_fin')::numeric, v_resp.id, v_resp.externo,
        nullif(btrim(f->>'descripcion'), ''), nullif(btrim(f->>'hallazgo'), ''), v_dem, v_par, 'CERRADA', v_cruce,
        btrim(f->>'id_importacion'), a.uid, now(), a.uid, a.uid)
      returning id, codigo into v_id, v_codigo;
      perform public._intervencion_lectura(a.empresa, v_equipo, (f->>'horometro_fin')::numeric, (v_fin at time zone a.zona)::date, v_id);
    exception
      when unique_violation then
        v_res := v_res || jsonb_build_object('fila', f->'fila', 'error', 'DUPLICADO'); continue;
      when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range
        or foreign_key_violation or invalid_datetime_format or datetime_field_overflow or sqlstate 'MT002' then
        v_res := v_res || jsonb_build_object('fila', f->'fila', 'error', 'DATOS'); continue;
    end;
    -- El hallazgo crea su backlog; si el equipo ya no está movilizado, la intervención entra igual sin backlog.
    if nullif(btrim(f->>'hallazgo'), '') is not null then
      begin
        perform public.crear_backlog(jsonb_build_object('equipo_id', v_equipo, 'intervencion_id', v_id,
          'componente', left('Hallazgo ' || v_codigo, 120), 'criticidad', 'MEDIA', 'descripcion', left(btrim(f->>'hallazgo'), 1000),
          'fecha_observacion', (v_fin at time zone a.zona)::date, 'fecha_programada', (now() at time zone a.zona)::date), '{}', v_id);
        v_backlog := true;
      exception when others then v_backlog := false;
      end;
    end if;
    v_res := v_res || jsonb_build_object('fila', f->'fila', 'accion', 'CREADO', 'cruce', v_cruce, 'backlog', v_backlog);
  end loop;
  return v_res;
end $function$
;
CREATE OR REPLACE FUNCTION public.crear_backlog(p_datos jsonb, p_fotos text[], p_clave uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a record; v_id uuid; v_equipo uuid := (p_datos->>'equipo_id')::uuid; v_sistema uuid := nullif(p_datos->>'sistema_id','')::uuid; r text;
  v_act uuid := nullif(p_datos->>'actividad_id','')::uuid; v_prev uuid; v_par uuid := nullif(p_datos->>'intervencion_id','')::uuid;
begin
  select * into a from public._acceso_trabajo();
  if a.rol not in ('PLANIFICADOR','SUPERVISOR','TECNICO') then raise exception 'no autorizado' using errcode = '42501'; end if;
  v_id := public._ya_aplicado(a.empresa, p_clave);
  if v_id is not null then return v_id; end if;
  if coalesce(array_length(p_fotos, 1), 0) > 3 then raise exception 'fotos_maximo' using errcode = '23514'; end if;
  if v_act is not null then
    select pa.preventivo_id into v_prev from public.preventivo_actividades pa join public.preventivos p on p.id = pa.preventivo_id
     where pa.id = v_act and pa.empresa_id = a.empresa and pa.resultado = 'OBSERVADO' and pa.backlog_id is null
       and p.equipo_id = v_equipo and p.eliminado_en is null
     for update of pa;
    if not found then raise exception 'actividad_no_valida' using errcode = '23514'; end if;
  end if;
  if v_par is not null then
    perform 1 from public.intervenciones pr where pr.id = v_par and pr.empresa_id = a.empresa and pr.equipo_id = v_equipo and pr.eliminado_en is null
      and public._ve_intervencion(pr.creado_por, pr.responsable_id, pr.supervisor_id)
      and not exists (select 1 from public.backlogs b where b.intervencion_id = v_par)
      for update of pr;
    if not found then raise exception 'intervencion_no_valida' using errcode = '23514'; end if;
  end if;
  perform 1 from public.equipos where id = v_equipo and empresa_id = a.empresa and eliminado_en is null and estado_movilizacion <> 'DESMOVILIZADO';
  if not found then raise exception 'equipo_no_valido' using errcode = '23503'; end if;
  if v_sistema is not null then
    perform 1 from public.sistemas_mantenimiento where id = v_sistema and empresa_id = a.empresa and activo;
    if not found then raise exception 'sistema_no_valido' using errcode = '23503'; end if;
  end if;
  if (p_datos->>'fecha_observacion')::date > (now() at time zone a.zona)::date then
    raise exception 'fecha_futura' using errcode = '23514';
  end if;
  insert into public.backlogs (empresa_id, codigo, equipo_id, sistema_id, componente, criticidad, descripcion,
    fecha_observacion, fecha_programada, costo_estimado, origen, preventivo_id, intervencion_id, creado_por, actualizado_por)
  values (a.empresa, public.siguiente_codigo(a.empresa, 'BACKLOG'), v_equipo, v_sistema, p_datos->>'componente',
    p_datos->>'criticidad', p_datos->>'descripcion', (p_datos->>'fecha_observacion')::date,
    (p_datos->>'fecha_programada')::date, coalesce((p_datos->>'costo_estimado')::numeric, 0),
    case when v_prev is not null then 'PREVENTIVO' when v_par is not null then 'INTERVENCION' else 'MANUAL' end, v_prev, v_par, a.uid, a.uid)
  returning id into v_id;
  if v_act is not null then
    update public.preventivo_actividades set backlog_id = v_id where id = v_act;
  end if;
  foreach r in array coalesce(p_fotos, '{}') loop
    insert into public.backlog_archivos (empresa_id, backlog_id, archivo_id, rol, creado_por)
    values (a.empresa, v_id, public._registrar_archivo(a.empresa, a.uid, r), 'ANTES', a.uid);
  end loop;
  perform public._historial(a.empresa, v_id, 'CREAR', null, 'PENDIENTE', null, a.uid, p_clave);
  return v_id;
end $function$
;
commit;
