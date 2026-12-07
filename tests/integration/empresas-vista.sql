-- 2026-12-06 · Módulo Empresas (tablas-compartidas): la vista trae razón social, correo y logo para que la
-- lista de empresas salga en una sola consulta paginada. Solo agrega columnas al final (no destructivo).
-- Impacto revisado: sin vistas dependientes; empresa_activa() solo lee empresa_id y estado; se conserva
-- security_invoker y los permisos.
create or replace view public.v_empresas_estado with (security_invoker = true) as
 WITH hoy AS (
         SELECT (now() AT TIME ZONE 'America/Lima'::text)::date AS f
        )
 SELECT e.id AS empresa_id,
        CASE
            WHEN e.estado = 'INACTIVA'::text OR m.id IS NULL THEN 'INACTIVA'::text
            WHEN (m.fecha_fin - hoy.f) > 7 THEN 'AL_DIA'::text
            WHEN m.fecha_fin >= hoy.f THEN 'POR_VENCER'::text
            WHEN (hoy.f - m.fecha_fin) <= e.dias_gracia THEN 'EN_GRACIA'::text
            ELSE 'VENCIDA'::text
        END AS estado,
    m.id AS membresia_id,
    m.fecha_fin,
    e.nombre,
    e.ruc,
    COALESCE(( SELECT a.plan_id
           FROM membresias a
          WHERE a.empresa_id = e.id AND a.estado = 'VIGENTE'::text AND a.fecha_inicio <= hoy.f
          ORDER BY a.fecha_inicio DESC
         LIMIT 1), e.plan_id) AS plan_id,
    e.dias_gracia,
    e.estado AS estado_empresa,
    e.motivo_inactivacion,
    m.fecha_inicio,
    e.creado_en,
    ( SELECT count(*)::integer AS count
           FROM usuarios u
          WHERE u.empresa_id = e.id) AS cuentas,
    e.razon_social,
    e.correo_contacto,
    e.logo_ruta
   FROM empresas e
     CROSS JOIN hoy
     LEFT JOIN LATERAL ( SELECT membresias.id,
            membresias.fecha_inicio,
            membresias.fecha_fin
           FROM membresias
          WHERE membresias.empresa_id = e.id AND membresias.estado = 'VIGENTE'::text
          ORDER BY membresias.fecha_fin DESC
         LIMIT 1) m ON true;

-- Verificación
select reloptions from pg_class where oid = 'public.v_empresas_estado'::regclass; -- {security_invoker=true}
