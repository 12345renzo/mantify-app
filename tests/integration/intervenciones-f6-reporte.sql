-- Fase 6: el reporte trae además flota, marca temporal y cantidad de fotos (Excel de Google Forms). Ya aplicado.
begin;
drop function public.intervenciones_reporte(date, date, boolean, uuid, uuid);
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
    coalesce(pe.nombres || ' ' || pe.apellidos, p.responsable_externo), p.descripcion, p.hallazgo, ad.nombre, ap.nombre,
    p.estado, p.cruce_confirmado, b.id, b.codigo, p.version, p.creado_por, p.supervisor_id,
    p.tipo_parada, p.turno, ul.nombre, uf.nombre, p.horas_reales, p.observaciones, p.sintoma, p.motivo_otro,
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
end $function$
;
revoke all on function public.intervenciones_reporte(date, date, boolean, uuid, uuid) from public, anon;
grant execute on function public.intervenciones_reporte(date, date, boolean, uuid, uuid) to authenticated, service_role;
commit;
