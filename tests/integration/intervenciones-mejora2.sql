-- Mejora 2 (ya aplicado en la base con execute_sql, sin migraciones). Prueba: intervenciones-f40.sql.
-- Campos 11-14 en texto libre, tareas sin técnico/HH, supervisor con firma obligatoria.
-- Los registros viejos conservan lugar_id/frente_id/area_*_id; el reporte muestra el catálogo o el texto.
alter table public.intervenciones
  add column if not exists lugar_texto text check (length(btrim(lugar_texto)) between 1 and 120),
  add column if not exists frente_texto text check (length(btrim(frente_texto)) between 1 and 120),
  add column if not exists area_parada_texto text check (length(btrim(area_parada_texto)) between 1 and 120),
  add column if not exists area_demora_texto text check (length(btrim(area_demora_texto)) between 1 and 120);

-- _intervencion_guardar_f40: igual que antes salvo los 4 campos de texto, la firma del supervisor y las tareas sin técnico/HH.
CREATE OR REPLACE FUNCTION public._intervencion_guardar_f40(p_empresa uuid, p_uid uuid, p_persona uuid, p_zona text, p_id uuid, p_datos jsonb, p_fotos text[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p record; v_fin timestamptz; v_horo numeric; v_horas numeric; v_tipo text; v_motivo uuid; v_motivo_cod text;
  v_lugar text; v_frente text; v_par text; v_dem text; v_sup uuid; v_resp_user uuid; v_n int; v_desc text; x jsonb; i int; r text;
begin
  select * into p from public.intervenciones where id = p_id and empresa_id = p_empresa;
  v_fin := (p_datos->>'fin')::timestamp at time zone p_zona;
  v_horo := (p_datos->>'horometro_fin')::numeric;
  v_horas := (p_datos->>'horas_reales')::numeric;
  v_tipo := p_datos->>'tipo_parada';
  v_motivo := coalesce(nullif(p_datos->>'motivo_id','')::uuid, p.motivo_id);
  v_lugar := nullif(btrim(p_datos->>'lugar'), ''); v_frente := nullif(btrim(p_datos->>'frente'), '');
  v_par := nullif(btrim(p_datos->>'area_parada'), ''); v_dem := nullif(btrim(p_datos->>'area_demora'), '');
  v_sup := nullif(p_datos->>'supervisor_id','')::uuid;
  if v_fin is null or v_fin <= p.inicio then raise exception 'salida_antes' using errcode = '23514'; end if;
  if v_fin > now() then raise exception 'fecha_futura' using errcode = '23514'; end if;
  if v_horo is null or v_horo < p.horometro_inicio then raise exception 'horometro_baja' using errcode = '23514'; end if;
  if v_horas is null or v_horas <= 0 or v_horas > round(extract(epoch from v_fin - p.inicio) / 3600, 2) then
    raise exception 'horas_reales' using errcode = '23514';
  end if;
  if v_tipo is null or v_tipo not in ('PLANIFICADA','NO_PLANIFICADA','OTROS') then raise exception 'tipo_no_valido' using errcode = '23514'; end if;
  select codigo into v_motivo_cod from public.motivos_parada where id = v_motivo and empresa_id = p_empresa and (activo or id = p.motivo_id);
  if not found then raise exception 'motivo_no_valido' using errcode = '23503'; end if;
  if v_motivo_cod = 'OTROS' and nullif(btrim(p_datos->>'motivo_otro'), '') is null then raise exception 'motivo_otro' using errcode = '23514'; end if;
  if v_lugar is null or length(v_lugar) > 120 then raise exception 'lugar_no_valido' using errcode = '23514'; end if;
  if v_frente is null or length(v_frente) > 120 then raise exception 'frente_no_valido' using errcode = '23514'; end if;
  if v_par is null or length(v_par) > 120 or v_dem is null or length(v_dem) > 120 then raise exception 'area_no_valida' using errcode = '23514'; end if;
  select u.id into v_resp_user from public.usuarios u where u.persona_id = p.responsable_id and u.empresa_id = p_empresa;
  perform 1 from public.usuarios u where u.id = v_sup and u.empresa_id = p_empresa and u.rol = 'SUPERVISOR' and u.estado = 'ACTIVA'
    and u.id is distinct from p.creado_por and u.id is distinct from v_resp_user and u.id <> p_uid;
  if not found then raise exception 'supervisor_no_valido' using errcode = '23514'; end if;
  perform 1 from public.usuarios u join public.personas pe on pe.id = u.persona_id where u.id = v_sup and pe.firma_archivo_id is not null;
  if not found then raise exception 'supervisor_sin_firma' using errcode = '23514'; end if;
  if jsonb_typeof(p_datos->'sistemas') <> 'array' or jsonb_array_length(p_datos->'sistemas') not between 1 and 30 then
    raise exception 'sin_sistema' using errcode = '23514';
  end if;
  if jsonb_typeof(p_datos->'tareas') <> 'array' or jsonb_array_length(p_datos->'tareas') not between 1 and 12 then
    raise exception 'tareas' using errcode = '23514';
  end if;
  if coalesce(jsonb_array_length(p_datos->'materiales'), 0) > 10 then raise exception 'materiales' using errcode = '23514'; end if;
  select count(*) into v_n from public.intervencion_archivos where intervencion_id = p_id;
  if v_n + coalesce(array_length(p_fotos, 1), 0) > 6 then raise exception 'fotos_maximo' using errcode = '23514'; end if;

  select left(string_agg(btrim(t->>'descripcion'), E'\n' order by o), 1000) into v_desc
    from jsonb_array_elements(p_datos->'tareas') with ordinality as e(t, o);
  update public.intervenciones set estado = 'CERRADA', fin = v_fin, horometro_fin = v_horo, horas_reales = v_horas,
    tipo_parada = v_tipo, es_planificado = (v_tipo = 'PLANIFICADA'), motivo_id = v_motivo,
    motivo_otro = case when v_motivo_cod = 'OTROS' then btrim(p_datos->>'motivo_otro') end,
    lugar_id = null, frente_id = null, area_parada_id = null, area_demora_id = null,
    lugar_texto = v_lugar, frente_texto = v_frente, area_parada_texto = v_par, area_demora_texto = v_dem, supervisor_id = v_sup,
    turno = coalesce(nullif(p_datos->>'turno',''), turno),
    descripcion = v_desc, observaciones = nullif(btrim(p_datos->>'observaciones'), ''), hallazgo = nullif(btrim(p_datos->>'hallazgo'), ''),
    vb_estado = 'PENDIENTE', vb_nota = null, vb_por = null, vb_en = null
   where id = p_id;

  delete from public.intervencion_sistemas where intervencion_id = p_id;
  i := 0;
  for x in select * from jsonb_array_elements(p_datos->'sistemas') loop
    i := i + 1;
    if nullif(x->>'sistema_id','') is not null then
      perform 1 from public.sistemas_mantenimiento where id = (x->>'sistema_id')::uuid and empresa_id = p_empresa;
      if not found then raise exception 'sin_sistema' using errcode = '23503'; end if;
    end if;
    insert into public.intervencion_sistemas (empresa_id, intervencion_id, sistema_id, otro, orden)
    values (p_empresa, p_id, nullif(x->>'sistema_id','')::uuid,
      case when nullif(x->>'sistema_id','') is null then btrim(x->>'otro') end, i);
  end loop;
  delete from public.intervencion_tareas where intervencion_id = p_id;
  i := 0;
  for x in select * from jsonb_array_elements(p_datos->'tareas') loop
    i := i + 1;
    insert into public.intervencion_tareas (empresa_id, intervencion_id, orden, descripcion)
    values (p_empresa, p_id, i, btrim(x->>'descripcion'));
  end loop;
  delete from public.intervencion_materiales where intervencion_id = p_id;
  i := 0;
  for x in select * from jsonb_array_elements(coalesce(p_datos->'materiales', '[]'::jsonb)) loop
    i := i + 1;
    insert into public.intervencion_materiales (empresa_id, intervencion_id, orden, material, cantidad, unidad, observacion)
    values (p_empresa, p_id, i, btrim(x->>'material'), nullif(x->>'cantidad','')::numeric, nullif(btrim(x->>'unidad'), ''),
      nullif(btrim(x->>'observacion'), ''));
  end loop;
  i := 0;
  foreach r in array coalesce(p_fotos, '{}') loop
    i := i + 1;
    insert into public.intervencion_archivos (empresa_id, intervencion_id, archivo_id, creado_por, etapa, descripcion)
    values (p_empresa, p_id, public._registrar_archivo(p_empresa, p_uid, r), p_uid,
      coalesce(nullif(p_datos->'fotos_meta'->(i - 1)->>'etapa', ''), 'DESPUES'),
      nullif(btrim(p_datos->'fotos_meta'->(i - 1)->>'descripcion'), ''));
  end loop;

  update public.intervencion_firmas set vigente = false where intervencion_id = p_id and tipo = 'SUPERVISOR' and vigente;
  perform public._intervencion_firmar(p_empresa, p_id, 'RESPONSABLE', p_uid, coalesce(p.responsable_id, p_persona));
  perform public._intervencion_lectura(p_empresa, p.equipo_id, v_horo, (v_fin at time zone p_zona)::date, p_id);
  perform public._intervencion_estado_equipo(p_empresa, p.equipo_id);
end $function$;

-- intervenciones_reporte: igual que antes, mostrando el texto libre cuando no hay catálogo.
CREATE OR REPLACE FUNCTION public.intervenciones_reporte(p_desde date, p_hasta date, p_abiertas boolean DEFAULT false, p_id uuid DEFAULT NULL::uuid, p_equipo uuid DEFAULT NULL::uuid)
 RETURNS TABLE(id uuid, codigo text, equipo_id uuid, equipo text, motivo_codigo text, motivo text, es_planificado boolean, inicio text, fin text, duracion_horas numeric, horometro_inicio numeric, horometro_fin numeric, responsable_id uuid, responsable text, descripcion text, hallazgo text, area_demora text, area_parada text, estado text, cruce_confirmado boolean, backlog_id uuid, backlog_codigo text, version integer, creado_por uuid, supervisor_id uuid, tipo_parada text, turno text, lugar text, frente text, horas_reales numeric, observaciones text, sintoma text, motivo_otro text, supervisor text, vb_estado text, vb_nota text, sistema text, flota text, creado_en text, fotos integer)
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
    coalesce(pe.nombres || ' ' || pe.apellidos, p.responsable_externo), p.descripcion, p.hallazgo,
    coalesce(ad.nombre, p.area_demora_texto), coalesce(ap.nombre, p.area_parada_texto),
    p.estado, p.cruce_confirmado, b.id, b.codigo, p.version, p.creado_por, p.supervisor_id,
    p.tipo_parada, p.turno, coalesce(ul.nombre, p.lugar_texto), coalesce(uf.nombre, p.frente_texto), p.horas_reales, p.observaciones, p.sintoma, p.motivo_otro,
    (select ps.nombres || ' ' || ps.apellidos from public.usuarios us join public.personas ps on ps.id = us.persona_id where us.id = p.supervisor_id),
    p.vb_estado, p.vb_nota,
    (select coalesce(sm.nombre, s.otro) from public.intervencion_sistemas s left join public.sistemas_mantenimiento sm on sm.id = s.sistema_id
      where s.intervencion_id = p.id order by s.orden limit 1),
    c.nombre, to_char(p.creado_en at time zone v_zona, 'YYYY-MM-DD"T"HH24:MI'),
    (select count(*)::int from public.intervencion_archivos ia where ia.intervencion_id = p.id)
  from public.intervenciones p
  join public.equipos e on e.id = p.equipo_id
  join public.categorias_equipo c on c.id = e.categoria_id
  join public.motivos_parada m on m.id = p.motivo_id
  left join public.personas pe on pe.id = p.responsable_id
  left join public.areas_responsables ad on ad.id = p.area_demora_id
  left join public.areas_responsables ap on ap.id = p.area_parada_id
  left join public.backlogs b on b.intervencion_id = p.id and b.eliminado_en is null
  left join public.ubicaciones ul on ul.id = p.lugar_id
  left join public.ubicaciones uf on uf.id = p.frente_id
  where p.empresa_id = v_empresa and p.eliminado_en is null
    and public._ve_intervencion(p.creado_por, p.responsable_id, p.supervisor_id)
    and (p_id is null or p.id = p_id)
    and (p_equipo is null or p.equipo_id = p_equipo)
    and (p_id is not null
      or (p.inicio at time zone v_zona)::date between p_desde and p_hasta
      or (p_abiertas and p.estado = 'ABIERTA'))
  order by p.inicio, p.codigo
  limit 5000;
end $function$;

-- intervencion_detalle: además devuelve lugar/frente/area_parada/area_demora (catálogo o texto).
do $do$
declare d text;
begin
  d := pg_get_functiondef('public.intervencion_detalle(uuid)'::regprocedure);
  d := replace(d, $a$'lugar', (select nombre from public.ubicaciones where id = p.lugar_id), 'lugar_id', p.lugar_id,$a$,
                  $a$'lugar', coalesce((select nombre from public.ubicaciones where id = p.lugar_id), p.lugar_texto), 'lugar_id', p.lugar_id,$a$);
  d := replace(d, $a$'frente', (select nombre from public.ubicaciones where id = p.frente_id), 'frente_id', p.frente_id,$a$,
                  $a$'frente', coalesce((select nombre from public.ubicaciones where id = p.frente_id), p.frente_texto), 'frente_id', p.frente_id,$a$);
  d := replace(d, $a$'area_parada_id', p.area_parada_id, 'area_demora_id', p.area_demora_id,$a$,
                  $a$'area_parada_id', p.area_parada_id, 'area_demora_id', p.area_demora_id,
    'area_parada', coalesce((select nombre from public.areas_responsables where id = p.area_parada_id), p.area_parada_texto),
    'area_demora', coalesce((select nombre from public.areas_responsables where id = p.area_demora_id), p.area_demora_texto),$a$);
  if d not like '%p.lugar_texto%' then raise exception 'no se aplicó el reemplazo'; end if;
  execute d;
end $do$;

-- Supervisores para el formulario: avisa si no tienen la firma cargada.
drop function public.supervisores_para_intervenciones();
CREATE FUNCTION public.supervisores_para_intervenciones()
 RETURNS TABLE(id uuid, nombre text, cargo text, tiene_firma boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select u.id, pe.nombres || ' ' || pe.apellidos, pe.cargo, pe.firma_archivo_id is not null
    from public.usuarios u join public.personas pe on pe.id = u.persona_id
   where u.empresa_id = (select public.mi_empresa_id()) and u.rol = 'SUPERVISOR' and u.estado = 'ACTIVA'
     and (select public.mi_rol()) in ('PLANIFICADOR','SUPERVISOR','TECNICO','GERENTE')
   order by pe.apellidos, pe.nombres;
$function$;
revoke all on function public.supervisores_para_intervenciones() from public, anon;
grant execute on function public.supervisores_para_intervenciones() to authenticated, service_role;
