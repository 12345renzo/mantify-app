-- Renombre Paradas → Intervenciones (tarea 0.4). Una transacción: si algo falla, no cambia nada.
begin;
alter table public.paradas rename to intervenciones;
alter table public.parada_archivos rename to intervencion_archivos;
alter table public.intervencion_archivos rename column parada_id to intervencion_id;
alter table public.backlogs rename column parada_id to intervencion_id;
alter table public.intervenciones rename constraint paradas_equipo_id_empresa_id_fkey to intervenciones_equipo_id_empresa_id_fkey;
alter table public.intervenciones rename constraint paradas_motivo_id_empresa_id_fkey to intervenciones_motivo_id_empresa_id_fkey;
alter table public.intervenciones rename constraint paradas_horometro_inicio_check to intervenciones_horometro_inicio_check;
alter table public.intervenciones rename constraint paradas_horometro_fin_check to intervenciones_horometro_fin_check;
alter table public.intervenciones rename constraint paradas_responsable_externo_check to intervenciones_responsable_externo_check;
alter table public.intervenciones rename constraint paradas_descripcion_check to intervenciones_descripcion_check;
alter table public.intervenciones rename constraint paradas_hallazgo_check to intervenciones_hallazgo_check;
alter table public.intervenciones rename constraint paradas_estado_check to intervenciones_estado_check;
alter table public.intervenciones rename constraint paradas_responsable_id_empresa_id_fkey to intervenciones_responsable_id_empresa_id_fkey;
alter table public.intervenciones rename constraint paradas_area_demora_id_empresa_id_fkey to intervenciones_area_demora_id_empresa_id_fkey;
alter table public.intervenciones rename constraint paradas_id_importacion_check to intervenciones_id_importacion_check;
alter table public.intervenciones rename constraint paradas_check to intervenciones_check;
alter table public.intervenciones rename constraint paradas_check1 to intervenciones_check1;
alter table public.intervenciones rename constraint paradas_check2 to intervenciones_check2;
alter table public.intervenciones rename constraint paradas_check3 to intervenciones_check3;
alter table public.intervenciones rename constraint paradas_check4 to intervenciones_check4;
alter table public.intervenciones rename constraint paradas_pkey to intervenciones_pkey;
alter table public.intervenciones rename constraint paradas_id_empresa_id_key to intervenciones_id_empresa_id_key;
alter table public.intervenciones rename constraint paradas_empresa_id_codigo_key to intervenciones_empresa_id_codigo_key;
alter table public.intervenciones rename constraint paradas_empresa_id_id_importacion_key to intervenciones_empresa_id_id_importacion_key;
alter table public.intervenciones rename constraint paradas_empresa_id_clave_key to intervenciones_empresa_id_clave_key;
alter table public.intervenciones rename constraint paradas_empresa_id_fkey to intervenciones_empresa_id_fkey;
alter table public.intervenciones rename constraint paradas_area_parada_id_empresa_id_fkey to intervenciones_area_parada_id_empresa_id_fkey;
alter table public.intervenciones rename constraint paradas_cerrado_por_empresa_id_fkey to intervenciones_cerrado_por_empresa_id_fkey;
alter table public.intervenciones rename constraint paradas_creado_por_empresa_id_fkey to intervenciones_creado_por_empresa_id_fkey;
alter table public.intervenciones rename constraint paradas_actualizado_por_empresa_id_fkey to intervenciones_actualizado_por_empresa_id_fkey;
alter table public.intervencion_archivos rename constraint parada_archivos_pkey to intervencion_archivos_pkey;
alter table public.intervencion_archivos rename constraint parada_archivos_empresa_id_fkey to intervencion_archivos_empresa_id_fkey;
alter table public.intervencion_archivos rename constraint parada_archivos_parada_id_empresa_id_fkey to intervencion_archivos_intervencion_id_empresa_id_fkey;
alter table public.intervencion_archivos rename constraint parada_archivos_archivo_id_empresa_id_fkey to intervencion_archivos_archivo_id_empresa_id_fkey;
alter table public.backlogs rename constraint backlogs_parada_id_empresa_id_fkey to backlogs_intervencion_id_empresa_id_fkey;
alter index public.paradas_abiertas rename to intervenciones_abiertas;
alter index public.paradas_duplicado rename to intervenciones_duplicado;
alter index public.paradas_empresa_inicio rename to intervenciones_empresa_inicio;
alter index public.paradas_equipo_inicio rename to intervenciones_equipo_inicio;
alter index public.parada_archivos_parada rename to intervencion_archivos_intervencion;
alter index public.backlogs_parada rename to backlogs_intervencion;
alter policy paradas_leer on public.intervenciones rename to intervenciones_leer;
alter policy parada_archivos_leer on public.intervencion_archivos rename to intervencion_archivos_leer;
-- valores de texto: origen de backlogs y lecturas, tipo de secuencia
alter table public.backlogs drop constraint backlogs_origen_check, drop constraint backlogs_check5;
update public.backlogs set origen = 'INTERVENCION' where origen = 'PARADA';
alter table public.backlogs add constraint backlogs_origen_check check (origen = any (array['MANUAL','INTERVENCION','PREVENTIVO','IMPORTACION'])),
  add constraint backlogs_check5 check ((intervencion_id is null) = (origen <> 'INTERVENCION'));
alter table public.lecturas_horometro drop constraint lecturas_horometro_origen_tipo_check;
update public.lecturas_horometro set origen_tipo = 'INTERVENCION' where origen_tipo = 'PARADA';
alter table public.lecturas_horometro add constraint lecturas_horometro_origen_tipo_check check (origen_tipo = any (array['MANUAL','IMPORTACION','BACKLOG','PREVENTIVO','INTERVENCION','ENGRASE','NEUMATICO']));
alter table public.secuencias_empresa drop constraint secuencias_empresa_tipo_check;
-- las paradas antiguas guardan su código ST-; el contador nuevo empieza en 0 para que la primera sea RP-000001
update public.secuencias_empresa set tipo = 'INTERVENCION', ultimo_numero = 0 where tipo = 'PARADA';
alter table public.secuencias_empresa add constraint secuencias_empresa_tipo_check check (tipo = any (array['BACKLOG','PREVENTIVO','INTERVENCION','NEUMATICO','ORDEN_TRABAJO','REPORTE_MANTENIMIENTO','REQUISICION']));
-- funciones con nombre nuevo: se borran las viejas y se crean las nuevas
drop function public._parada_cruce(uuid, uuid, timestamp with time zone, timestamp with time zone, uuid);
drop function public._parada_estado_equipo(uuid, uuid);
drop function public._parada_lectura(uuid, uuid, numeric, date, uuid);
drop function public._parada_responsable(uuid, text);
drop function public.cerrar_parada(uuid, jsonb, text[], boolean, uuid);
drop function public.importar_paradas(jsonb);
drop function public.iniciar_parada(jsonb, text[], boolean, uuid);
drop function public.paradas_reporte(date, date, boolean, uuid, uuid);
CREATE OR REPLACE FUNCTION public._intervencion_cruce(p_empresa uuid, p_equipo uuid, p_inicio timestamp with time zone, p_fin timestamp with time zone, p_excluir uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select 1 from public.intervenciones p
    where p.empresa_id = p_empresa and p.equipo_id = p_equipo and p.eliminado_en is null
      and p.id is distinct from p_excluir
      and tstzrange(p.inicio, coalesce(p.fin, 'infinity')) && tstzrange(p_inicio, coalesce(p_fin, 'infinity')));
$function$
;
CREATE OR REPLACE FUNCTION public._intervencion_estado_equipo(p_empresa uuid, p_equipo uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if exists (select 1 from public.intervenciones where empresa_id = p_empresa and equipo_id = p_equipo and estado = 'ABIERTA' and eliminado_en is null) then
    update public.equipos set estado_operativo = 'EN_MANTENIMIENTO' where id = p_equipo and estado_operativo <> 'EN_MANTENIMIENTO';
  else
    update public.equipos set estado_operativo = 'OPERATIVO' where id = p_equipo and estado_operativo = 'EN_MANTENIMIENTO';
  end if;
end $function$
;
CREATE OR REPLACE FUNCTION public._intervencion_lectura(p_empresa uuid, p_equipo uuid, p_valor numeric, p_fecha date, p_intervencion uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_valor > (select horometro_actual from public.equipos where id = p_equipo) then
    perform set_config('mantify.desde_rm', 'si', true);
    insert into public.lecturas_horometro (empresa_id, equipo_id, valor, fecha, origen_tipo, origen_id)
    values (p_empresa, p_equipo, p_valor, p_fecha, 'INTERVENCION', p_intervencion);
    perform set_config('mantify.desde_rm', '', true);
  end if;
end $function$
;
CREATE OR REPLACE FUNCTION public._intervencion_responsable(p_empresa uuid, p_texto text, OUT id uuid, OUT externo text)
 RETURNS record
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_n int;
begin
  select count(*), min(p.id::text)::uuid into v_n, id from public.personas p
   where p.empresa_id = p_empresa and p.estado = 'ACTIVA'
     and public.normalizar_nombre(p.nombres || ' ' || p.apellidos) = public.normalizar_nombre(p_texto);
  if v_n <> 1 then id := null; externo := nullif(btrim(p_texto), ''); end if;
end $function$
;
CREATE OR REPLACE FUNCTION public._registrar_archivo(p_empresa uuid, p_uid uuid, p_ruta text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_mime text; v_tam int;
begin
  if p_ruta is null or p_ruta !~ ('^' || p_empresa::text || '/(backlogs|firmas|preventivos|intervenciones)/[0-9a-f-]{36}\.(jpg|png|webp)$') then
    raise exception 'ruta de archivo no válida' using errcode = '22023';
  end if;
  select o.metadata ->> 'mimetype', (o.metadata ->> 'size')::int into v_mime, v_tam
    from storage.objects o
   where o.bucket_id = 'archivos' and o.name = p_ruta and o.owner_id = p_uid::text;
  if not found then raise exception 'archivo no existe' using errcode = 'P0002'; end if;
  insert into public.archivos (empresa_id, ruta_storage, tipo_mime, tamano_bytes, subido_por)
  values (p_empresa, p_ruta, v_mime, v_tam, p_uid) returning id into v_id;
  return v_id;
end $function$
;
CREATE OR REPLACE FUNCTION public._tablas_respaldo()
 RETURNS TABLE(tabla text, nivel text)
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select t, 'EMPRESA' from unnest(array[
    'archivos','areas_responsables','backlog_archivos','backlog_firmas','backlog_historial_estados','backlogs',
    'categorias_equipo','equipos','eventos_neumatico','instalaciones_neumatico','lecturas_horometro',
    'mediciones_neumatico','motivos_parada','motivos_retiro_neumatico','neumaticos','nombres_plan_preventivo',
    'ordenes_trabajo','intervencion_archivos','intervenciones','parametros_neumatico','personas','planes_engrase',
    'planes_preventivos','plantillas_actividades','plantillas_disposicion_neumatico','plantillas_puntos_engrase',
    'posiciones_neumatico','preventivo_actividades','preventivo_archivos','preventivo_firmas',
    'preventivo_historial_estados','preventivo_personal','preventivo_repuestos','preventivos','puntos_engrase',
    'registros_engrase','registros_engrase_puntos','reportes_mantenimiento','requisiciones','secuencias_empresa',
    'sesiones_medicion_neumatico','sistemas_mantenimiento','tipos_grasa','ubicaciones','usuarios']) t
  union all
  select t, 'SUPERADMIN' from unnest(array['avisos_membresia','eventos_auditoria','membresias','pagos']) t
$function$
;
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
CREATE OR REPLACE FUNCTION public.dashboard_datos(p_desde date, p_hasta date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  a record; v_zona text; v_tec uuid;
begin
  select * into a from public.mi_acceso();
  if a.rol is null or not a.habilitado or a.rol not in ('PLANIFICADOR','SUPERVISOR','TECNICO','GERENTE') then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 366 then
    raise exception 'rango no válido' using errcode = '22023';
  end if;
  select zona_horaria into v_zona from public.empresas where id = a.empresa_id;
  -- Técnico: filtra por su persona. El resto ve toda la empresa.
  -- shortcut: sin tope de filas (una empresa tiene cientos, no miles, de pendientes); paginar si crece.
  v_tec := case when a.rol = 'TECNICO' then a.persona_id end;

  return jsonb_build_object(
    'backlogs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'codigo', b.codigo, 'equipo', e.codigo, 'criticidad', b.criticidad, 'estado', b.estado,
        'fecha_programada', b.fecha_programada,
        'devuelto', b.estado = 'EN_PROCESO' and b.devuelto_en is not null,
        'tecnico', case when o.id is not null then trim(pe.nombres || ' ' || pe.apellidos) end,
        'id', b.id) order by b.codigo)
      from public.backlogs b
      join public.equipos e on e.id = b.equipo_id
      left join public.ordenes_trabajo o on o.id = b.orden_trabajo_id and o.eliminado_en is null
      left join public.personas pe on pe.id = o.responsable_id
      where b.empresa_id = a.empresa_id and b.eliminado_en is null and b.estado <> 'COMPLETADO'
        and (v_tec is null or o.responsable_id = v_tec)), '[]'::jsonb),

    'ots', coalesce((
      select jsonb_agg(jsonb_build_object(
        'estado', o.estado, 'fecha_programada', b.fecha_programada,
        'cerrada_en', case when o.estado = 'CERRADA' then (o.actualizado_en at time zone v_zona)::date end))
      from public.ordenes_trabajo o
      join public.backlogs b on b.id = o.backlog_id
      where o.empresa_id = a.empresa_id and o.eliminado_en is null and b.eliminado_en is null
        and (o.estado = 'ABIERTA' or (o.actualizado_en at time zone v_zona)::date between p_desde and p_hasta)
        and (v_tec is null or o.responsable_id = v_tec)), '[]'::jsonb),

    'preventivos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'codigo', p.codigo, 'equipo', e.codigo, 'estado', p.estado, 'fecha_programada', p.fecha_programada,
        'horometro_programado', p.horometro_programado, 'horometro_actual', e.horometro_actual,
        'ejecutado_en', p.fecha_ejecucion, 'id', p.id) order by p.fecha_programada, p.codigo)
      from public.preventivos p
      join public.equipos e on e.id = p.equipo_id
      where p.empresa_id = a.empresa_id and p.eliminado_en is null
        and (p.estado in ('PROGRAMADO','DEVUELTO','COMPLETADO') or p.fecha_ejecucion between p_desde and p_hasta)
        and (v_tec is null or p.responsable_id = v_tec)), '[]'::jsonb),

    'reprogramados', case when v_tec is null then (
      select count(*) from public.preventivo_historial_estados h
      where h.empresa_id = a.empresa_id and h.evento = 'REPROGRAMAR'
        and (h.creado_en at time zone v_zona)::date between p_desde and p_hasta) else 0 end,

    'equipos', case when v_tec is null then coalesce((
      select jsonb_agg(jsonb_build_object('estado_movilizacion', e.estado_movilizacion, 'estado_operativo', e.estado_operativo))
      from public.equipos e where e.empresa_id = a.empresa_id and e.eliminado_en is null), '[]'::jsonb) else '[]'::jsonb end,

    'intervenciones_abiertas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'codigo', s.codigo, 'equipo', e.codigo, 'inicio', (s.inicio at time zone v_zona)::date, 'id', s.id) order by s.inicio)
      from public.intervenciones s join public.equipos e on e.id = s.equipo_id
      where s.empresa_id = a.empresa_id and s.eliminado_en is null and s.estado = 'ABIERTA'
        and (v_tec is null or s.responsable_id = v_tec)), '[]'::jsonb),

    'intervenciones_cerradas', case when v_tec is null then coalesce((
      select jsonb_agg(jsonb_build_object('equipo', e.codigo, 'duracion_horas', s.duracion_horas))
      from public.intervenciones s join public.equipos e on e.id = s.equipo_id
      where s.empresa_id = a.empresa_id and s.eliminado_en is null and s.estado = 'CERRADA'
        and (s.fin at time zone v_zona)::date between p_desde and p_hasta), '[]'::jsonb) else '[]'::jsonb end
  );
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
  if a.rol not in ('PLANIFICADOR','SUPERVISOR') then raise exception 'no autorizado' using errcode = '42501'; end if;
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
CREATE OR REPLACE FUNCTION public.iniciar_intervencion(p_datos jsonb, p_fotos text[], p_confirmar_cruce boolean, p_clave uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a record; v_id uuid; v_equipo uuid := (p_datos->>'equipo_id')::uuid; v_motivo uuid := (p_datos->>'motivo_id')::uuid;
  v_resp uuid := nullif(p_datos->>'responsable_id','')::uuid; v_inicio timestamptz; v_plan boolean; v_cruce boolean; r text;
  v_horo numeric := (p_datos->>'horometro_inicio')::numeric;
begin
  select * into a from public._acceso_trabajo();
  if a.rol not in ('PLANIFICADOR','SUPERVISOR','TECNICO') then raise exception 'no autorizado' using errcode = '42501'; end if;
  select id into v_id from public.intervenciones where empresa_id = a.empresa and clave = p_clave;
  if v_id is not null then return v_id; end if;
  v_inicio := (p_datos->>'inicio')::timestamp at time zone a.zona;
  if v_inicio > now() then raise exception 'fecha_futura' using errcode = '23514'; end if;
  perform 1 from public.equipos where id = v_equipo and empresa_id = a.empresa and eliminado_en is null and estado_movilizacion <> 'DESMOVILIZADO' for update;
  if not found then raise exception 'equipo_no_valido' using errcode = '23503'; end if;
  select es_planificado and codigo <> 'MCI' into v_plan from public.motivos_parada where id = v_motivo and empresa_id = a.empresa and activo;
  if not found then raise exception 'motivo_no_valido' using errcode = '23503'; end if;
  if v_resp is not null then
    perform 1 from public.personas where id = v_resp and empresa_id = a.empresa and estado = 'ACTIVA';
    if not found then raise exception 'responsable_no_valido' using errcode = '23503'; end if;
  end if;
  if coalesce(array_length(p_fotos, 1), 0) > 5 then raise exception 'fotos_maximo' using errcode = '23514'; end if;
  v_cruce := public._intervencion_cruce(a.empresa, v_equipo, v_inicio, null, null);
  if v_cruce and not coalesce(p_confirmar_cruce, false) then raise exception 'cruce' using errcode = 'MT005'; end if;
  insert into public.intervenciones (empresa_id, codigo, equipo_id, motivo_id, es_planificado, inicio, horometro_inicio,
    responsable_id, responsable_externo, cruce_confirmado, clave, creado_por, actualizado_por)
  values (a.empresa, public.siguiente_codigo(a.empresa, 'INTERVENCION'), v_equipo, v_motivo, v_plan, v_inicio, v_horo,
    v_resp, case when v_resp is null then nullif(btrim(p_datos->>'responsable_externo'), '') end, v_cruce, p_clave, a.uid, a.uid)
  returning id into v_id;
  foreach r in array coalesce(p_fotos, '{}') loop
    insert into public.intervencion_archivos (empresa_id, intervencion_id, archivo_id, creado_por)
    values (a.empresa, v_id, public._registrar_archivo(a.empresa, a.uid, r), a.uid);
  end loop;
  perform public._intervencion_lectura(a.empresa, v_equipo, v_horo, (v_inicio at time zone a.zona)::date, v_id);
  perform public._intervencion_estado_equipo(a.empresa, v_equipo);
  return v_id;
end $function$
;
CREATE OR REPLACE FUNCTION public.lecturas_antes_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_actual numeric(12,2); v_zona text;
begin
  if auth.uid() is not null and not public.es_superadmin() and (
       new.empresa_id is distinct from (select public.mi_empresa_id())
       or ((select public.mi_rol()) not in ('PLANIFICADOR','SUPERVISOR')
           and not (new.origen_tipo in ('BACKLOG','PREVENTIVO','INTERVENCION','ENGRASE','NEUMATICO') and not new.es_correccion
                    and current_setting('mantify.desde_rm', true) = 'si'))) then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  new.creado_por := auth.uid();
  new.creado_en := now();
  select q.horometro_actual, e.zona_horaria into v_actual, v_zona
    from public.equipos q join public.empresas e on e.id = q.empresa_id
   where q.id = new.equipo_id and q.empresa_id = new.empresa_id and q.eliminado_en is null
   for update of q;
  if not found then
    raise exception 'equipo no existe' using errcode = 'P0002';
  end if;
  if new.fecha > (now() at time zone v_zona)::date then
    raise exception 'la fecha no puede ser futura' using errcode = '23514';
  end if;
  if new.es_correccion then
    if (select public.mi_rol()) is distinct from 'PLANIFICADOR' then
      raise exception 'solo el planificador corrige el horómetro' using errcode = '42501';
    end if;
    if new.valor >= v_actual then
      raise exception 'una corrección debe bajar el horómetro' using errcode = '23514';
    end if;
  elsif new.valor < v_actual then
    raise exception 'lectura menor que el horómetro actual' using errcode = 'MT002';
  end if;
  update public.equipos set horometro_actual = new.valor, horometro_actual_en = now()
   where id = new.equipo_id;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.intervenciones_reporte(p_desde date, p_hasta date, p_abiertas boolean DEFAULT false, p_id uuid DEFAULT NULL::uuid, p_equipo uuid DEFAULT NULL::uuid)
 RETURNS TABLE(id uuid, codigo text, equipo_id uuid, equipo text, motivo_codigo text, motivo text, es_planificado boolean, inicio text, fin text, duracion_horas numeric, horometro_inicio numeric, horometro_fin numeric, responsable_id uuid, responsable text, descripcion text, hallazgo text, area_demora text, area_parada text, estado text, cruce_confirmado boolean, backlog_id uuid, backlog_codigo text, version integer)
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
    p.estado, p.cruce_confirmado, b.id, b.codigo, p.version
  from public.intervenciones p
  join public.equipos e on e.id = p.equipo_id
  join public.motivos_parada m on m.id = p.motivo_id
  left join public.personas pe on pe.id = p.responsable_id
  left join public.areas_responsables ad on ad.id = p.area_demora_id
  left join public.areas_responsables ap on ap.id = p.area_parada_id
  left join public.backlogs b on b.intervencion_id = p.id and b.eliminado_en is null
  where p.empresa_id = v_empresa and p.eliminado_en is null
    and (p_id is null or p.id = p_id)
    and (p_equipo is null or p.equipo_id = p_equipo)
    and (p_id is not null
      or (p.inicio at time zone v_zona)::date between p_desde and p_hasta
      or (p_abiertas and p.estado = 'ABIERTA'))
  order by p.inicio, p.codigo
  limit 5000;
end $function$
;
CREATE OR REPLACE FUNCTION public.siguiente_codigo(p_empresa_id uuid, p_tipo text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_anio int := 0; v_n int; v_prefijo text;
begin
  if p_tipo in ('ORDEN_TRABAJO','REPORTE_MANTENIMIENTO','REQUISICION') then
    select extract(year from now() at time zone e.zona_horaria)::int,
           case p_tipo when 'ORDEN_TRABAJO' then 'OT' when 'REPORTE_MANTENIMIENTO' then 'RM' else e.prefijo_requisicion end
      into v_anio, v_prefijo from public.empresas e where e.id = p_empresa_id;
  else
    v_prefijo := case p_tipo when 'BACKLOG' then 'BKL' when 'PREVENTIVO' then 'PM' when 'INTERVENCION' then 'RP' when 'NEUMATICO' then 'NEU' end;
  end if;
  if v_prefijo is null then raise exception 'tipo de código no válido' using errcode = '22023'; end if;
  insert into public.secuencias_empresa as s (empresa_id, tipo, anio, ultimo_numero)
  values (p_empresa_id, p_tipo, v_anio, 1)
  on conflict (empresa_id, tipo, anio) do update set ultimo_numero = s.ultimo_numero + 1, actualizado_en = now()
  returning ultimo_numero into v_n;
  return case when v_anio = 0 then v_prefijo || '-' || lpad(v_n::text, 6, '0')
              else v_prefijo || '-' || v_anio || '-' || lpad(v_n::text, 3, '0') end;
end $function$
;
revoke all on function public._intervencion_cruce(uuid, uuid, timestamp with time zone, timestamp with time zone, uuid) from public, anon, authenticated;
grant execute on function public._intervencion_cruce(uuid, uuid, timestamp with time zone, timestamp with time zone, uuid) to service_role;
revoke all on function public._intervencion_estado_equipo(uuid, uuid) from public, anon, authenticated;
grant execute on function public._intervencion_estado_equipo(uuid, uuid) to service_role;
revoke all on function public._intervencion_lectura(uuid, uuid, numeric, date, uuid) from public, anon, authenticated;
grant execute on function public._intervencion_lectura(uuid, uuid, numeric, date, uuid) to service_role;
revoke all on function public._intervencion_responsable(uuid, text) from public, anon, authenticated;
grant execute on function public._intervencion_responsable(uuid, text) to service_role;
revoke all on function public.cerrar_intervencion(uuid, jsonb, text[], boolean, uuid) from public, anon, authenticated;
grant execute on function public.cerrar_intervencion(uuid, jsonb, text[], boolean, uuid) to service_role, authenticated;
revoke all on function public.importar_intervenciones(jsonb) from public, anon, authenticated;
grant execute on function public.importar_intervenciones(jsonb) to service_role, authenticated;
revoke all on function public.iniciar_intervencion(jsonb, text[], boolean, uuid) from public, anon, authenticated;
grant execute on function public.iniciar_intervencion(jsonb, text[], boolean, uuid) to service_role, authenticated;
revoke all on function public.intervenciones_reporte(date, date, boolean, uuid, uuid) from public, anon, authenticated;
grant execute on function public.intervenciones_reporte(date, date, boolean, uuid, uuid) to service_role, authenticated;
commit;
