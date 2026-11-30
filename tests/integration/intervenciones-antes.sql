-- Foto del estado ANTES del renombre Paradas → Intervenciones (tarea 0.2). Solo lee.
-- Correr antes y después del renombre: después, la columna "objeto" no debe tener
-- nada con "parada" salvo motivos_parada, tipo_parada y area_parada_id.
select 'tabla' tipo, table_name::text objeto from information_schema.tables
 where table_schema = 'public' and table_name ilike '%parada%'
union all
select 'columna', table_name || '.' || column_name from information_schema.columns
 where table_schema = 'public' and column_name ilike '%parada%'
union all
select 'funcion (nombre)', p.proname::text from pg_proc p
 where p.pronamespace = 'public'::regnamespace and p.proname ilike '%parada%'
union all
select 'funcion (cuerpo)', p.proname::text from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and regexp_replace(p.prosrc, 'motivos_parada|tipo_parada|area_parada_id', '', 'g') ilike '%parada%'
union all
select 'indice', indexname::text from pg_indexes
 where schemaname = 'public' and indexname ilike '%parada%'
union all
select 'restriccion', conname::text from pg_constraint
 where connamespace = 'public'::regnamespace and conname ilike '%parada%'
union all
select 'politica', policyname::text from pg_policies
 where schemaname = 'public' and policyname ilike '%parada%'
union all
select distinct 'secuencia', tipo from public.secuencias_empresa where tipo ilike '%parada%'
union all
select 'filas', 'paradas=' || (select count(*) from public.paradas)
order by 1, 2;

-- Resultado del 2026-11-30, antes del renombre (89 filas, leído de la base):
--   tablas: paradas, parada_archivos (+ motivos_parada, que se queda)
--   columnas: backlogs.parada_id, parada_archivos.parada_id (+ area_parada_id, que se queda)
--   funciones por nombre: _parada_cruce, _parada_estado_equipo, _parada_lectura, _parada_responsable,
--     cerrar_parada, importar_paradas, iniciar_parada, paradas_reporte
--   funciones que mencionan "parada" en el cuerpo: las de arriba (menos _parada_responsable) +
--     _registrar_archivo, _tablas_respaldo, crear_backlog, dashboard_datos, lecturas_antes_insert, siguiente_codigo
--     (13 en total; _parada_responsable no menciona "parada" en el cuerpo)
--   índices: paradas_* (9), parada_archivos_* (2), backlogs_parada (motivos_parada_* se quedan)
--   restricciones: paradas_* (26), parada_archivos_* (4), backlogs_parada_id_empresa_id_fkey
--     (motivos_parada_* se quedan)
--   políticas: paradas_leer, parada_archivos_leer (motivos_parada_* se quedan)
--   secuencia: PARADA · filas: paradas=22
