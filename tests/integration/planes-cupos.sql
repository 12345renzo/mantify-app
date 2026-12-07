-- Aplicado el 2026-12-07: nuevos máximos de cuentas por plan (antes Estándar 10, Pro 25). Precios sin cambio.
-- Impacto revisado: el cupo se lee siempre de planes (_cupo_cuentas, reactivar_empresa, pantallas de tarifas,
-- planes y empresas); ninguna empresa pasaba de 18 cuentas.
update public.planes
   set max_accesos = case codigo when 'ESTANDAR' then 18 when 'PRO' then 50 end, actualizado_en = now()
 where codigo in ('ESTANDAR', 'PRO');
