-- Pruebas de integración de Estatus de equipos (E1), para pegar en el SQL editor de Supabase.
-- Todo corre en un bloque que termina con RAISE EXCEPTION: nada queda guardado.
-- Cada punto debe decir "ok" o mostrar lo esperado entre paréntesis.
do $$
declare
  v_plan uuid; a uuid; b uuid;
  pa_pla uuid; pa_sup uuid; pa_tec uuid; pa_ger uuid; pb uuid;
  ua_pla uuid := gen_random_uuid(); ua_sup uuid := gen_random_uuid(); ua_tec uuid := gen_random_uuid();
  ua_ger uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  sa_pla uuid := gen_random_uuid(); sa_sup uuid := gen_random_uuid(); sa_tec uuid := gen_random_uuid();
  sa_ger uuid := gen_random_uuid(); sb uuid := gen_random_uuid();
  car_a uuid; car_b uuid; cat uuid; eq1 uuid; eq2 uuid; eq3 uuid; eq_fuera uuid; ub_taller uuid;
  r1 uuid; r2 uuid; r3 uuid;
  v_res text := ''; v_n int; v_txt text; v_num numeric;
  hoy date := (now() at time zone 'America/Lima')::date;
begin
  select id into v_plan from public.planes where codigo = 'ESTANDAR';
  insert into public.empresas (nombre, ruc, slug, plan_id) values ('Est A', '20777777791', 'est-a-x', v_plan) returning id into a;
  insert into public.empresas (nombre, ruc, slug, plan_id) values ('Est B', '20777777792', 'est-b-x', v_plan) returning id into b;
  insert into public.membresias (empresa_id, plan_id, fecha_inicio, fecha_fin, monto) values
    (a, v_plan, current_date - 1, current_date + 29, 380), (b, v_plan, current_date - 1, current_date + 29, 380);
  insert into public.cargos (empresa_id, nombre) values (a, 'Mecánico') returning id into car_a;
  insert into public.cargos (empresa_id, nombre) values (b, 'Mecánico') returning id into car_b;
  insert into public.personas (empresa_id, nombres, apellidos, cargo_id) values (a, 'Pia', 'Pla', car_a) returning id into pa_pla;
  insert into public.personas (empresa_id, nombres, apellidos, cargo_id) values (a, 'Sus', 'Sup', car_a) returning id into pa_sup;
  insert into public.personas (empresa_id, nombres, apellidos, cargo_id) values (a, 'Tito', 'Tec', car_a) returning id into pa_tec;
  insert into public.personas (empresa_id, nombres, apellidos, cargo_id) values (a, 'Gina', 'Ger', car_a) returning id into pa_ger;
  insert into public.personas (empresa_id, nombres, apellidos, cargo_id) values (b, 'Beto', 'B', car_b) returning id into pb;
  insert into auth.users (id, email) values (ua_pla, 'xp.a@x.pe'), (ua_sup, 'xs.a@x.pe'), (ua_tec, 'xt.a@x.pe'),
    (ua_ger, 'xg.a@x.pe'), (ub, 'xp.b@x.pe');
  insert into auth.sessions (id, user_id) values (sa_pla, ua_pla), (sa_sup, ua_sup), (sa_tec, ua_tec), (sa_ger, ua_ger), (sb, ub);
  insert into public.usuarios (id, empresa_id, persona_id, rol, correo) values
    (ua_pla, a, pa_pla, 'PLANIFICADOR', 'xp.a@x.pe'), (ua_sup, a, pa_sup, 'SUPERVISOR', 'xs.a@x.pe'),
    (ua_tec, a, pa_tec, 'TECNICO', 'xt.a@x.pe'), (ua_ger, a, pa_ger, 'GERENTE', 'xg.a@x.pe'),
    (ub, b, pb, 'PLANIFICADOR', 'xp.b@x.pe');
  insert into public.categorias_equipo (empresa_id, nombre, tipo_medidor) values (a, 'Volquete', 'HORAS') returning id into cat;
  insert into public.ubicaciones (empresa_id, nombre, tipo) values (a, 'Taller central', 'LUGAR') returning id into ub_taller;
  insert into public.equipos (empresa_id, codigo, categoria_id) values (a, 'VOL-1', cat) returning id into eq1;
  insert into public.equipos (empresa_id, codigo, categoria_id, ubicacion_id) values (a, 'VOL-2', cat, ub_taller) returning id into eq2;
  insert into public.equipos (empresa_id, codigo, categoria_id, incluir_en_estatus) values (a, 'VOL-X', cat, false) returning id into eq_fuera;

  -- 1. Fuera de las funciones nadie escribe (ni el planificador).
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', ua_pla, sa_pla), true);
  execute 'set local role authenticated';
  begin insert into public.estatus_reportes (empresa_id, fecha) values (a, hoy); v_res := v_res || '1 FALLO; ';
  exception when insufficient_privilege then v_res := v_res || '1 ok; '; end;

  -- 2. Fecha futura rechazada.
  begin perform public.crear_estatus_reporte(hoy + 1); v_res := v_res || '2 FALLO; ';
  exception when check_violation then v_res := v_res || '2 ok; '; end;

  -- 3. Crear el primer día: entran los 2 incluidos (no VOL-X), todos OPERATIVO, sin "nuevo".
  r1 := public.crear_estatus_reporte(hoy - 2);
  select count(*), count(*) filter (where nuevo) into v_n, v_num from public.estatus_reporte_equipos where reporte_id = r1;
  v_res := v_res || format('3 equipos=%s nuevos=%s (2 0); ', v_n, v_num);
  select ubicacion_id::text into v_txt from public.estatus_reporte_equipos where reporte_id = r1 and equipo_id = eq2;
  v_res := v_res || format('3b ubicacion del maestro %s; ', case when v_txt = ub_taller::text then 'ok' else 'FALLO' end);

  -- 4. Fecha repetida rechazada.
  begin perform public.crear_estatus_reporte(hoy - 2); v_res := v_res || '4 FALLO; ';
  exception when unique_violation then v_res := v_res || '4 ok; '; end;

  -- 5. Captura: parado sin horas se guarda (null); disponible fuerza 0 h.
  perform public.guardar_estatus_equipo(r1, eq1, '{"estado":"INOPERATIVO","horas":"","motivo":"Motor"}');
  select horas into v_num from public.estatus_reporte_equipos where reporte_id = r1 and equipo_id = eq1;
  v_res := v_res || format('5 horas=%s (null); ', coalesce(v_num::text, 'null'));
  perform public.guardar_estatus_equipo(r1, eq2, '{"estado":"STAND_BY","horas":"7","motivo":"Sin operador"}');
  select horas into v_num from public.estatus_reporte_equipos where reporte_id = r1 and equipo_id = eq2;
  v_res := v_res || format('5b horas=%s (0.00); ', v_num);
  perform public.guardar_estatus_equipo(r1, eq1, '{"estado":"INOPERATIVO","horas":"3.456","motivo":"Motor"}');
  select horas into v_num from public.estatus_reporte_equipos where reporte_id = r1 and equipo_id = eq1;
  v_res := v_res || format('5c horas=%s (3.46); ', v_num);
  begin perform public.guardar_estatus_equipo(r1, eq1, '{"estado":"ROTO"}'); v_res := v_res || '5d FALLO; ';
  exception when check_violation then v_res := v_res || '5d ok; '; end;
  begin perform public.guardar_estatus_equipo(r1, eq1, '{"estado":"INOPERATIVO","horas":"-1"}'); v_res := v_res || '5e FALLO; ';
  exception when check_violation then v_res := v_res || '5e ok; '; end;

  -- 6. «Otro…» crea la ubicación (planificador); repetida reutiliza la misma.
  perform public.guardar_estatus_equipo(r1, eq2, '{"estado":"STAND_BY","ubicacion_nueva":"Frente Norte"}');
  perform public.guardar_estatus_equipo(r1, eq1, '{"estado":"INOPERATIVO","horas":"3","motivo":"Motor","ubicacion_nueva":"frente norte"}');
  execute 'reset role';
  select count(*) into v_n from public.ubicaciones where empresa_id = a and public.normalizar_nombre(nombre) = public.normalizar_nombre('Frente Norte');
  v_res := v_res || format('6 ubicaciones=%s (1); ', v_n);

  -- 7. El técnico captura, pero no crea ubicaciones ni elimina borradores.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', ua_tec, sa_tec), true);
  execute 'set local role authenticated';
  perform public.guardar_estatus_equipo(r1, eq2, '{"estado":"OPERATIVO"}');
  v_res := v_res || '7 ok captura; ';
  begin perform public.guardar_estatus_equipo(r1, eq2, '{"estado":"OPERATIVO","ubicacion_nueva":"Otra"}'); v_res := v_res || '7b FALLO; ';
  exception when insufficient_privilege then v_res := v_res || '7b ok; '; end;
  begin perform public.eliminar_estatus_borrador(r1); v_res := v_res || '7c FALLO; ';
  exception when insufficient_privilege then v_res := v_res || '7c ok; '; end;
  -- El técnico no lee equipos, pero el detalle sí le llega con código y categoría.
  select count(*) into v_n from public.equipos;
  v_res := v_res || format('7d equipos visibles=%s (0); ', v_n);
  select count(*) into v_n from public.estatus_detalle(r1) where codigo like 'VOL-%' and categoria = 'Volquete';
  v_res := v_res || format('7e detalle=%s (2); ', v_n);
  execute 'reset role';

  -- 8. El gerente lee pero no captura.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', ua_ger, sa_ger), true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.v_estatus_resumen;
  v_res := v_res || format('8 lee=%s (1); ', v_n);
  begin perform public.guardar_estatus_equipo(r1, eq1, '{"estado":"OPERATIVO"}'); v_res := v_res || '8b FALLO; ';
  exception when insufficient_privilege then v_res := v_res || '8b ok; '; end;
  begin perform public.crear_estatus_reporte(hoy - 1); v_res := v_res || '8c FALLO; ';
  exception when insufficient_privilege then v_res := v_res || '8c ok; '; end;
  execute 'reset role';

  -- 9. Otra empresa no ve ni toca el reporte de A.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', ub, sb), true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.estatus_reportes;
  v_res := v_res || format('9 ve=%s (0); ', v_n);
  select count(*) into v_n from public.estatus_detalle(r1);
  v_res := v_res || format('9b detalle=%s (0); ', v_n);
  begin perform public.guardar_estatus_equipo(r1, eq1, '{"estado":"OPERATIVO"}'); v_res := v_res || '9c FALLO; ';
  exception when no_data_found then v_res := v_res || '9c ok; '; end;
  begin perform public.crear_estatus_reporte(hoy); v_res := v_res || '9d FALLO; ';
  exception when check_violation then v_res := v_res || '9d ok maestro vacío; '; end;
  execute 'reset role';

  -- 10. Herencia: el borrador NO se copia; se copia el último CERRADO con detalle.
  -- (cierre a mano hasta E2; como supervisor de A, que es quien queda en actualizado_por)
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', ua_sup, sa_sup), true);
  update public.estatus_reportes set situacion = 'CERRADO', cerrado_por = pa_sup, cerrado_en = now() where id = r1;
  update public.estatus_reporte_equipos set estado = 'INOPERATIVO', horas = 5, motivo = 'Motor', ubicacion_id = ub_taller
   where reporte_id = r1 and equipo_id = eq1;
  insert into public.equipos (empresa_id, codigo, categoria_id) values (a, 'VOL-3', cat) returning id into eq3;
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', ua_sup, sa_sup), true);
  execute 'set local role authenticated';
  r2 := public.crear_estatus_reporte(hoy - 1);
  select format('%s/%s/%s/%s', estado, horas, motivo, (ubicacion_id = ub_taller)) into v_txt
    from public.estatus_reporte_equipos where reporte_id = r2 and equipo_id = eq1;
  v_res := v_res || format('10 parado=%s (INOPERATIVO/5.00/Motor/true); ', v_txt);
  select format('%s/%s/%s', estado, horas, coalesce(motivo, 'null')) into v_txt
    from public.estatus_reporte_equipos where reporte_id = r2 and equipo_id = eq2;
  v_res := v_res || format('10b disponible=%s (OPERATIVO/0.00/null); ', v_txt);
  select nuevo::text into v_txt from public.estatus_reporte_equipos where reporte_id = r2 and equipo_id = eq3;
  v_res := v_res || format('10c VOL-3 nuevo=%s (true); ', v_txt);
  -- r3 (hoy) también copia r1 (r2 es borrador).
  perform public.guardar_estatus_equipo(r2, eq1, '{"estado":"OPERATIVO"}');
  r3 := public.crear_estatus_reporte(hoy);
  select estado into v_txt from public.estatus_reporte_equipos where reporte_id = r3 and equipo_id = eq1;
  v_res := v_res || format('10d base cerrado=%s (INOPERATIVO); ', v_txt);

  -- 11. Cerrado no se edita.
  begin perform public.guardar_estatus_equipo(r1, eq1, '{"estado":"OPERATIVO"}'); v_res := v_res || '11 FALLO; ';
  exception when sqlstate 'MT004' then v_res := v_res || '11 ok; '; end;
  execute 'reset role';

  -- 12. Equipos nuevos: agrega los que faltan, no quita.
  insert into public.equipos (empresa_id, codigo, categoria_id) values (a, 'VOL-4', cat);
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', ua_pla, sa_pla), true);
  execute 'set local role authenticated';
  v_n := public.agregar_estatus_equipos_nuevos(r3);
  v_res := v_res || format('12 agregados=%s (1); ', v_n);
  v_n := public.agregar_estatus_equipos_nuevos(r3);
  v_res := v_res || format('12b otra vez=%s (0); ', v_n);

  -- 13. Planificador elimina un borrador; no uno cerrado.
  perform public.eliminar_estatus_borrador(r3);
  select count(*) into v_n from public.estatus_reportes where id = r3;
  v_res := v_res || format('13 quedan=%s (0); ', v_n);
  begin perform public.eliminar_estatus_borrador(r1); v_res := v_res || '13b FALLO; ';
  exception when sqlstate 'MT004' then v_res := v_res || '13b ok; '; end;

  -- 14. Resumen.
  select format('%s/%s/%s/%s', total, inoperativos, horas, operativos) into v_txt from public.v_estatus_resumen where id = r1;
  v_res := v_res || format('14 resumen=%s (2/1/5.00/0 o 1); ', v_txt);
  execute 'reset role';

  -- 15. Sin sesión: nada.
  perform set_config('request.jwt.claims', '{}', true);
  execute 'set local role anon';
  begin perform public.crear_estatus_reporte(hoy); v_res := v_res || '15 FALLO; ';
  exception when insufficient_privilege then v_res := v_res || '15 ok anon; '; end;
  execute 'reset role';

  raise exception 'RESULTADOS: %', v_res;
end $$;
