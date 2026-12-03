-- Fase 3: formato F-40 y V°B°. Pegar en el SQL editor; todo se revierte al final.
do $$
declare
  v_plan uuid; a uuid; cat uuid; eq uuid; mci uuid; otros uuid; sis uuid; lug uuid; fre uuid;
  pt1 uuid; pt2 uuid; ps1 uuid; ps2 uuid; ppl uuid;
  t1 uuid := gen_random_uuid(); t2 uuid := gen_random_uuid(); s1 uuid := gen_random_uuid(); s2 uuid := gen_random_uuid(); pl uuid := gen_random_uuid();
  i1 uuid; i2 uuid; v_d jsonb; v_res text := ''; v_txt text; v_n int; v_ver int; k uuid := gen_random_uuid();
  h6 text := to_char(now() at time zone 'America/Lima' - interval '6 hours', 'YYYY-MM-DD"T"HH24:MI');
  h5 text := to_char(now() at time zone 'America/Lima' - interval '5 hours', 'YYYY-MM-DD"T"HH24:MI');
  h3 text := to_char(now() at time zone 'America/Lima' - interval '3 hours', 'YYYY-MM-DD"T"HH24:MI');
  h2 text := to_char(now() at time zone 'America/Lima' - interval '2 hours', 'YYYY-MM-DD"T"HH24:MI');
begin
  select id into v_plan from public.planes where codigo = 'ESTANDAR';
  insert into public.empresas (nombre, ruc, slug, plan_id) values ('F40 A', '20777777796', 'f40-a-x', v_plan) returning id into a;
  insert into public.membresias (empresa_id, plan_id, fecha_inicio, fecha_fin, monto) values (a, v_plan, current_date - 1, current_date + 29, 380);
  insert into public.cargos (empresa_id, nombre) values (a, 'Mecánico'), (a, 'Supervisor') on conflict do nothing;
  insert into public.personas (empresa_id, nombres, apellidos, cargo_id) values (a, 'Tec', 'Uno', (select id from public.cargos where empresa_id = a and nombre = 'Mecánico')) returning id into pt1;
  insert into public.personas (empresa_id, nombres, apellidos, cargo_id) values (a, 'Tec', 'Dos', (select id from public.cargos where empresa_id = a and nombre = 'Mecánico')) returning id into pt2;
  insert into public.personas (empresa_id, nombres, apellidos, cargo_id) values (a, 'Sup', 'Uno', (select id from public.cargos where empresa_id = a and nombre = 'Supervisor')) returning id into ps1;
  insert into public.personas (empresa_id, nombres, apellidos, cargo_id) values (a, 'Sup', 'Dos', (select id from public.cargos where empresa_id = a and nombre = 'Supervisor')) returning id into ps2;
  insert into public.personas (empresa_id, nombres, apellidos, cargo_id) values (a, 'Plan', 'Uno', (select id from public.cargos where empresa_id = a and nombre = 'Supervisor')) returning id into ppl;
  insert into auth.users (id, email) values (t1, 'f.t1@x.pe'), (t2, 'f.t2@x.pe'), (s1, 'f.s1@x.pe'), (s2, 'f.s2@x.pe'), (pl, 'f.pl@x.pe');
  insert into auth.sessions (id, user_id) select gen_random_uuid(), x from unnest(array[t1, t2, s1, s2, pl]) x;
  insert into public.usuarios (id, empresa_id, persona_id, rol, correo) values
    (t1, a, pt1, 'TECNICO', 'f.t1@x.pe'), (t2, a, pt2, 'TECNICO', 'f.t2@x.pe'), (s1, a, ps1, 'SUPERVISOR', 'f.s1@x.pe'),
    (s2, a, ps2, 'SUPERVISOR', 'f.s2@x.pe'), (pl, a, ppl, 'PLANIFICADOR', 'f.pl@x.pe');
  -- Firmas en el perfil de T1, S1 y PL (T2 no tiene).
  with f as (insert into public.archivos (empresa_id, ruta_storage, tipo_mime, tamano_bytes, subido_por)
    values (a, a || '/firmas/' || gen_random_uuid() || '.png', 'image/png', 100, t1) returning id)
  update public.personas set firma_archivo_id = (select id from f) where id = pt1;
  with f as (insert into public.archivos (empresa_id, ruta_storage, tipo_mime, tamano_bytes, subido_por)
    values (a, a || '/firmas/' || gen_random_uuid() || '.png', 'image/png', 100, s1) returning id)
  update public.personas set firma_archivo_id = (select id from f) where id = ps1;
  insert into public.categorias_equipo (empresa_id, nombre, tipo_medidor) values (a, 'Camión', 'HORAS') returning id into cat;
  insert into public.equipos (empresa_id, codigo, categoria_id, horometro_actual) values (a, 'FQ-1', cat, 100) returning id into eq;
  insert into public.motivos_parada (empresa_id, codigo, nombre) values (a, 'MCI', 'Correctivo') returning id into mci;
  insert into public.motivos_parada (empresa_id, codigo, nombre) values (a, 'OTROS', 'Otro') returning id into otros;
  insert into public.sistemas_mantenimiento (empresa_id, nombre) values (a, 'Motor') returning id into sis;
  insert into public.ubicaciones (empresa_id, nombre, tipo) values (a, 'Campo', 'LUGAR') returning id into lug;
  insert into public.ubicaciones (empresa_id, nombre, tipo) values (a, 'Lomadas 4', 'FRENTE') returning id into fre;
  v_d := jsonb_build_object('fin', h3, 'horometro_fin', 103, 'horas_reales', 1.5, 'tipo_parada', 'NO_PLANIFICADA', 'motivo_id', mci,
    'lugar', 'Campo', 'frente', 'Lomadas 4', 'area_parada', 'MANTENIMIENTO', 'area_demora', 'OTROS', 'area_demora_otro', 'Logística', 'supervisor_id', s1,
    'sistemas', jsonb_build_array(jsonb_build_object('sistema_id', sis), jsonb_build_object('otro', 'Bomba de agua')),
    'tareas', jsonb_build_array(jsonb_build_object('descripcion', 'Cambio de manguera'),
      jsonb_build_object('descripcion', 'Prueba de fugas')),
    'materiales', jsonb_build_array(jsonb_build_object('material', 'Manguera 1/2', 'cantidad', 2, 'unidad', 'UND')),
    'observaciones', 'Revisar abrazaderas', 'turno', 'DIA');

  -- 1. T1 inicia (queda como responsable aunque mande otro) y cierra con el F-40.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', t1, (select id from auth.sessions where user_id = t1)), true);
  execute 'set local role authenticated';
  i1 := public.iniciar_intervencion(jsonb_build_object('equipo_id', eq, 'motivo_id', mci, 'inicio', h5, 'horometro_inicio', 101,
    'responsable_id', pt2, 'lugar_id', lug, 'frente_id', fre, 'sintoma', 'Fuga de aceite', 'turno', 'NOCHE'), '{}', false, gen_random_uuid());
  begin perform public.cerrar_intervencion(i1, v_d || jsonb_build_object('horas_reales', 9), '{}', false, gen_random_uuid());
    v_res := v_res || '1a FALLO; ';
  exception when check_violation then v_res := v_res || format('1a ok %s; ', sqlerrm); end;
  begin perform public.cerrar_intervencion(i1, v_d || jsonb_build_object('supervisor_id', t2), '{}', false, gen_random_uuid());
    v_res := v_res || '1b FALLO; ';
  exception when check_violation then v_res := v_res || format('1b ok %s; ', sqlerrm); end;
  begin perform public.cerrar_intervencion(i1, v_d || jsonb_build_object('tareas', '[]'::jsonb), '{}', false, gen_random_uuid());
    v_res := v_res || '1c FALLO; ';
  exception when check_violation then v_res := v_res || format('1c ok %s; ', sqlerrm); end;
  begin perform public.cerrar_intervencion(i1, v_d || jsonb_build_object('motivo_id', otros), '{}', false, gen_random_uuid());
    v_res := v_res || '1d FALLO; ';
  exception when check_violation then v_res := v_res || format('1d ok %s; ', sqlerrm); end;
  -- 1e. S2 no tiene firma: no se le puede asignar el V°B°. 1f. Lugar vacío no pasa.
  begin perform public.cerrar_intervencion(i1, v_d || jsonb_build_object('supervisor_id', s2), '{}', false, gen_random_uuid());
    v_res := v_res || '1e FALLO; ';
  exception when check_violation then v_res := v_res || format('1e ok %s; ', sqlerrm); end;
  begin perform public.cerrar_intervencion(i1, v_d || jsonb_build_object('lugar', '  '), '{}', false, gen_random_uuid());
    v_res := v_res || '1f FALLO; ';
  exception when check_violation then v_res := v_res || format('1f ok %s; ', sqlerrm); end;
  perform public.cerrar_intervencion(i1, v_d, '{}', false, k);
  perform public.cerrar_intervencion(i1, v_d, '{}', false, k); -- reintento con la misma clave: no hace nada
  execute 'reset role';
  select format('resp=%s %s %s vb=%s desc=%s tipo=%s plan=%s turno=%s horas=%s', (responsable_id = pt1), codigo, estado, vb_estado,
    replace(descripcion, E'\n', '|'), tipo_parada, es_planificado, turno, horas_reales) into v_txt from public.intervenciones where id = i1;
  v_res := v_res || format('1 %s sist=%s tareas=%s mat=%s firmas=%s hist=%s (resp=true RP-… CERRADA vb=PENDIENTE desc=Cambio de manguera|Prueba de fugas tipo=NO_PLANIFICADA plan=false turno=DIA horas=1.50 sist=2 tareas=2 mat=1 firmas=1 hist=1); ',
    v_txt, (select count(*) from public.intervencion_sistemas where intervencion_id = i1), (select count(*) from public.intervencion_tareas where intervencion_id = i1),
    (select count(*) from public.intervencion_materiales where intervencion_id = i1),
    (select count(*) from public.intervencion_firmas where intervencion_id = i1 and vigente and tipo = 'RESPONSABLE'),
    (select count(*) from public.intervencion_historial_vb where intervencion_id = i1));

  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', t1, (select id from auth.sessions where user_id = t1)), true);
  execute 'set local role authenticated';
  v_res := v_res || format('1g reporte=%s (Campo|Lomadas 4|MANTENIMIENTO|OTROS|Logística); ', (select concat_ws('|', r.lugar, r.frente, r.area_parada, r.area_demora, r.area_demora_otro)
    from public.intervenciones_reporte(null, null, false, i1) r));
  execute 'reset role';
  -- 2. V°B°: S2 (no asignado) no; T1 (técnico) no; S1 sin nota no observa; S1 observa.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', s2, (select id from auth.sessions where user_id = s2)), true);
  execute 'set local role authenticated';
  begin perform public.dar_vb_intervencion(i1, true, null, gen_random_uuid()); v_res := v_res || '2a FALLO; ';
  exception when insufficient_privilege then v_res := v_res || '2a ok s2 no valida; '; end;
  v_res := v_res || format('2a2 s2 detalle=%s (null); ', coalesce(public.intervencion_detalle(i1)::text, 'null'));
  execute 'reset role';
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', t1, (select id from auth.sessions where user_id = t1)), true);
  execute 'set local role authenticated';
  begin perform public.dar_vb_intervencion(i1, true, null, gen_random_uuid()); v_res := v_res || '2b FALLO; ';
  exception when insufficient_privilege then v_res := v_res || '2b ok técnico no valida; '; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', s1, (select id from auth.sessions where user_id = s1)), true);
  execute 'set local role authenticated';
  begin perform public.dar_vb_intervencion(i1, false, ' ', gen_random_uuid()); v_res := v_res || '2c FALLO; ';
  exception when check_violation then v_res := v_res || '2c ok nota obligatoria; '; end;
  begin perform public.editar_intervencion(i1, v_d, '{}', '{}', 1, false, gen_random_uuid()); v_res := v_res || '2d FALLO; ';
  exception when insufficient_privilege then v_res := v_res || '2d ok s1 no edita; '; end;
  v_res := v_res || format('2e s1 detalle sistemas=%s firmas=%s lugar=%s (2 1 Campo); ', jsonb_array_length(public.intervencion_detalle(i1)->'sistemas'),
    jsonb_array_length(public.intervencion_detalle(i1)->'firmas'), public.intervencion_detalle(i1)->>'lugar');
  perform public.dar_vb_intervencion(i1, false, 'Falta la foto del sello', gen_random_uuid());
  execute 'reset role';
  v_res := v_res || format('2 vb=%s nota=%s (OBSERVADO Falta la foto del sello); ', (select vb_estado from public.intervenciones where id = i1),
    (select vb_nota from public.intervenciones where id = i1));

  -- 3. T1 corrige: vuelve a PENDIENTE y la nota queda en el historial.
  select version into v_ver from public.intervenciones where id = i1;
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', t1, (select id from auth.sessions where user_id = t1)), true);
  execute 'set local role authenticated';
  begin perform public.editar_intervencion(i1, v_d, '{}', '{}', v_ver - 1, false, gen_random_uuid()); v_res := v_res || '3a FALLO; ';
  exception when sqlstate 'MT004' then v_res := v_res || '3a ok versión vieja; '; end;
  perform public.editar_intervencion(i1, v_d || jsonb_build_object('observaciones', 'Corregido'), '{}', '{}', v_ver, false, gen_random_uuid());
  execute 'reset role';
  v_res := v_res || format('3 vb=%s obs=%s nota_hist=%s (PENDIENTE Corregido Falta la foto del sello); ', (select vb_estado from public.intervenciones where id = i1),
    (select observaciones from public.intervenciones where id = i1),
    (select nota from public.intervencion_historial_vb where intervencion_id = i1 and evento = 'EDITAR'));

  -- 4. S1 aprueba con su firma; aprobar de nuevo no.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', s1, (select id from auth.sessions where user_id = s1)), true);
  execute 'set local role authenticated';
  perform public.dar_vb_intervencion(i1, true, 'Conforme', gen_random_uuid());
  begin perform public.dar_vb_intervencion(i1, true, null, gen_random_uuid()); v_res := v_res || '4a FALLO; ';
  exception when sqlstate 'MT004' then v_res := v_res || '4a ok ya no pendiente; '; end;
  execute 'reset role';
  v_res := v_res || format('4 vb=%s firma_sup=%s (APROBADO 1); ', (select vb_estado from public.intervenciones where id = i1),
    (select count(*) from public.intervencion_firmas where intervencion_id = i1 and tipo = 'SUPERVISOR' and vigente));

  -- 5. T2 (sin firma) registra de una vez: sin firma no se guarda nada.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', t2, (select id from auth.sessions where user_id = t2)), true);
  execute 'set local role authenticated';
  begin perform public.registrar_intervencion(v_d || jsonb_build_object('equipo_id', eq, 'motivo_id', mci, 'inicio', h6, 'fin', h5, 'horas_reales', 1,
      'horometro_inicio', 100, 'horometro_fin', 101), '{}', true, gen_random_uuid());
    v_res := v_res || '5a FALLO; ';
  exception when check_violation then v_res := v_res || format('5a ok %s; ', sqlerrm); end;
  execute 'reset role';
  -- 6. El planificador registra de una vez (para T1) y la elimina; el técnico no elimina.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', pl, (select id from auth.sessions where user_id = pl)), true);
  execute 'set local role authenticated';
  i2 := public.registrar_intervencion(v_d || jsonb_build_object('equipo_id', eq, 'motivo_id', mci, 'inicio', h3, 'fin', h2, 'horas_reales', 1,
    'horometro_inicio', 103, 'horometro_fin', 104, 'responsable_id', pt1), '{}', false, gen_random_uuid());
  execute 'reset role';
  v_res := v_res || format('6 %s (CERRADA PENDIENTE); ', (select estado || ' ' || vb_estado from public.intervenciones where id = i2));
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', t1, (select id from auth.sessions where user_id = t1)), true);
  execute 'set local role authenticated';
  begin perform public.eliminar_intervencion(i2); v_res := v_res || '6a FALLO; ';
  exception when insufficient_privilege then v_res := v_res || '6a ok técnico no elimina; '; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', pl, (select id from auth.sessions where user_id = pl)), true);
  execute 'set local role authenticated';
  perform public.eliminar_intervencion(i2);
  execute 'reset role';
  v_res := v_res || format('6b eliminada=%s auditoria=%s (true 1); ', (select eliminado_en is not null from public.intervenciones where id = i2),
    (select count(*) from public.eventos_auditoria where registro_id = i2 and accion = 'DELETE'));

  raise exception 'RESULTADOS (todo revertido): %', v_res;
end $$;
