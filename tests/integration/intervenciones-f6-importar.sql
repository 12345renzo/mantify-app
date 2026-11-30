-- Fase 6: importar llena tipo_parada (obligatorio desde la fase 3). Ya aplicado.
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
      insert into public.intervenciones (empresa_id, codigo, equipo_id, motivo_id, es_planificado, tipo_parada, inicio, fin, horometro_inicio, horometro_fin,
        responsable_id, responsable_externo, descripcion, hallazgo, area_demora_id, area_parada_id, estado, cruce_confirmado,
        id_importacion, cerrado_por, cerrado_en, creado_por, actualizado_por)
      values (a.empresa, public.siguiente_codigo(a.empresa, 'INTERVENCION'), v_equipo, v_motivo, v_plan,
        case when v_plan then 'PLANIFICADA' else 'NO_PLANIFICADA' end, v_inicio, v_fin,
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
