-- ⚠ HISTORIAL, NO VOLVER A EJECUTAR: estas versiones de _intervencion_firmar / intervencion_detalle usan
-- intervencion_firmas.cargo (texto), que se eliminó el 2026-12-03. La versión vigente está en cargos.sql (paso 3).
-- Fase 5: el detalle trae análisis, pendientes, OT que cierra y engrase. Ya aplicado.
create or replace function public.intervencion_detalle(p_id uuid)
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
    'cierra_backlog', (select jsonb_build_object('id', bk.id, 'codigo', bk.codigo) from public.backlogs bk where bk.id = p.cierra_backlog_id),
    'registro_engrase_id', p.registro_engrase_id,
    'analisis', (select jsonb_build_object('componente', x.componente, 'modo_falla', x.modo_falla, 'causas', to_jsonb(x.causas), 'accion', x.accion,
        'estado_final', x.estado_final, 'prox_horometro', x.prox_horometro, 'prox_tipo', x.prox_tipo)
      from public.intervencion_analisis x where x.intervencion_id = p.id),
    'pendientes', coalesce((select jsonb_agg(jsonb_build_object('descripcion', pe.descripcion, 'backlog_id', pe.backlog_id,
        'backlog_codigo', (select codigo from public.backlogs where id = pe.backlog_id)) order by pe.orden)
      from public.intervencion_pendientes pe where pe.intervencion_id = p.id), '[]'),
    'historial', coalesce((select jsonb_agg(jsonb_build_object('evento', h.evento, 'estado', h.estado_nuevo, 'nota', h.nota, 'fecha', h.creado_en,
        'usuario', (select pe.nombres || ' ' || pe.apellidos from public.usuarios u join public.personas pe on pe.id = u.persona_id where u.id = h.usuario_id))
        order by h.creado_en)
      from public.intervencion_historial_vb h where h.intervencion_id = p.id), '[]')
  ) into v;
  return v;
end $f$;
