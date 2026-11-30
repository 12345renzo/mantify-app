-- Fase 2: visibilidad por rol en Registro de intervenciones. Pegar en el SQL editor; todo se revierte al final.
do $$
declare
  v_plan uuid; a uuid; cat uuid; eq uuid; mci uuid; i1 uuid; v_n int; v_res text := ''; v_txt text;
  pt1 uuid; pt2 uuid; ps1 uuid; ps2 uuid; pp uuid; pg uuid;
  t1 uuid := gen_random_uuid(); t2 uuid := gen_random_uuid(); s1 uuid := gen_random_uuid(); s2 uuid := gen_random_uuid();
  pl uuid := gen_random_uuid(); ge uuid := gen_random_uuid();
  hoy date := (now() at time zone 'America/Lima')::date;
  h5 text := to_char(now() at time zone 'America/Lima' - interval '5 hours', 'YYYY-MM-DD"T"HH24:MI');
  h1 text := to_char(now() at time zone 'America/Lima' - interval '1 hour', 'YYYY-MM-DD"T"HH24:MI');
  u uuid; nombre text;
begin
  select id into v_plan from public.planes where codigo = 'ESTANDAR';
  insert into public.empresas (nombre, ruc, slug, plan_id) values ('Vis A', '20777777795', 'vis-a-x', v_plan) returning id into a;
  insert into public.membresias (empresa_id, plan_id, fecha_inicio, fecha_fin, monto) values (a, v_plan, current_date - 1, current_date + 29, 380);
  insert into public.personas (empresa_id, nombres, apellidos) values (a, 'Tec', 'Uno') returning id into pt1;
  insert into public.personas (empresa_id, nombres, apellidos) values (a, 'Tec', 'Dos') returning id into pt2;
  insert into public.personas (empresa_id, nombres, apellidos) values (a, 'Sup', 'Uno') returning id into ps1;
  insert into public.personas (empresa_id, nombres, apellidos) values (a, 'Sup', 'Dos') returning id into ps2;
  insert into public.personas (empresa_id, nombres, apellidos) values (a, 'Plan', 'Uno') returning id into pp;
  insert into public.personas (empresa_id, nombres, apellidos) values (a, 'Ger', 'Uno') returning id into pg;
  insert into auth.users (id, email) values (t1, 'v.t1@x.pe'), (t2, 'v.t2@x.pe'), (s1, 'v.s1@x.pe'), (s2, 'v.s2@x.pe'), (pl, 'v.pl@x.pe'), (ge, 'v.ge@x.pe');
  insert into auth.sessions (id, user_id) select gen_random_uuid(), x from unnest(array[t1, t2, s1, s2, pl, ge]) x;
  insert into public.usuarios (id, empresa_id, persona_id, rol, correo) values
    (t1, a, pt1, 'TECNICO', 'v.t1@x.pe'), (t2, a, pt2, 'TECNICO', 'v.t2@x.pe'), (s1, a, ps1, 'SUPERVISOR', 'v.s1@x.pe'),
    (s2, a, ps2, 'SUPERVISOR', 'v.s2@x.pe'), (pl, a, pp, 'PLANIFICADOR', 'v.pl@x.pe'), (ge, a, pg, 'GERENTE', 'v.ge@x.pe');
  insert into public.categorias_equipo (empresa_id, nombre, tipo_medidor) values (a, 'Camión', 'HORAS') returning id into cat;
  insert into public.equipos (empresa_id, codigo, categoria_id, horometro_actual) values (a, 'VQ-1', cat, 100) returning id into eq;
  insert into public.motivos_parada (empresa_id, codigo, nombre) values (a, 'MCI', 'Correctivo') returning id into mci;

  -- T1 registra I1 (responsable él mismo) y se asigna S1 como supervisor.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', t1, (select id from auth.sessions where user_id = t1)), true);
  execute 'set local role authenticated';
  i1 := public.iniciar_intervencion(jsonb_build_object('equipo_id', eq, 'motivo_id', mci, 'inicio', h5, 'horometro_inicio', 100, 'responsable_id', pt1), '{}', false, gen_random_uuid());
  execute 'reset role';
  update public.intervenciones set supervisor_id = s1 where id = i1;

  -- 1. Quién la ve (tabla directa y reporte).
  foreach u in array array[t1, t2, s1, s2, pl, ge] loop
    perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', u, (select id from auth.sessions where user_id = u)), true);
    execute 'set local role authenticated';
    select count(*) into v_n from public.intervenciones where id = i1;
    v_txt := v_n::text;
    select count(*) into v_n from public.intervenciones_reporte(hoy - 1, hoy, true);
    v_txt := v_txt || '/' || v_n;
    select count(*) into v_n from public.intervenciones_ranking(hoy - 1, hoy);
    execute 'reset role';
    select correo into nombre from public.usuarios where id = u;
    v_res := v_res || format('%s ve=%s ranking=%s; ', split_part(nombre, '@', 1), v_txt, v_n);
  end loop;
  v_res := v_res || '(esperado t1 1/1, t2 0/0, s1 1/1, s2 0/0, pl 1/1, ge 1/1; ranking 1 para todos) ';

  -- 2. T2 no la cierra; tampoco S1 (asignado, no la creó); el duplicado igual se bloquea aunque T2 no la vea.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', t2, (select id from auth.sessions where user_id = t2)), true);
  execute 'set local role authenticated';
  begin perform public.cerrar_intervencion(i1, jsonb_build_object('fin', h1, 'horometro_fin', 101, 'descripcion', 'x'), '{}', true, gen_random_uuid());
    v_res := v_res || '2 FALLO t2 cerró; ';
  exception when insufficient_privilege then v_res := v_res || '2 ok t2 no cierra; '; end;
  begin perform public.iniciar_intervencion(jsonb_build_object('equipo_id', eq, 'motivo_id', mci, 'inicio', h5, 'horometro_inicio', 100, 'responsable_id', pt2), '{}', true, gen_random_uuid());
    v_res := v_res || '2b FALLO duplicado; ';
  exception when unique_violation then v_res := v_res || '2b ok duplicado bloqueado; '; end;
  begin perform public.importar_intervenciones('[]'::jsonb); v_res := v_res || '2c FALLO técnico importó; ';
  exception when insufficient_privilege then v_res := v_res || '2c ok técnico no importa; '; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', s1, (select id from auth.sessions where user_id = s1)), true);
  execute 'set local role authenticated';
  begin perform public.cerrar_intervencion(i1, jsonb_build_object('fin', h1, 'horometro_fin', 101, 'descripcion', 'x'), '{}', true, gen_random_uuid());
    v_res := v_res || '3 FALLO s1 cerró; ';
  exception when insufficient_privilege then v_res := v_res || '3 ok s1 no cierra; '; end;
  begin perform public.importar_intervenciones('[]'::jsonb); v_res := v_res || '3b FALLO supervisor importó; ';
  exception when insufficient_privilege then v_res := v_res || '3b ok supervisor no importa; '; end;
  execute 'reset role';
  -- 4. T1 sí la cierra.
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated","session_id":"%s"}', t1, (select id from auth.sessions where user_id = t1)), true);
  execute 'set local role authenticated';
  perform public.cerrar_intervencion(i1, jsonb_build_object('fin', h1, 'horometro_fin', 101, 'descripcion', 'Arreglo'), '{}', true, gen_random_uuid());
  execute 'reset role';
  v_res := v_res || format('4 estado=%s (CERRADA); ', (select estado from public.intervenciones where id = i1));

  raise exception 'RESULTADOS (todo revertido): %', v_res;
end $$;
