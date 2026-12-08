# Plan: Estatus de equipos (sigue a `SPEC-estatus-equipos.md`)

Estado (2026-12-08): **E1 construido**. SQL aplicado (`tests/integration/estatus.sql`) y su prueba
(`tests/integration/estatus-pruebas.sql`) pasa los 15 puntos; `tsc`, `eslint`, `vitest` (1268) y `next build` pasan.
Falta en E1: correr `tests/e2e/estatus.spec.ts` en Firefox (claves del usuario), medir con la app compilada y probar
Safari. Decisiones nuevas: «Otro…» en ubicación solo para el planificador; la vista `v_estatus_resumen` se adelantó
a E1 (la usa «Últimos reportes»); la opción «Estatus de equipos: Sí/No» quedó en el formulario de Equipos.
**E2 construido** (2026-12-08): SQL `tests/integration/estatus-e2.sql` aplicado (tabla `estatus_auditoria`, solo
se agregan filas; cerrar/reabrir/cabecera/supervisores/auditoría); prueba `tests/integration/estatus-e2-pruebas.sql`
pasa. Pantalla del reporte rehecha con el diseño de Mantify (sin emojis ni bloques de color). Desvío: el V°B° muestra
el nombre y «firma registrada», no la imagen (la app solo firma URLs de la firma propia). Falta: e2e en Firefox, medir, Safari.
Regla de oro: relaciones solo por id, `empresa_id` en toda tabla, nada copiado (REQUISITOS §1).
Patrón a seguir: módulo `engrase` (`src/modules/engrase`, `src/app/(app)/engrase`, `tests/integration/engrase.sql`).

## Puertas de aprobación (no avanzar sin el OK del usuario)

1. SQL de E1 mostrado completo, con el impacto de `alter table equipos`, **antes** de ejecutarlo.
2. Cada paso (E1…E5) cierra con `npx tsc --noEmit`, `npx vitest run` y su e2e en Firefox antes de seguir.

## E1 · Base: tablas, permisos, crear día, captura y vista previa

| # | Tarea | Archivos / detalle | Verificación |
|---|---|---|---|
| 1.1 | Estudiar impacto de `equipos.incluir_en_estatus` | Buscar `equipos` en `pg_proc.prosrc`, vistas, RLS, triggers, `_tablas_respaldo`, `database.types.ts` | Informe mostrado al usuario |
| 1.2 | Escribir el SQL de E1 | `tests/integration/estatus.sql`: `estatus_reportes`, `estatus_reporte_equipos`, columna en `equipos`, RLS (leen los 4 roles de la empresa, sin políticas de escritura), FK compuestas con `empresa_id`, `unique (empresa_id, fecha)`, `unique (reporte_id, equipo_id)`, CHECKs (disponible → horas 0, horas ≥ 0, motivo ≤ 300, observaciones ≤ 1000, fecha ≤ hoy) | Revisión del usuario → OK |
| 1.3 | Funciones SQL (`security definer`, `search_path to ''`) | `crear_estatus_reporte`, `guardar_estatus_equipo`, `agregar_estatus_equipos_nuevos`, `eliminar_estatus_borrador` (planificador, sin evento de reapertura), `equipos_para_estatus` (el técnico no lee `equipos`) | Prueba SQL por rol y por empresa |
| 1.4 | Ejecutar el SQL y pruebas de integración | Bloque `do $$ … raise exception` como `engrase.sql`: RLS entre empresas, técnico sin acceso a `equipos`, fecha futura, duplicado, herencia del último cerrado | Todos los puntos «ok» |
| 1.5 | Respaldo y tipos | Añadir tablas a `_tablas_respaldo` (`reportes.sql` punto 6); editar `database.types.ts` a mano | `tsc` limpio |
| 1.6 | Permisos | `permisos.ts`: recursos `estatus` (técnico `leer`,`crear`,`editar`; supervisor y planificador igual; gerente `leer`; planificador además `dar_baja`) y `estatus_cierre` (supervisor y planificador `leer`,`editar`) | Prueba unitaria de `puede` |
| 1.7 | Dominio puro + pruebas | `src/modules/estatus/domain/estados.ts` (4 estados, disponible, cambios de estado), `indicadores.ts` (disponibilidad con 1 decimal, horas) | `vitest` |
| 1.8 | Aplicación | `application/esquemas.ts` (Zod, mismo que usa la captura), `casos-uso.ts` (permiso primero, resto en `Promise.all`), `repositorios.ts` | `tsc` |
| 1.9 | Infraestructura | `infrastructure/estatus-repositorio.ts` e `index.ts` | `tsc` |
| 1.10 | Menú | Entrada «Estatus de equipos» en `app/(app)/navegacion.ts` y color en `modulos.tsx` | Se ve en el menú |
| 1.11 | Página Reporte · inicio | `app/(app)/estatus/layout.tsx` (pestañas), `page.tsx` con `Suspense` + `Esqueleto` «Cargando reportes…»; tarjeta «Nuevo reporte del día» y últimos 10 | e2e: crear día |
| 1.12 | Reporte abierto: captura | Filas por categoría con 4 botones de estado, motivo, horas, ubicación (`<select>` con `defaultValue` + `onChange`), autoguardado por equipo (server action en fila), filtros con `useTransition` + `PildoraCarga`, 5 indicadores | e2e: capturar y recargar |
| 1.13 | Vista previa y «Equipos nuevos» | Barras por categoría, tarjetas, botón de equipos nuevos, observaciones del día, eliminar borrador (planificador) con confirmación | e2e |
| 1.14 | Revisión final de E1 | 375 px, Safari (`webkit`) en el `<select>`, medir con `next build && next start -p 3100` | Milisegundos anotados; presupuesto ≤ 3 viajes |

## E2 · Cierre, V°B°, reapertura y auditoría

| # | Tarea | Verificación |
|---|---|---|
| 2.1 | `domain/validar-cierre.ts` y `diferencias.ts` con pruebas (mensajes del md) | `vitest` |
| 2.2 | SQL: `cerrar_estatus_reporte`, `reabrir_estatus_reporte`, `supervisores_para_estatus`; decidir `eventos_auditoria` vs `estatus_auditoria`; mostrar el SQL y esperar OK | Integración SQL |
| 2.3 | Modales M1 (cerrar con V°B° y firma), M2 (datos por corregir), M3 (reabrir con motivo), con `useFormulario` y `confirmarSalida` | e2e |
| 2.4 | Auditoría en el pie del reporte | e2e: reabrir → recerrar muestra diferencias |

## E3 · Historial, Por equipo y Comparar

| # | Tarea | Verificación |
|---|---|---|
| 3.1 | Vista `v_estatus_resumen` (mostrar SQL primero) | Integración SQL |
| 3.2 | `domain/indicadores.ts` ampliado (promedio, mínima, días inoperativo, motivos frecuentes) y `comparar.ts`, con pruebas | `vitest` |
| 3.3 | Páginas `historial/`, `por-equipo/`, `comparar/` con `CargaFiltros` y `Suspense` por bloque; gráfico de línea en SVG | e2e |

## E4 · PDF y Excel

| # | Tarea | Verificación |
|---|---|---|
| 4.1 | Rutas `api/estatus/[id]/pdf`, `.../excel`, `api/estatus/historial/excel` con `src/shared/exportar` | Descarga abre bien |
| 4.2 | Modales M6/M7 (PDF y Excel listos) | e2e |

## E5 · Importar días anteriores

| # | Tarea | Verificación |
|---|---|---|
| 5.1 | SQL: tabla `estatus_resumenes` + `importar_estatus_dias` (mostrar y esperar OK) | Integración SQL |
| 5.2 | Lectura de `.xlsx` (hojas Registro e Historial, ≤ 10 MB) con vista previa, modal M8 | e2e |

## Riesgos a vigilar

- `useFormulario` con autoguardado por fila: validar con el mismo Zod; si no encaja, avisar al usuario antes de inventar otro patrón.
- Autoguardado = una acción por cambio en fila por pestaña; evitar `await` en bucle.
- Reagrupación de días viejos si cambian la categoría de un equipo: aceptado.
