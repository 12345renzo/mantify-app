-- Pruebas de integración de Estatus de equipos (E2: cerrar, V°B°, reabrir, auditoría).
-- Todo corre en un bloque que termina con RAISE EXCEPTION: nada queda guardado.
do $$
declare
  v_plan uuid; a uuid; b uuid; car_a uuid; car_b uuid; cat uuid; eq1 uuid; eq2 uuid; arch uuid;
  pa_pla uuid; pa_sup uuid; pa_sup2 uuid; pa_tec uuid; pb uuid;
  ua_pla uuid := gen_random_uuid(); ua_sup uuid := gen_random_uuid(); ua_sup2 uuid := gen_random_uuid();
  ua_tec uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  sa_pla uuid := gen_random_uuid(); sa_sup uuid := gen_random_uuid(); sa_sup2 uuid := gen_random_uuid();
  sa_tec uuid := gen_random_uuid(); sb uuid := gen_random_uuid();
  r1 uuid; v_res text := ''; v_n int; v_txt text;
  hoy date := (now() at time zone 'America/Lima')::date;
begin
  select id into v_plan from public.planes where codigo = 'ESTANDAR';
  insert into public.empresas (nombre, ruc, slug, plan_id) values ('E2 A', '20777777793', 'est2-a-x', v_plan) returning id into a;
  insert into public.empresas (nombre, ruc, slug, plan_id) values ('E2 B', '20777777794', 'est2-b-x', v_plan) returning id into b;
  insert into public.membresias (empresa_id, plan_id, fecha_inicio, fecha_fin, monto) values
    (a, v_plan, current_date - 1, current_date + 29, 380), (b, v_plan, current_date - 1, current_date + 29, 380);
  insert into public.cargos (empresa_id, nombre) values (a, 'Jefe') returning id into car_a;
  insert into public.cargos (empresa_id, nombre) values (b, 'Jefe') returning id into car_b;
  insert into public.personas (empresa_id, nombres, apellidos, cargo_id) values (a, 'Pia', 'Pla', car_a) returning id into pa_pla;
  insert into public.personas (empresa_id, nombres, apellidos, cargo_id) values (a, 'Sus', 'Sup', car_a) returning id into pa_sup;
  insert into public.personas (empresa_id, nombres, apellidos, cargo_id) values (a, 'Sin', 'Firma', car_a) returning id into pa_sup2;
  insert into public.personas (empresa_id, nombres, apellidos, cargo_id) values (a, 'Tito', 'Tec', car_a) returning id into pa_tec;
  insert into public.personas (empresa_id, nombres, apellidos, cargo_id) values (b, 'Beto', 'B', car_b) returning id into pb;
  insert into public.archivos (empresa_id, ruta_storage, tipo_mime, tamano_bytes) values (a, a::text || '/firma.png', 'image/png', 10) returning id into arch;
  update public.personas set firma_archivo_id = arch where id = pa_sup;
  insert into auth.users (id, email) values (ua_pla, 'yp.a@x.pe'), (ua_sup, 'ys.a@x.pe'), (ua_sup2, 'ys2.a@x.pe'),
    (ua_tec, 'yt.a@x.pe'), (ub, 'yp.b@x.pe');
  insert into auth.sessions (id, user_id) values (sa_pla, ua_pla), (sa_sup, ua_sup), (sa_sup2, ua_sup2), (sa_tec, ua_tec), (sb, ub);
  insert into public.usuarios (id, empresa_id, persona_id, rol, correo) values
    (ua_pla, a, pa_pla, 'PLANIFICADOR', 'yp.a@x.pe'), (ua_sup, a, pa_sup, 'SUPERVISOR', 'ys.a@x.pe'),
    (ua_sup2, a, pa_sup2, 'SUPERVISOR', 'ys2.a@x.pe'), (ua_tec, a, pa_tec, 'TECNICO', 'yt.a@x.pe'),
    (ub, b, pb, 'PLANIFICADOR', 'yp.b@x.pe');
  insert into public.categorias_equipo (empresa_id, nombre, tipo_medidor) values (a, 'Volquete', 'HORAS') returning id into cat;
  insert into public.equipos (empresa_id, codigo, categoria_id) values (a, 'VOL-1', cat) returning id into eq1;
  insert into public.equipos (empresa_id, codigo, categoria_id) values (a, 'VOL-2', cat) returning id into eq2;

  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', ua_pla, sa_pla), true);
  execute 'set local role authenticated';
  r1 := public.crear_estatus_reporte(hoy - 1);
  perform public.guardar_estatus_equipo(r1, eq1, '{"estado":"INOPERATIVO","horas":"","motivo":"Motor"}');

  -- 1. Datos faltantes: no cierra.
  begin perform public.cerrar_estatus_reporte(r1, null, false); v_res := v_res || '1 FALLO; ';
  exception when check_violation then v_res := v_res || format('1 %s (datos_faltantes); ', sqlerrm); end;
  perform public.guardar_estatus_equipo(r1, eq1, '{"estado":"INOPERATIVO","horas":"3","motivo":"Motor"}');

  -- 2. Supervisores: solo los activos con rol SUPERVISOR, con su firma.
  select string_agg(nombre || ':' || tiene_firma, ',' order by nombre) into v_txt from public.estatus_supervisores();
  v_res := v_res || format('2 %s (Sin Firma:false,Sus Sup:true); ', v_txt);

  -- 3. V°B° inválido, sin firma, sin autorización.
  begin perform public.cerrar_estatus_reporte(r1, pa_tec, true); v_res := v_res || '3 FALLO; ';
  exception when check_violation then v_res := v_res || format('3 %s (vb_no_valido); ', sqlerrm); end;
  begin perform public.cerrar_estatus_reporte(r1, pa_sup2, true); v_res := v_res || '3b FALLO; ';
  exception when check_violation then v_res := v_res || format('3b %s (vb_sin_firma); ', sqlerrm); end;
  begin perform public.cerrar_estatus_reporte(r1, pa_sup, false); v_res := v_res || '3c FALLO; ';
  exception when check_violation then v_res := v_res || format('3c %s (autorizacion_obligatoria); ', sqlerrm); end;
  execute 'reset role';

  -- 4. El técnico no cierra ni ve supervisores.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', ua_tec, sa_tec), true);
  execute 'set local role authenticated';
  begin perform public.cerrar_estatus_reporte(r1, null, false); v_res := v_res || '4 FALLO; ';
  exception when insufficient_privilege then v_res := v_res || '4 ok; '; end;
  select count(*) into v_n from public.estatus_supervisores();
  v_res := v_res || format('4b supervisores=%s (0); ', v_n);
  execute 'reset role';

  -- 5. El planificador cierra con la firma del supervisor (autorizado): queda quién la insertó.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', ua_pla, sa_pla), true);
  execute 'set local role authenticated';
  perform public.cerrar_estatus_reporte(r1, pa_sup, true);
  select format('%s/%s/%s/%s/%s', situacion, cerrado_por, vb_nombre, vb_insertado_por, reabierto) into v_txt
    from public.estatus_reporte(hoy - 1);
  v_res := v_res || format('5 %s (CERRADO/Pia Pla/Sus Sup/Pia Pla/false); ', v_txt);
  begin perform public.cerrar_estatus_reporte(r1, null, false); v_res := v_res || '5b FALLO; ';
  exception when sqlstate 'MT004' then v_res := v_res || '5b ok ya cerrado; '; end;
  select count(*) into v_n from public.estatus_auditoria;
  v_res := v_res || format('5c auditoria=%s (0, primer cierre); ', v_n);
  execute 'reset role';

  -- 6. Reabrir: motivo de 5+; limpia cierre y V°B°; guarda la foto.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', ua_sup, sa_sup), true);
  execute 'set local role authenticated';
  begin perform public.reabrir_estatus_reporte(r1, ' ab '); v_res := v_res || '6 FALLO; ';
  exception when check_violation then v_res := v_res || format('6 %s (motivo_obligatorio); ', sqlerrm); end;
  perform public.reabrir_estatus_reporte(r1, 'Corregir horas');
  select format('%s/%s/%s/%s', situacion, coalesce(cerrado_por, 'null'), coalesce(vb_persona_id::text, 'null'), reabierto)
    into v_txt from public.estatus_reporte(hoy - 1);
  v_res := v_res || format('6b %s (BORRADOR/null/null/true); ', v_txt);
  begin perform public.reabrir_estatus_reporte(r1, 'Otra vez'); v_res := v_res || '6c FALLO; ';
  exception when sqlstate 'MT004' then v_res := v_res || '6c ok no cerrado; '; end;

  -- 7. Corrige y recierra con su propia firma: sin autorización ni «insertado por»; queda el RECIERRE.
  perform public.guardar_estatus_equipo(r1, eq1, '{"estado":"CON_PARO","horas":"6","motivo":"Llantas"}');
  perform public.cerrar_estatus_reporte(r1, pa_sup, false);
  select format('%s/%s', vb_nombre, coalesce(vb_insertado_por, 'null')) into v_txt from public.estatus_reporte(hoy - 1);
  v_res := v_res || format('7 %s (Sus Sup/null); ', v_txt);
  select string_agg(accion || ':' || persona, ',' order by creado_en) into v_txt from public.estatus_auditoria_de(r1);
  v_res := v_res || format('7b %s (REAPERTURA:Sus Sup,RECIERRE:Sus Sup); ', v_txt);
  select format('%s->%s/%s', (select e ->> 'horas' from jsonb_array_elements(antes -> 'equipos') e where e ->> 'equipo_id' = eq1::text),
         (select e ->> 'horas' from jsonb_array_elements(despues -> 'equipos') e where e ->> 'equipo_id' = eq1::text),
         codigos ->> eq1::text)
    into v_txt from public.estatus_auditoria_de(r1) where accion = 'RECIERRE';
  v_res := v_res || format('7c %s (3.00->6.00/VOL-1); ', v_txt);
  execute 'reset role';

  -- 8. La auditoría no se edita ni se borra.
  begin update public.estatus_auditoria set motivo = 'x' where reporte_id = r1; v_res := v_res || '8 FALLO; ';
  exception when insufficient_privilege then v_res := v_res || '8 ok; '; end;
  begin delete from public.estatus_auditoria where reporte_id = r1; v_res := v_res || '8b FALLO; ';
  exception when insufficient_privilege then v_res := v_res || '8b ok; '; end;

  -- 9. El técnico no ve la auditoría.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', ua_tec, sa_tec), true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.estatus_auditoria;
  v_res := v_res || format('9 tabla=%s (0); ', v_n);
  select count(*) into v_n from public.estatus_auditoria_de(r1);
  v_res := v_res || format('9b funcion=%s (0); ', v_n);
  select count(*) into v_n from public.estatus_reporte(hoy - 1);
  v_res := v_res || format('9c cabecera=%s (1); ', v_n);
  execute 'reset role';

  -- 10. Un borrador reabierto no se elimina.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', ua_pla, sa_pla), true);
  execute 'set local role authenticated';
  perform public.reabrir_estatus_reporte(r1, 'Revisar de nuevo');
  begin perform public.eliminar_estatus_borrador(r1); v_res := v_res || '10 FALLO; ';
  exception when sqlstate 'MT004' then v_res := v_res || format('10 %s (fue_reabierto); ', sqlerrm); end;
  execute 'reset role';

  -- 11. Otra empresa no cierra, no reabre ni ve la cabecera.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', ub, sb), true);
  execute 'set local role authenticated';
  begin perform public.cerrar_estatus_reporte(r1, null, false); v_res := v_res || '11 FALLO; ';
  exception when no_data_found then v_res := v_res || '11 ok; '; end;
  select count(*) into v_n from public.estatus_reporte(hoy - 1);
  v_res := v_res || format('11b cabecera=%s (0); ', v_n);
  execute 'reset role';

  raise exception 'RESULTADOS: %', v_res;
end $$;
