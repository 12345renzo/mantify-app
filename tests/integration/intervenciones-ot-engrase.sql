-- Fase 5: cierre de OT con reporte completo y engrase desde la intervención. Pegar en el SQL editor; todo se revierte.
do $$
declare
  v_plan uuid; a uuid; cat uuid; eq uuid; mci uuid; eng uuid; sis uuid; lug uuid; fre uuid; apar uuid; adem uuid; grasa uuid;
  pt uuid; ps uuid; t uuid := gen_random_uuid(); s uuid := gen_random_uuid();
  bk uuid; ot uuid; i1 uuid; i2 uuid; k uuid := gen_random_uuid(); v_d jsonb; v_res text := ''; v_n int; v_ver int;
  h5 text := to_char(now() at time zone 'America/Lima' - interval '5 hours', 'YYYY-MM-DD"T"HH24:MI');
  h4 text := to_char(now() at time zone 'America/Lima' - interval '4 hours', 'YYYY-MM-DD"T"HH24:MI');
  h3 text := to_char(now() at time zone 'America/Lima' - interval '3 hours', 'YYYY-MM-DD"T"HH24:MI');
  h2 text := to_char(now() at time zone 'America/Lima' - interval '2 hours', 'YYYY-MM-DD"T"HH24:MI');
  hoy date := (now() at time zone 'America/Lima')::date;
begin
  select id into v_plan from public.planes where codigo = 'ESTANDAR';
  insert into public.empresas (nombre, ruc, slug, plan_id) values ('OT A', '20777777797', 'ot-a-x', v_plan) returning id into a;
  insert into public.membresias (empresa_id, plan_id, fecha_inicio, fecha_fin, monto) values (a, v_plan, current_date - 1, current_date + 29, 380);
  insert into public.personas (empresa_id, nombres, apellidos) values (a, 'Tec', 'Ot') returning id into pt;
  insert into public.personas (empresa_id, nombres, apellidos) values (a, 'Sup', 'Ot') returning id into ps;
  insert into auth.users (id, email) values (t, 'o.t@x.pe'), (s, 'o.s@x.pe');
  insert into auth.sessions (id, user_id) select gen_random_uuid(), x from unnest(array[t, s]) x;
  insert into public.usuarios (id, empresa_id, persona_id, rol, correo) values (t, a, pt, 'TECNICO', 'o.t@x.pe'), (s, a, ps, 'SUPERVISOR', 'o.s@x.pe');
  with f as (insert into public.archivos (empresa_id, ruta_storage, tipo_mime, tamano_bytes, subido_por)
    values (a, a || '/firmas/' || gen_random_uuid() || '.png', 'image/png', 100, t) returning id)
  update public.personas set firma_archivo_id = (select id from f) where id = pt;
  insert into public.categorias_equipo (empresa_id, nombre, tipo_medidor) values (a, 'Camión', 'HORAS') returning id into cat;
  insert into public.equipos (empresa_id, codigo, categoria_id, horometro_actual) values (a, 'OQ-1', cat, 100) returning id into eq;
  insert into public.motivos_parada (empresa_id, codigo, nombre) values (a, 'MCI', 'Correctivo') returning id into mci;
  insert into public.motivos_parada (empresa_id, codigo, nombre) values (a, 'ENGRASE', 'Engrase') returning id into eng;
  insert into public.sistemas_mantenimiento (empresa_id, nombre) values (a, 'Motor') returning id into sis;
  insert into public.ubicaciones (empresa_id, nombre, tipo) values (a, 'Campo', 'LUGAR') returning id into lug;
  insert into public.ubicaciones (empresa_id, nombre, tipo) values (a, 'Lomadas', 'FRENTE') returning id into fre;
  insert into public.areas_responsables (empresa_id, nombre, tipo) values (a, 'Mant', 'PARADA') returning id into apar;
  insert into public.areas_responsables (empresa_id, nombre, tipo) values (a, 'Log', 'DEMORA') returning id into adem;
  insert into public.tipos_grasa (empresa_id, nombre) values (a, 'EP2') returning id into grasa;
  insert into public.plantillas_puntos_engrase (empresa_id, descripcion) values (a, 'Pasador');
  -- Backlog con OT abierta asignada al técnico.
  insert into public.backlogs (empresa_id, codigo, equipo_id, componente, criticidad, descripcion, fecha_observacion, fecha_programada)
    values (a, 'OB-1', eq, 'Bomba', 'ALTA', 'Fuga', hoy - 2, hoy) returning id into bk;
  insert into public.ordenes_trabajo (empresa_id, codigo, backlog_id, responsable_id, creado_por) values (a, 'OO-1', bk, pt, s) returning id into ot;
  update public.backlogs set estado = 'EN_PROCESO', orden_trabajo_id = ot where id = bk;
  v_d := jsonb_build_object('inicio', h5, 'fin', h4, 'horometro_inicio', 101, 'horometro_fin', 102, 'horas_reales', 1,
    'tipo_parada', 'NO_PLANIFICADA', 'motivo_id', mci, 'lugar_id', lug, 'frente_id', fre, 'area_parada_id', apar, 'area_demora_id', adem,
    'supervisor_id', s, 'sistemas', jsonb_build_array(jsonb_build_object('sistema_id', sis)),
    'tareas', jsonb_build_array(jsonb_build_object('descripcion', 'Cambio de bomba')), 'turno', 'DIA');

  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', t, (select id from auth.sessions where user_id = t)), true);
  execute 'set local role authenticated';
  -- 1. MCI sin análisis de falla: no.
  begin perform public.cerrar_ot_con_reporte(bk, v_d, '{}', false, gen_random_uuid()); v_res := v_res || '1a FALLO; ';
  exception when check_violation then v_res := v_res || format('1a ok %s; ', sqlerrm); end;
  -- 2. Con análisis y dos pendientes que generan backlog; el reintento no duplica.
  v_d := v_d || jsonb_build_object('sintoma', 'Pierde presión', 'causas', jsonb_build_array('Desgaste'), 'componente', 'Bomba',
    'modo_falla', 'Sello roto', 'accion', 'Cambiar sellos cada 500 h', 'estado_final', 'OPERATIVO', 'prox_horometro', 600, 'prox_tipo', 'PM2',
    'pendientes', jsonb_build_array('Revisar mangueras', '', 'Pedir repuesto'), 'generar_backlogs', true);
  i1 := public.cerrar_ot_con_reporte(bk, v_d, '{}', false, k);
  if public.cerrar_ot_con_reporte(bk, v_d, '{}', false, k) <> i1 then v_res := v_res || '2 FALLO reintento; '; end if;
  -- 3. Engrase: registrar con motivo ENGRASE crea un solo registro aunque se edite.
  i2 := public.registrar_intervencion(v_d - 'sintoma' - 'causas' - 'pendientes' || jsonb_build_object('equipo_id', eq, 'motivo_id', eng, 'tipo_parada', 'PLANIFICADA',
    'inicio', h3, 'fin', h2, 'horometro_inicio', 102, 'horometro_fin', 103,
    'engrase', jsonb_build_object('tipo_grasa_id', grasa, 'completo', true)), '{}', false, gen_random_uuid());
  select version into v_ver from public.intervenciones where id = i2;
  perform public.editar_intervencion(i2, v_d - 'sintoma' - 'causas' - 'pendientes' || jsonb_build_object('motivo_id', eng, 'tipo_parada', 'PLANIFICADA',
    'fin', h2, 'horometro_fin', 103, 'engrase', jsonb_build_object('tipo_grasa_id', grasa, 'completo', true)),
    '{}', '{}', v_ver, false, gen_random_uuid());
  execute 'reset role';
  v_res := v_res || format('2 backlog=%s ot=%s cierra=%s analisis=%s pendientes=%s con_backlog=%s nuevos_backlogs=%s (PENDIENTE_VALIDACION CERRADA true Desgaste 2 2 2); ',
    (select estado from public.backlogs where id = bk), (select estado from public.ordenes_trabajo where id = ot),
    (select cierra_backlog_id = bk from public.intervenciones where id = i1),
    (select causas[1] from public.intervencion_analisis where intervencion_id = i1),
    (select count(*) from public.intervencion_pendientes where intervencion_id = i1),
    (select count(*) from public.intervencion_pendientes where intervencion_id = i1 and backlog_id is not null),
    (select count(*) from public.backlogs where empresa_id = a and id <> bk));
  v_res := v_res || format('3 engrases=%s enlazado=%s completo=%s (1 true true); ',
    (select count(*) from public.registros_engrase where empresa_id = a),
    (select registro_engrase_id is not null from public.intervenciones where id = i2),
    (select completo from public.registros_engrase where empresa_id = a limit 1));
  raise exception 'RESULTADOS (todo revertido): %', v_res;
end $$;
