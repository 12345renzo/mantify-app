-- Fase 5 (2026-11-30): cierre de OT con reporte F-40 completo y engrase desde la intervención. Ya aplicado.
begin;

alter table public.intervenciones
  add column cierra_backlog_id uuid,
  add column registro_engrase_id uuid,
  add constraint intervenciones_cierra_backlog_id_empresa_id_fkey foreign key (cierra_backlog_id, empresa_id) references public.backlogs(id, empresa_id),
  add constraint intervenciones_registro_engrase_id_empresa_id_fkey foreign key (registro_engrase_id, empresa_id) references public.registros_engrase(id, empresa_id);
create unique index intervenciones_cierra_backlog on public.intervenciones (cierra_backlog_id) where cierra_backlog_id is not null and eliminado_en is null;

create table public.intervencion_analisis (
  intervencion_id uuid primary key,
  empresa_id uuid not null references public.empresas(id),
  componente text check (length(btrim(componente)) between 1 and 120),
  modo_falla text check (length(btrim(modo_falla)) between 1 and 200),
  causas text[] not null default '{}' check (cardinality(causas) <= 10),
  accion text check (length(accion) <= 1000),
  estado_final text not null default 'OPERATIVO' check (estado_final in ('OPERATIVO','OPERATIVO_CON_RESTRICCIONES','INOPERATIVO')),
  prox_horometro numeric(10,1) check (prox_horometro >= 0 and prox_horometro <= 1000000),
  prox_tipo text check (length(btrim(prox_tipo)) between 1 and 40),
  foreign key (intervencion_id, empresa_id) references public.intervenciones(id, empresa_id) on delete cascade);
create table public.intervencion_pendientes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  intervencion_id uuid not null,
  orden smallint not null check (orden between 1 and 10),
  descripcion text not null check (length(btrim(descripcion)) between 1 and 500),
  backlog_id uuid,
  foreign key (intervencion_id, empresa_id) references public.intervenciones(id, empresa_id) on delete cascade,
  foreign key (backlog_id, empresa_id) references public.backlogs(id, empresa_id),
  unique (intervencion_id, orden));
create index intervencion_pendientes_i on public.intervencion_pendientes (intervencion_id);
alter table public.intervencion_analisis enable row level security;
alter table public.intervencion_pendientes enable row level security;
create policy intervencion_analisis_leer on public.intervencion_analisis for select to authenticated using (
  empresa_id = (select public.mi_empresa_id()) and exists (select 1 from public.intervenciones i where i.id = intervencion_id));
create policy intervencion_pendientes_leer on public.intervencion_pendientes for select to authenticated using (
  empresa_id = (select public.mi_empresa_id()) and exists (select 1 from public.intervenciones i where i.id = intervencion_id));

-- Engrase: registra el control diario una sola vez (fecha y horómetro de la parada). "Completo" marca todos los
-- puntos del equipo; si no, registrar_engrase exige la observación.
create function public._intervencion_engrase(p_empresa uuid, p_id uuid, p_engrase jsonb, p_clave uuid)
 returns void language plpgsql security definer set search_path to '' as $f$
declare i record; v_zona text; v_puntos jsonb; v_reg uuid;
begin
  select * into i from public.intervenciones where id = p_id and empresa_id = p_empresa;
  if i.registro_engrase_id is not null then return; end if;
  if not exists (select 1 from public.equipos where id = i.equipo_id and requiere_engrase) then
    raise exception 'equipo_sin_engrase' using errcode = '23514';
  end if;
  select zona_horaria into v_zona from public.empresas where id = p_empresa;
  if coalesce((p_engrase->>'completo')::boolean, false) then
    with propios as (
      select x.id from public.puntos_engrase x where x.equipo_id = i.equipo_id and x.empresa_id = p_empresa and x.activo
    )
    select coalesce(jsonb_agg(id), '[]'::jsonb) into v_puntos from (
      select id from propios
      union all
      select p.id from public.plantillas_puntos_engrase p join public.equipos e on e.id = i.equipo_id
       where p.empresa_id = p_empresa and p.activo and (p.categoria_id is null or p.categoria_id = e.categoria_id)
         and not exists (select 1 from propios)) t;
  else
    v_puntos := '[]'::jsonb;
  end if;
  v_reg := public.registrar_engrase(i.equipo_id, jsonb_build_object(
    'fecha', (i.inicio at time zone v_zona)::date, 'horometro', i.horometro_inicio,
    'tipo_grasa_id', p_engrase->>'tipo_grasa_id', 'engrasados', v_puntos, 'observacion', p_engrase->>'observacion'),
    md5(p_clave::text || ':engrase')::uuid);
  update public.intervenciones set registro_engrase_id = v_reg where id = p_id;
end $f$;

-- Cerrar y editar: si el motivo es ENGRASE y viene el bloque de engrase, se registra (una sola vez).
create or replace function public.cerrar_intervencion(p_intervencion uuid, p_datos jsonb, p_fotos text[], p_confirmar_cruce boolean, p_clave uuid)
 returns void language plpgsql security definer set search_path to '' as $f$
declare a record; p record; v_fin timestamptz; v_cruce boolean;
begin
  select * into a from public._acceso_trabajo();
  if a.rol not in ('PLANIFICADOR','SUPERVISOR','TECNICO') then raise exception 'no autorizado' using errcode = '42501'; end if;
  select * into p from public.intervenciones where id = p_intervencion and empresa_id = a.empresa and eliminado_en is null for update;
  if not found then raise exception 'intervencion no existe' using errcode = 'P0002'; end if;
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
  if p_datos ? 'engrase' and (select m.codigo from public.motivos_parada m join public.intervenciones i on i.motivo_id = m.id where i.id = p.id) = 'ENGRASE' then
    perform public._intervencion_engrase(a.empresa, p.id, p_datos->'engrase', p_clave);
  end if;
  insert into public.intervencion_historial_vb (empresa_id, intervencion_id, evento, estado_nuevo, usuario_id, clave)
  values (a.empresa, p.id, 'ENVIAR', 'PENDIENTE', a.uid, p_clave);
end $f$;

create or replace function public.editar_intervencion(p_intervencion uuid, p_datos jsonb, p_fotos text[], p_quitar uuid[], p_version integer,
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
  if p_datos ? 'engrase' and (select m.codigo from public.motivos_parada m join public.intervenciones i on i.motivo_id = m.id where i.id = p.id) = 'ENGRASE' then
    perform public._intervencion_engrase(a.empresa, p.id, p_datos->'engrase', p_clave);
  end if;
  insert into public.intervencion_historial_vb (empresa_id, intervencion_id, evento, estado_nuevo, nota, usuario_id, clave)
  values (a.empresa, p.id, 'EDITAR', 'PENDIENTE', p.vb_nota, a.uid, p_clave);
end $f$;

-- Cierre de un backlog/OT con el reporte completo: registra la intervención (F-40), guarda el análisis de falla,
-- cierra el RM de la OT (pasa a validación en Trabajos) y crea un backlog por cada pendiente si se pidió.
create function public.cerrar_ot_con_reporte(p_backlog uuid, p_datos jsonb, p_fotos text[], p_confirmar_cruce boolean, p_clave uuid)
 returns uuid language plpgsql security definer set search_path to '' as $f$
declare a record; b record; v_id uuid; v_motivo text; i record; x jsonb; k int; v_bk uuid; v_fin date;
begin
  select * into a from public._acceso_trabajo();
  if a.rol not in ('PLANIFICADOR','SUPERVISOR','TECNICO') then raise exception 'no autorizado' using errcode = '42501'; end if;
  select * into b from public.backlogs where id = p_backlog and empresa_id = a.empresa and eliminado_en is null;
  if not found then raise exception 'backlog no existe' using errcode = 'P0002'; end if;
  select id into v_id from public.intervenciones where empresa_id = a.empresa and clave = p_clave and cierra_backlog_id = b.id;
  if v_id is not null then return v_id; end if;
  select codigo into v_motivo from public.motivos_parada where id = nullif(p_datos->>'motivo_id','')::uuid and empresa_id = a.empresa;
  -- En correctivos el análisis de falla es obligatorio: síntoma y al menos una causa raíz.
  if v_motivo in ('MCI','MCP') and (nullif(btrim(p_datos->>'sintoma'), '') is null
      or coalesce(jsonb_array_length(p_datos->'causas'), 0) = 0) then
    raise exception 'analisis_obligatorio' using errcode = '23514';
  end if;
  if coalesce(jsonb_array_length(p_datos->'pendientes'), 0) > 10 then raise exception 'pendientes' using errcode = '23514'; end if;
  v_id := public.registrar_intervencion(p_datos || jsonb_build_object('equipo_id', b.equipo_id), p_fotos, p_confirmar_cruce, p_clave);
  update public.intervenciones set cierra_backlog_id = b.id, sintoma = coalesce(nullif(btrim(p_datos->>'sintoma'), ''), sintoma)
   where id = v_id;
  select * into i from public.intervenciones where id = v_id;
  insert into public.intervencion_analisis (intervencion_id, empresa_id, componente, modo_falla, causas, accion, estado_final, prox_horometro, prox_tipo)
  values (v_id, a.empresa, nullif(btrim(p_datos->>'componente'), ''), nullif(btrim(p_datos->>'modo_falla'), ''),
    array(select btrim(c) from jsonb_array_elements_text(coalesce(p_datos->'causas', '[]'::jsonb)) c where btrim(c) <> ''),
    nullif(btrim(p_datos->>'accion'), ''), coalesce(nullif(p_datos->>'estado_final', ''), 'OPERATIVO'),
    nullif(p_datos->>'prox_horometro', '')::numeric, nullif(btrim(p_datos->>'prox_tipo'), ''));
  v_fin := (i.fin at time zone a.zona)::date;
  -- cerrar_reporte revisa que la OT esté abierta, que el técnico sea su responsable y que tenga firma.
  perform public.cerrar_reporte(b.id, v_fin, i.horometro_fin, left(i.descripcion, 1000), '{}', p_clave);
  k := 0;
  for x in select * from jsonb_array_elements(coalesce(p_datos->'pendientes', '[]'::jsonb)) loop
    if nullif(btrim(x #>> '{}'), '') is null then continue; end if;
    k := k + 1;
    v_bk := null;
    if coalesce((p_datos->>'generar_backlogs')::boolean, false) then
      v_bk := public.crear_backlog(jsonb_build_object('equipo_id', b.equipo_id, 'componente', left('Pendiente ' || i.codigo, 120),
        'criticidad', 'MEDIA', 'descripcion', left(btrim(x #>> '{}'), 1000), 'fecha_observacion', v_fin,
        'fecha_programada', (now() at time zone a.zona)::date), '{}', md5(p_clave::text || ':' || k)::uuid);
    end if;
    insert into public.intervencion_pendientes (empresa_id, intervencion_id, orden, descripcion, backlog_id)
    values (a.empresa, v_id, k, left(btrim(x #>> '{}'), 500), v_bk);
  end loop;
  return v_id;
end $f$;

revoke all on function public._intervencion_engrase(uuid, uuid, jsonb, uuid) from public, anon, authenticated;
grant execute on function public._intervencion_engrase(uuid, uuid, jsonb, uuid) to service_role;
revoke all on function public.cerrar_ot_con_reporte(uuid, jsonb, text[], boolean, uuid) from public, anon;
grant execute on function public.cerrar_ot_con_reporte(uuid, jsonb, text[], boolean, uuid) to authenticated, service_role;

commit;
