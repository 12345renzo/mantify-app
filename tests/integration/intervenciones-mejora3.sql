-- Mejora 3 (aplicado el 2026-12-03): el formulario necesita el medidor del equipo
-- para avisar en el navegador el tope de 24 h (la base ya lo exige con el trigger intervenciones_horometro_rango).
begin;
drop function public.equipos_para_intervenciones();
CREATE FUNCTION public.equipos_para_intervenciones()
 RETURNS TABLE(id uuid, codigo text, categoria text, horometro numeric, movilizado boolean, frente_id uuid, lugar_id uuid, tipo_medidor text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  select e.id, e.codigo, c.nombre, e.horometro_actual, e.estado_movilizacion <> 'DESMOVILIZADO', u.frente_id, u.lugar_id, c.tipo_medidor::text
    from public.equipos e join public.categorias_equipo c on c.id = e.categoria_id
    left join lateral (select i.frente_id, i.lugar_id from public.intervenciones i
      where i.equipo_id = e.id and i.eliminado_en is null and (i.frente_id is not null or i.lugar_id is not null)
      order by i.inicio desc limit 1) u on true
   where e.empresa_id = (select public.mi_empresa_id()) and e.eliminado_en is null
     and (select public.mi_rol()) in ('PLANIFICADOR','SUPERVISOR','TECNICO')
   order by e.codigo;
$function$;
revoke all on function public.equipos_para_intervenciones() from public, anon;
grant execute on function public.equipos_para_intervenciones() to authenticated, service_role;
commit;
