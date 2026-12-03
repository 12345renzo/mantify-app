-- ⚠ HISTORIAL, NO VOLVER A EJECUTAR: estas versiones de _intervencion_firmar / intervencion_detalle usan
-- intervencion_firmas.cargo (texto), que se eliminó el 2026-12-03. La versión vigente está en cargos.sql (paso 3).
-- Fase 3 (2026-11-30): formato F-40 y V°B° del supervisor en Registro de intervenciones. Ya aplicado.
begin;

-- 1. Columnas nuevas. vb_estado nulo = "no aplica" (las intervenciones de antes del F-40).
alter table public.intervenciones
  add column tipo_parada text check (tipo_parada in ('PLANIFICADA','NO_PLANIFICADA','OTROS')),
  add column turno text not null default 'DIA' check (turno in ('DIA','NOCHE')),
  add column lugar_id uuid, add column frente_id uuid,
  add column horas_reales numeric(8,2) check (horas_reales >= 0),
  add column motivo_otro text check (length(btrim(motivo_otro)) between 1 and 120),
  add column sintoma text check (length(sintoma) <= 2000),
  add column observaciones text check (length(observaciones) <= 3000),
  add column vb_estado text check (vb_estado in ('PENDIENTE','APROBADO','OBSERVADO')),
  add column vb_nota text check (length(vb_nota) <= 1000),
  add column vb_por uuid, add column vb_en timestamptz,
  add constraint intervenciones_lugar_id_empresa_id_fkey foreign key (lugar_id, empresa_id) references public.ubicaciones(id, empresa_id),
  add constraint intervenciones_frente_id_empresa_id_fkey foreign key (frente_id, empresa_id) references public.ubicaciones(id, empresa_id),
  add constraint intervenciones_vb_por_empresa_id_fkey foreign key (vb_por, empresa_id) references public.usuarios(id, empresa_id);
update public.intervenciones set tipo_parada = case when es_planificado then 'PLANIFICADA' else 'NO_PLANIFICADA' end;
alter table public.intervenciones alter column tipo_parada set not null;
create index intervenciones_vb_pendiente on public.intervenciones (empresa_id, supervisor_id) where vb_estado = 'PENDIENTE' and eliminado_en is null;

alter table public.intervencion_archivos
  add column etapa text not null default 'DESPUES' check (etapa in ('ANTES','DURANTE','DESPUES')),
  add column descripcion text check (length(descripcion) <= 200);

-- 2. Tablas hijas: solo lectura por RLS (se escribe por funciones), visibles si se ve la intervención.
create table public.intervencion_sistemas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  intervencion_id uuid not null,
  sistema_id uuid,
  otro text check (length(btrim(otro)) between 1 and 120),
  orden smallint not null check (orden between 1 and 30),
  foreign key (intervencion_id, empresa_id) references public.intervenciones(id, empresa_id) on delete cascade,
  foreign key (sistema_id, empresa_id) references public.sistemas_mantenimiento(id, empresa_id),
  check ((sistema_id is null) <> (otro is null)),
  unique (intervencion_id, orden));
create table public.intervencion_tareas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  intervencion_id uuid not null,
  orden smallint not null check (orden between 1 and 12),
  descripcion text not null check (length(btrim(descripcion)) between 1 and 500),
  tecnico text check (length(btrim(tecnico)) between 1 and 120),
  hh numeric(6,2) check (hh >= 0 and hh <= 999),
  foreign key (intervencion_id, empresa_id) references public.intervenciones(id, empresa_id) on delete cascade,
  unique (intervencion_id, orden));
create table public.intervencion_materiales (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  intervencion_id uuid not null,
  orden smallint not null check (orden between 1 and 10),
  material text not null check (length(btrim(material)) between 1 and 200),
  cantidad numeric(10,2) check (cantidad > 0 and cantidad <= 99999999),
  unidad text check (length(btrim(unidad)) between 1 and 20),
  observacion text check (length(observacion) <= 200),
  foreign key (intervencion_id, empresa_id) references public.intervenciones(id, empresa_id) on delete cascade,
  unique (intervencion_id, orden));
create table public.intervencion_firmas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  intervencion_id uuid not null,
  tipo text not null check (tipo in ('RESPONSABLE','SUPERVISOR')),
  usuario_id uuid not null,
  persona_id uuid not null,
  nombre_firmante text not null,
  cargo text,
  archivo_id uuid not null,
  hash_contenido text not null,
  vigente boolean not null default true,
  creado_en timestamptz not null default now(),
  foreign key (intervencion_id, empresa_id) references public.intervenciones(id, empresa_id) on delete cascade,
  foreign key (usuario_id, empresa_id) references public.usuarios(id, empresa_id),
  foreign key (persona_id, empresa_id) references public.personas(id, empresa_id),
  foreign key (archivo_id, empresa_id) references public.archivos(id, empresa_id));
create unique index intervencion_firmas_vigente on public.intervencion_firmas (intervencion_id, tipo) where vigente;
create table public.intervencion_historial_vb (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  intervencion_id uuid not null,
  evento text not null check (evento in ('ENVIAR','EDITAR','APROBAR','OBSERVAR')),
  estado_nuevo text not null check (estado_nuevo in ('PENDIENTE','APROBADO','OBSERVADO')),
  nota text check (length(nota) <= 1000),
  usuario_id uuid not null,
  clave uuid not null,
  creado_en timestamptz not null default now(),
  foreign key (intervencion_id, empresa_id) references public.intervenciones(id, empresa_id) on delete cascade,
  foreign key (usuario_id, empresa_id) references public.usuarios(id, empresa_id),
  unique (empresa_id, clave));
create index intervencion_sistemas_i on public.intervencion_sistemas (intervencion_id);
create index intervencion_tareas_i on public.intervencion_tareas (intervencion_id);
create index intervencion_materiales_i on public.intervencion_materiales (intervencion_id);
create index intervencion_firmas_i on public.intervencion_firmas (intervencion_id);
create index intervencion_historial_vb_i on public.intervencion_historial_vb (intervencion_id);

alter table public.intervencion_sistemas enable row level security;
alter table public.intervencion_tareas enable row level security;
alter table public.intervencion_materiales enable row level security;
alter table public.intervencion_firmas enable row level security;
alter table public.intervencion_historial_vb enable row level security;
create policy intervencion_sistemas_leer on public.intervencion_sistemas for select to authenticated using (
  empresa_id = (select public.mi_empresa_id()) and exists (select 1 from public.intervenciones i where i.id = intervencion_id));
create policy intervencion_tareas_leer on public.intervencion_tareas for select to authenticated using (
  empresa_id = (select public.mi_empresa_id()) and exists (select 1 from public.intervenciones i where i.id = intervencion_id));
create policy intervencion_materiales_leer on public.intervencion_materiales for select to authenticated using (
  empresa_id = (select public.mi_empresa_id()) and exists (select 1 from public.intervenciones i where i.id = intervencion_id));
create policy intervencion_firmas_leer on public.intervencion_firmas for select to authenticated using (
  empresa_id = (select public.mi_empresa_id()) and exists (select 1 from public.intervenciones i where i.id = intervencion_id));
create policy intervencion_historial_vb_leer on public.intervencion_historial_vb for select to authenticated using (
  empresa_id = (select public.mi_empresa_id()) and exists (select 1 from public.intervenciones i where i.id = intervencion_id));

-- 3. Firma congelada (como _firmar de backlogs): la imagen del perfil y un hash del registro firmado.
create function public._intervencion_firmar(p_empresa uuid, p_id uuid, p_tipo text, p_uid uuid, p_persona uuid)
 returns void language plpgsql security definer set search_path to '' as $f$
declare v_archivo uuid; v_nombre text; v_cargo text; v_hash text;
begin
  select firma_archivo_id, nombres || ' ' || apellidos, cargo into v_archivo, v_nombre, v_cargo
    from public.personas where id = p_persona and empresa_id = p_empresa;
  if v_archivo is null then raise exception 'sin_firma' using errcode = '23514'; end if;
  select encode(sha256(convert_to(to_jsonb(i)::text, 'UTF8')), 'hex') into v_hash from public.intervenciones i where i.id = p_id;
  update public.intervencion_firmas set vigente = false where intervencion_id = p_id and tipo = p_tipo and vigente;
  insert into public.intervencion_firmas (empresa_id, intervencion_id, tipo, usuario_id, persona_id, nombre_firmante, cargo, archivo_id, hash_contenido)
  values (p_empresa, p_id, p_tipo, p_uid, p_persona, v_nombre, v_cargo, v_archivo, v_hash);
end $f$;

-- 4. Guarda los datos del F-40 (cerrar y editar). Valida todo; deja la intervención CERRADA y el V°B° PENDIENTE.
create function public._intervencion_guardar_f40(p_empresa uuid, p_uid uuid, p_persona uuid, p_zona text, p_id uuid, p_datos jsonb, p_fotos text[])
 returns void language plpgsql security definer set search_path to '' as $f$
declare p record; v_fin timestamptz; v_horo numeric; v_horas numeric; v_tipo text; v_motivo uuid; v_motivo_cod text;
  v_lugar uuid; v_frente uuid; v_par uuid; v_dem uuid; v_sup uuid; v_resp_user uuid; v_n int; v_desc text; x jsonb; i int; r text;
begin
  select * into p from public.intervenciones where id = p_id and empresa_id = p_empresa;
  v_fin := (p_datos->>'fin')::timestamp at time zone p_zona;
  v_horo := (p_datos->>'horometro_fin')::numeric;
  v_horas := (p_datos->>'horas_reales')::numeric;
  v_tipo := p_datos->>'tipo_parada';
  v_motivo := coalesce(nullif(p_datos->>'motivo_id','')::uuid, p.motivo_id);
  v_lugar := nullif(p_datos->>'lugar_id','')::uuid; v_frente := nullif(p_datos->>'frente_id','')::uuid;
  v_par := nullif(p_datos->>'area_parada_id','')::uuid; v_dem := nullif(p_datos->>'area_demora_id','')::uuid;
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
  perform 1 from public.ubicaciones where id = v_lugar and empresa_id = p_empresa and tipo = 'LUGAR';
  if not found then raise exception 'lugar_no_valido' using errcode = '23503'; end if;
  perform 1 from public.ubicaciones where id = v_frente and empresa_id = p_empresa and tipo = 'FRENTE';
  if not found then raise exception 'frente_no_valido' using errcode = '23503'; end if;
  perform 1 from public.areas_responsables where id = v_par and empresa_id = p_empresa and tipo = 'PARADA';
  if not found then raise exception 'area_no_valida' using errcode = '23503'; end if;
  perform 1 from public.areas_responsables where id = v_dem and empresa_id = p_empresa and tipo = 'DEMORA';
  if not found then raise exception 'area_no_valida' using errcode = '23503'; end if;
  -- Supervisor que valida: cuenta SUPERVISOR activa; nunca quien la registró ni su responsable.
  select u.id into v_resp_user from public.usuarios u where u.persona_id = p.responsable_id and u.empresa_id = p_empresa;
  perform 1 from public.usuarios u where u.id = v_sup and u.empresa_id = p_empresa and u.rol = 'SUPERVISOR' and u.estado = 'ACTIVA'
    and u.id is distinct from p.creado_por and u.id is distinct from v_resp_user and u.id <> p_uid;
  if not found then raise exception 'supervisor_no_valido' using errcode = '23514'; end if;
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
    lugar_id = v_lugar, frente_id = v_frente, area_parada_id = v_par, area_demora_id = v_dem, supervisor_id = v_sup,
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
    insert into public.intervencion_tareas (empresa_id, intervencion_id, orden, descripcion, tecnico, hh)
    values (p_empresa, p_id, i, btrim(x->>'descripcion'), nullif(btrim(x->>'tecnico'), ''), nullif(x->>'hh','')::numeric);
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

  -- Una edición invalida la firma del supervisor; el responsable firma de nuevo (la suya o, si es externo, la de quien registra).
  update public.intervencion_firmas set vigente = false where intervencion_id = p_id and tipo = 'SUPERVISOR' and vigente;
  perform public._intervencion_firmar(p_empresa, p_id, 'RESPONSABLE', p_uid, coalesce(p.responsable_id, p_persona));
  perform public._intervencion_lectura(p_empresa, p.equipo_id, v_horo, (v_fin at time zone p_zona)::date, p_id);
  perform public._intervencion_estado_equipo(p_empresa, p.equipo_id);
end $f$;

-- 5. Iniciar: tipo (por defecto según el motivo), turno, lugar, frente y síntoma; el técnico es su propio responsable; hasta 6 fotos.
create or replace function public.iniciar_intervencion(p_datos jsonb, p_fotos text[], p_confirmar_cruce boolean, p_clave uuid)
 returns uuid language plpgsql security definer set search_path to '' as $f$
declare a record; v_id uuid; v_equipo uuid := (p_datos->>'equipo_id')::uuid; v_motivo uuid := (p_datos->>'motivo_id')::uuid;
  v_resp uuid := nullif(p_datos->>'responsable_id','')::uuid; v_inicio timestamptz; v_plan boolean; v_cruce boolean; r text;
  v_horo numeric := (p_datos->>'horometro_inicio')::numeric; v_tipo text;
  v_lugar uuid := nullif(p_datos->>'lugar_id','')::uuid; v_frente uuid := nullif(p_datos->>'frente_id','')::uuid;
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
  v_tipo := coalesce(nullif(p_datos->>'tipo_parada',''), case when v_plan then 'PLANIFICADA' else 'NO_PLANIFICADA' end);
  if v_tipo not in ('PLANIFICADA','NO_PLANIFICADA','OTROS') then raise exception 'tipo_no_valido' using errcode = '23514'; end if;
  -- El técnico siempre queda como responsable.
  if a.rol = 'TECNICO' then v_resp := a.persona; end if;
  if v_resp is not null then
    perform 1 from public.personas where id = v_resp and empresa_id = a.empresa and estado = 'ACTIVA';
    if not found then raise exception 'responsable_no_valido' using errcode = '23503'; end if;
  end if;
  if v_lugar is not null then
    perform 1 from public.ubicaciones where id = v_lugar and empresa_id = a.empresa and tipo = 'LUGAR' and activo;
    if not found then raise exception 'lugar_no_valido' using errcode = '23503'; end if;
  end if;
  if v_frente is not null then
    perform 1 from public.ubicaciones where id = v_frente and empresa_id = a.empresa and tipo = 'FRENTE' and activo;
    if not found then raise exception 'frente_no_valido' using errcode = '23503'; end if;
  end if;
  if coalesce(array_length(p_fotos, 1), 0) > 6 then raise exception 'fotos_maximo' using errcode = '23514'; end if;
  v_cruce := public._intervencion_cruce(a.empresa, v_equipo, v_inicio, null, null);
  if v_cruce and not coalesce(p_confirmar_cruce, false) then raise exception 'cruce' using errcode = 'MT005'; end if;
  insert into public.intervenciones (empresa_id, codigo, equipo_id, motivo_id, es_planificado, tipo_parada, turno, lugar_id, frente_id,
    sintoma, inicio, horometro_inicio, responsable_id, responsable_externo, cruce_confirmado, clave, creado_por, actualizado_por)
  values (a.empresa, public.siguiente_codigo(a.empresa, 'INTERVENCION'), v_equipo, v_motivo, v_tipo = 'PLANIFICADA', v_tipo,
    coalesce(nullif(p_datos->>'turno',''), 'DIA'), v_lugar, v_frente, nullif(btrim(p_datos->>'sintoma'), ''), v_inicio, v_horo,
    v_resp, case when v_resp is null then nullif(btrim(p_datos->>'responsable_externo'), '') end, v_cruce, p_clave, a.uid, a.uid)
  returning id into v_id;
  foreach r in array coalesce(p_fotos, '{}') loop
    insert into public.intervencion_archivos (empresa_id, intervencion_id, archivo_id, creado_por)
    values (a.empresa, v_id, public._registrar_archivo(a.empresa, a.uid, r), a.uid);
  end loop;
  perform public._intervencion_lectura(a.empresa, v_equipo, v_horo, (v_inicio at time zone a.zona)::date, v_id);
  perform public._intervencion_estado_equipo(a.empresa, v_equipo);
  return v_id;
end $f$;

-- 6. Cerrar con el F-40 (la abierta pasa a CERRADA con V°B° PENDIENTE).
create or replace function public.cerrar_intervencion(p_intervencion uuid, p_datos jsonb, p_fotos text[], p_confirmar_cruce boolean, p_clave uuid)
 returns void language plpgsql security definer set search_path to '' as $f$
declare a record; p record; v_fin timestamptz; v_cruce boolean;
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
  if v_fin is not null and v_fin > p.inicio then
    v_cruce := public._intervencion_cruce(a.empresa, p.equipo_id, p.inicio, v_fin, p.id);
    if v_cruce and not coalesce(p_confirmar_cruce, false) then raise exception 'cruce' using errcode = 'MT005'; end if;
  end if;
  perform public._intervencion_guardar_f40(a.empresa, a.uid, a.persona, a.zona, p.id, p_datos, p_fotos);
  update public.intervenciones set cruce_confirmado = coalesce(v_cruce, false), clave_cierre = p_clave, cerrado_por = a.uid, cerrado_en = now(),
    version = version + 1, actualizado_en = now(), actualizado_por = a.uid
   where id = p.id;
  insert into public.intervencion_historial_vb (empresa_id, intervencion_id, evento, estado_nuevo, usuario_id, clave)
  values (a.empresa, p.id, 'ENVIAR', 'PENDIENTE', a.uid, p_clave);
end $f$;

-- 7. Registrar de una vez (trabajo ya terminado): iniciar y cerrar en la misma transacción.
create function public.registrar_intervencion(p_datos jsonb, p_fotos text[], p_confirmar_cruce boolean, p_clave uuid)
 returns uuid language plpgsql security definer set search_path to '' as $f$
declare v_id uuid;
begin
  -- Al iniciar no se revisa el cruce (aún sin salida): lo revisa el cierre con la hora real.
  v_id := public.iniciar_intervencion(p_datos, '{}', true, p_clave);
  perform public.cerrar_intervencion(v_id, p_datos, p_fotos, p_confirmar_cruce, p_clave);
  return v_id;
end $f$;

-- 8. Editar una cerrada: vuelve a V°B° PENDIENTE; la nota anterior queda en el historial.
create function public.editar_intervencion(p_intervencion uuid, p_datos jsonb, p_fotos text[], p_quitar uuid[], p_version integer,
  p_confirmar_cruce boolean, p_clave uuid)
 returns void language plpgsql security definer set search_path to '' as $f$
declare a record; p record; v_fin timestamptz; v_cruce boolean;
begin
  select * into a from public._acceso_trabajo();
  if a.rol not in ('PLANIFICADOR','SUPERVISOR','TECNICO') then raise exception 'no autorizado' using errcode = '42501'; end if;
  if exists (select 1 from public.intervencion_historial_vb where empresa_id = a.empresa and clave = p_clave) then return; end if;
  select * into p from public.intervenciones where id = p_intervencion and empresa_id = a.empresa and eliminado_en is null for update;
  if not found then raise exception 'intervencion no existe' using errcode = 'P0002'; end if;
  if a.rol <> 'PLANIFICADOR' and p.creado_por is distinct from a.uid and p.responsable_id is distinct from a.persona then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  if p.estado <> 'CERRADA' or p.version <> p_version then raise exception 'estado_cambio' using errcode = 'MT004'; end if;
  delete from public.intervencion_archivos where intervencion_id = p.id and id = any(coalesce(p_quitar, '{}'));
  v_fin := (p_datos->>'fin')::timestamp at time zone a.zona;
  if v_fin is not null and v_fin > p.inicio then
    v_cruce := public._intervencion_cruce(a.empresa, p.equipo_id, p.inicio, v_fin, p.id);
    if v_cruce and not coalesce(p_confirmar_cruce, false) then raise exception 'cruce' using errcode = 'MT005'; end if;
  end if;
  perform public._intervencion_guardar_f40(a.empresa, a.uid, a.persona, a.zona, p.id, p_datos, p_fotos);
  update public.intervenciones set cruce_confirmado = coalesce(v_cruce, false),
    version = version + 1, actualizado_en = now(), actualizado_por = a.uid
   where id = p.id;
  insert into public.intervencion_historial_vb (empresa_id, intervencion_id, evento, estado_nuevo, nota, usuario_id, clave)
  values (a.empresa, p.id, 'EDITAR', 'PENDIENTE', p.vb_nota, a.uid, p_clave);
end $f$;

-- 9. V°B°: aprueba con su firma u observa con nota. Solo el supervisor asignado o el planificador; nadie lo propio.
create function public.dar_vb_intervencion(p_intervencion uuid, p_aprobar boolean, p_nota text, p_clave uuid)
 returns void language plpgsql security definer set search_path to '' as $f$
declare a record; p record;
begin
  select * into a from public._acceso_trabajo();
  if a.rol not in ('PLANIFICADOR','SUPERVISOR') then raise exception 'no autorizado' using errcode = '42501'; end if;
  if exists (select 1 from public.intervencion_historial_vb where empresa_id = a.empresa and clave = p_clave) then return; end if;
  select * into p from public.intervenciones where id = p_intervencion and empresa_id = a.empresa and eliminado_en is null for update;
  if not found then raise exception 'intervencion no existe' using errcode = 'P0002'; end if;
  if a.rol = 'SUPERVISOR' and p.supervisor_id is distinct from a.uid then raise exception 'no autorizado' using errcode = '42501'; end if;
  if p.creado_por = a.uid or (p.responsable_id is not null and p.responsable_id = a.persona) then
    raise exception 'vb_propio' using errcode = '42501';
  end if;
  if p.estado <> 'CERRADA' or p.vb_estado is distinct from 'PENDIENTE' then raise exception 'vb_no_pendiente' using errcode = 'MT004'; end if;
  if p_aprobar then
    update public.intervenciones set vb_estado = 'APROBADO', vb_nota = nullif(btrim(p_nota), ''), vb_por = a.uid, vb_en = now(),
      version = version + 1, actualizado_en = now(), actualizado_por = a.uid where id = p.id;
    perform public._intervencion_firmar(a.empresa, p.id, 'SUPERVISOR', a.uid, a.persona);
  else
    if length(btrim(coalesce(p_nota, ''))) < 5 then raise exception 'nota_obligatoria' using errcode = '23514'; end if;
    update public.intervenciones set vb_estado = 'OBSERVADO', vb_nota = btrim(p_nota), vb_por = a.uid, vb_en = now(),
      version = version + 1, actualizado_en = now(), actualizado_por = a.uid where id = p.id;
  end if;
  insert into public.intervencion_historial_vb (empresa_id, intervencion_id, evento, estado_nuevo, nota, usuario_id, clave)
  values (a.empresa, p.id, case when p_aprobar then 'APROBAR' else 'OBSERVAR' end,
    case when p_aprobar then 'APROBADO' else 'OBSERVADO' end, nullif(btrim(p_nota), ''), a.uid, p_clave);
end $f$;

-- 10. Eliminar (solo planificador): borrado lógico y auditoría.
create function public.eliminar_intervencion(p_intervencion uuid)
 returns void language plpgsql security definer set search_path to '' as $f$
declare a record; p record;
begin
  select * into a from public._acceso_trabajo();
  if a.rol <> 'PLANIFICADOR' then raise exception 'no autorizado' using errcode = '42501'; end if;
  select * into p from public.intervenciones where id = p_intervencion and empresa_id = a.empresa and eliminado_en is null for update;
  if not found then return; end if;
  update public.intervenciones set eliminado_en = now(), version = version + 1, actualizado_en = now(), actualizado_por = a.uid where id = p.id;
  insert into public.eventos_auditoria (empresa_id, usuario_id, tabla, registro_id, accion, datos_anteriores)
  values (a.empresa, a.uid, 'intervenciones', p.id, 'DELETE', to_jsonb(p));
  perform public._intervencion_estado_equipo(a.empresa, p.equipo_id);
end $f$;

-- 11. Listas para el formulario: supervisores que validan y equipos con su último frente y lugar.
create function public.supervisores_para_intervenciones()
 returns table(id uuid, nombre text, cargo text) language sql stable security definer set search_path to '' as $f$
  select u.id, pe.nombres || ' ' || pe.apellidos, pe.cargo
    from public.usuarios u join public.personas pe on pe.id = u.persona_id
   where u.empresa_id = (select public.mi_empresa_id()) and u.rol = 'SUPERVISOR' and u.estado = 'ACTIVA'
     and (select public.mi_rol()) in ('PLANIFICADOR','SUPERVISOR','TECNICO','GERENTE')
   order by pe.apellidos, pe.nombres;
$f$;
create function public.equipos_para_intervenciones()
 returns table(id uuid, codigo text, categoria text, horometro numeric, movilizado boolean, frente_id uuid, lugar_id uuid)
 language sql stable security definer set search_path to '' as $f$
  select e.id, e.codigo, c.nombre, e.horometro_actual, e.estado_movilizacion <> 'DESMOVILIZADO', u.frente_id, u.lugar_id
    from public.equipos e join public.categorias_equipo c on c.id = e.categoria_id
    left join lateral (select i.frente_id, i.lugar_id from public.intervenciones i
      where i.equipo_id = e.id and i.eliminado_en is null and (i.frente_id is not null or i.lugar_id is not null)
      order by i.inicio desc limit 1) u on true
   where e.empresa_id = (select public.mi_empresa_id()) and e.eliminado_en is null
     and (select public.mi_rol()) in ('PLANIFICADOR','SUPERVISOR','TECNICO')
   order by e.codigo;
$f$;

-- 12. Detalle del F-40 (hijas, fotos, firmas e historial), con la misma visibilidad que el reporte.
create function public.intervencion_detalle(p_id uuid)
 returns jsonb language plpgsql stable security definer set search_path to '' as $f$
declare p record; v jsonb;
begin
  select * into p from public.intervenciones i where i.id = p_id and i.empresa_id = (select public.mi_empresa_id()) and i.eliminado_en is null
    and (select public.mi_rol()) in ('PLANIFICADOR','SUPERVISOR','TECNICO','GERENTE')
    and public._ve_intervencion(i.creado_por, i.responsable_id, i.supervisor_id);
  if not found then return null; end if;
  select jsonb_build_object(
    'tipo_parada', p.tipo_parada, 'turno', p.turno, 'horas_reales', p.horas_reales, 'motivo_otro', p.motivo_otro,
    'sintoma', p.sintoma, 'observaciones', p.observaciones,
    'lugar', (select nombre from public.ubicaciones where id = p.lugar_id), 'lugar_id', p.lugar_id,
    'frente', (select nombre from public.ubicaciones where id = p.frente_id), 'frente_id', p.frente_id,
    'area_parada_id', p.area_parada_id, 'area_demora_id', p.area_demora_id, 'motivo_id', p.motivo_id,
    'supervisor_id', p.supervisor_id,
    'supervisor', (select pe.nombres || ' ' || pe.apellidos from public.usuarios u join public.personas pe on pe.id = u.persona_id where u.id = p.supervisor_id),
    'vb_estado', p.vb_estado, 'vb_nota', p.vb_nota, 'vb_en', p.vb_en,
    'vb_por', (select pe.nombres || ' ' || pe.apellidos from public.usuarios u join public.personas pe on pe.id = u.persona_id where u.id = p.vb_por),
    'sistemas', coalesce((select jsonb_agg(jsonb_build_object('sistema_id', s.sistema_id, 'nombre', coalesce(sm.nombre, s.otro), 'otro', s.otro) order by s.orden)
      from public.intervencion_sistemas s left join public.sistemas_mantenimiento sm on sm.id = s.sistema_id where s.intervencion_id = p.id), '[]'),
    'tareas', coalesce((select jsonb_agg(jsonb_build_object('descripcion', t.descripcion, 'tecnico', t.tecnico, 'hh', t.hh) order by t.orden)
      from public.intervencion_tareas t where t.intervencion_id = p.id), '[]'),
    'materiales', coalesce((select jsonb_agg(jsonb_build_object('material', m.material, 'cantidad', m.cantidad, 'unidad', m.unidad, 'observacion', m.observacion) order by m.orden)
      from public.intervencion_materiales m where m.intervencion_id = p.id), '[]'),
    'fotos', coalesce((select jsonb_agg(jsonb_build_object('id', ia.id, 'ruta', ar.ruta_storage, 'etapa', ia.etapa, 'descripcion', ia.descripcion) order by ia.creado_en)
      from public.intervencion_archivos ia join public.archivos ar on ar.id = ia.archivo_id where ia.intervencion_id = p.id), '[]'),
    'firmas', coalesce((select jsonb_agg(jsonb_build_object('tipo', f.tipo, 'nombre', f.nombre_firmante, 'cargo', f.cargo, 'ruta', ar.ruta_storage, 'fecha', f.creado_en))
      from public.intervencion_firmas f join public.archivos ar on ar.id = f.archivo_id where f.intervencion_id = p.id and f.vigente), '[]'),
    'historial', coalesce((select jsonb_agg(jsonb_build_object('evento', h.evento, 'estado', h.estado_nuevo, 'nota', h.nota, 'fecha', h.creado_en,
        'usuario', (select pe.nombres || ' ' || pe.apellidos from public.usuarios u join public.personas pe on pe.id = u.persona_id where u.id = h.usuario_id))
        order by h.creado_en)
      from public.intervencion_historial_vb h where h.intervencion_id = p.id), '[]')
  ) into v;
  return v;
end $f$;

-- Permisos de ejecución: las internas solo para service_role.
revoke all on function public._intervencion_firmar(uuid, uuid, text, uuid, uuid) from public, anon, authenticated;
revoke all on function public._intervencion_guardar_f40(uuid, uuid, uuid, text, uuid, jsonb, text[]) from public, anon, authenticated;
grant execute on function public._intervencion_firmar(uuid, uuid, text, uuid, uuid) to service_role;
grant execute on function public._intervencion_guardar_f40(uuid, uuid, uuid, text, uuid, jsonb, text[]) to service_role;
revoke all on function public.registrar_intervencion(jsonb, text[], boolean, uuid) from public, anon;
revoke all on function public.editar_intervencion(uuid, jsonb, text[], uuid[], integer, boolean, uuid) from public, anon;
revoke all on function public.dar_vb_intervencion(uuid, boolean, text, uuid) from public, anon;
revoke all on function public.eliminar_intervencion(uuid) from public, anon;
revoke all on function public.supervisores_para_intervenciones() from public, anon;
revoke all on function public.equipos_para_intervenciones() from public, anon;
revoke all on function public.intervencion_detalle(uuid) from public, anon;
grant execute on function public.registrar_intervencion(jsonb, text[], boolean, uuid) to authenticated, service_role;
grant execute on function public.editar_intervencion(uuid, jsonb, text[], uuid[], integer, boolean, uuid) to authenticated, service_role;
grant execute on function public.dar_vb_intervencion(uuid, boolean, text, uuid) to authenticated, service_role;
grant execute on function public.eliminar_intervencion(uuid) to authenticated, service_role;
grant execute on function public.supervisores_para_intervenciones() to authenticated, service_role;
grant execute on function public.equipos_para_intervenciones() to authenticated, service_role;
grant execute on function public.intervencion_detalle(uuid) to authenticated, service_role;

commit;
