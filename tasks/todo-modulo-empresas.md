# Tareas: Empresas (acceso-rls + cache-cliente + tablas-compartidas)

- [x] E1: `leerComoSuperadmin` (acceso ‖ lectura) en `/empresas`, `/empresas/[id]` y el resumen de `/panel`
- [x] E2: Vista `v_empresas_estado` + razón social, correo y logo (aprobado y aplicado el 2026-12-06; `tests/integration/empresas-vista.sql`; `database.types.ts` a mano)
- [x] E3: `consultaEmpresasSchema` + `listarEmpresasPagina` (página ‖ planes, un viaje) + GET `/api/empresas`
- [x] E4: `empresasCache` + `lista-empresas.tsx` con `TablaDatos` (buscar nombre/RUC, estado, plan, orden nombre|vence|estado)
- [x] E5: `AccionesFila` y nueva empresa invalidan `["empresas"]` y `["personal"]`; la ficha además se repinta (`refrescar`)
- [x] E6: e2e `empresas.spec.ts` + tabla (buscar, filtrar, ordenar, sin repintar, enlace compartido); medido; 375 px

## Notas

- `listarEmpresas` (panel) ahora es una sola consulta a la vista (antes vista + empresas unidas en memoria).
- `Buscador` y `Selector` pasaron a `shared/ui/tabla/filtros-tabla.tsx` (Catálogos, Personal, Empresas).
- Orden «estado» es alfabético por el código (AL_DIA, EN_GRACIA, …); para ver los urgentes, filtrar por estado u ordenar por «Vence».

## Medido (next start, Firefox)

| Acción | ms |
|---|---|
| Carga `/empresas` | 789 |
| Filtro estado | 343 |
| Orden vence | 328 |
| Editar con logo (clic → cerrado, incluye ≈ 0,35 s de Playwright) | 1188–1755 |
