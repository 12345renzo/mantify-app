# Tareas: Registro de intervenciones

Spec: `SPEC-intervenciones.md` · Plan: `tasks/plan-intervenciones.md`

## F0 — Renombre y limpieza (sin cambiar reglas)

- [x] 0.1 (spec 5.0; el usuario dijo "dale continua") Mapear campos: tabla que dice qué dato va en qué columna (`descripcion`, `hallazgo`, síntoma, tareas, pendientes, `horas_reales`).
  - Acceptance: documento de una página aprobado por el usuario.
  - Verify: lectura del usuario.
  - Files: `SPEC-intervenciones.md` (sección 5).
- [x] 0.2 (hecho 2026-11-30: 89 objetos, paradas=22) Foto del estado actual: lista de funciones/índices/políticas con "parada" y conteo de filas.
  - Acceptance: consulta guardada en `tests/integration/intervenciones-antes.sql`.
  - Verify: se ejecuta sin error.
  - Files: `tests/integration/`.
- [x] 0.3 **Cancelada por decisión del usuario (2026-11-30): se conservan las 22 paradas y los 6 backlogs.** Las antiguas guardan su código `ST-`; las nuevas salen `RP-` desde 1. V°B° nulo = "no aplica". `tipo_parada` se llena desde `es_planificado`.
- [x] 0.4 (2026-11-30: corrido por el usuario; foto posterior solo deja area_parada_id; intervenciones.sql 25/25 y reportes.sql ok) Renombrar tablas, columnas, índices, FKs y políticas; recrear funciones (`iniciar`, `cerrar`, `importar`, `_reporte`, `_parada_*`, `crear_backlog`, `dashboard_datos`, `_tablas_respaldo`, `lecturas_antes_insert`, `siguiente_codigo` con `INTERVENCION`/`RP`). Una transacción.
  - Acceptance: ninguna función tiene `parada` salvo `motivos_parada`.
  - Verify: consulta sobre `prosrc`; `tests/integration/*.sql` de cortes 5 a 10 pasan.
  - Files: SQL + `tests/integration/intervenciones-renombre.sql`.
- [x] 0.5 (editados a mano con los mismos nombres: no hay CLI) Regenerar `database.types.ts`.
  - Acceptance: tipos con `intervenciones`.
  - Verify: `npm run typecheck`.
  - Files: `src/shared/supabase/database.types.ts`.
- [x] 0.6 (typecheck, lint y build ok; quedan "parada" solo como vocabulario del F-40 y tipo PARADA de áreas) Renombrar módulo, rutas y textos (carpetas, `/intervenciones`, API, menú, `--mod-intervenciones`, icono, proxy, referencias en reportes/trabajos/preventivos/neumaticos/equipos/catalogos/errores).
  - Acceptance: `grep -ri parada` solo muestra `motivos_parada` y cortes históricos.
  - Verify: `npm run lint && npm run typecheck && npm run build`.
  - Files: ~55 (ver spec 3.4).
- [x] 0.7 (1138 unitarias ok; E2E actualizada, sin correr) Renombrar y adaptar pruebas (`ST-` a `RP-`).
  - Acceptance: toda la suite que pasaba, pasa.
  - Verify: `npm test`; `tests/integration/intervenciones.sql` en el SQL editor.
  - Files: `tests/unit/`, `tests/integration/`, `tests/e2e/`.

**Control A (Firefox):** `/intervenciones` abre vacía, menú y títulos nuevos.

## F1 — Catálogos de prueba

- [x] 1.1 Confirmado por el usuario: empresa destino "Prueba Firefox Dos SAC" (RUC 20999999994) y duración estándar provisional PM1 = 4 h, PM2 = 8 h, PM3 = 12 h, PM4 = 16 h (el usuario las corrige después).
- [x] 1.2 (13 motivos con INSPECCION, BACKLOG y CAMPANA nuevos; 18 sistemas; 3 lugares; 4 frentes; 9+5 áreas) Cargar, en esa empresa, motivos, sistemas, lugares, frentes y áreas de parada y demora (spec 3.6), sin duplicar.
  - Acceptance: los catálogos muestran los valores en `/catalogos`.
  - Verify: consulta de conteos por catálogo; abrir `/catalogos` en Firefox.
  - Files: `tests/integration/catalogos-intervenciones.sql`.

## F2 — Permisos y visibilidad

- [x] 2.1 (técnico también "editar": corrige las suyas; dominio/acceso.ts) Recurso `intervenciones` en la matriz `puede`; importar solo planificador.
  - Acceptance: técnico `leer`/`crear`, supervisor `leer`/`crear`/`editar`, planificador todo, gerente `leer`.
  - Verify: `tests/unit/permisos` ampliada.
  - Files: `src/modules/identidad/domain/permisos.ts`, su prueba.
- [x] 2.2 (solo supervisor_id en esta fase; tipo_parada, turno y vb_* van en F3; ranking con intervenciones_ranking) Columnas `tipo_parada`, `supervisor_id`, `turno`, `vb_*`; políticas RLS por rol en `intervenciones` y `intervencion_archivos`; funciones `_reporte` filtran por rol (el dashboard sigue global).
  - Acceptance: técnico ve creadas o donde es responsable; supervisor asignadas o creadas; planificador y gerente todo.
  - Verify: `tests/integration/intervenciones.sql` (aislamiento por empresa y por rol).
  - Files: SQL, `src/modules/intervenciones/infrastructure/`.
- [x] 2.3 (intervenciones-visibilidad.sql ok) Duplicado y cruce dentro de la función SQL (ven todo).
  - Acceptance: un técnico no puede crear el duplicado de otro aunque no lo vea.
  - Verify: caso en el `.sql`.
  - Files: SQL.

## F3 — Formato F-40 y V°B°

- [x] 3.1 (intervenciones-f3.sql) Tablas hijas: `intervencion_sistemas`, `_tareas`, `_materiales`, `_firmas`, `_historial_vb` (+ `etapa` y `descripcion` en archivos, máx. 6).
  - Acceptance: sin políticas de escritura, solo SELECT por RLS.
  - Verify: `.sql` de integración.
  - Files: SQL.
- [x] 3.2 (domain/acceso.ts: puedeCorregir, puedeValidar, horasRealesValidas) Dominio puro: revisión de cierre, tiempo real, límites, quién edita, quién valida.
  - Acceptance: reglas de spec 4.3.
  - Verify: `tests/unit/intervenciones.test.ts` (cada regla por separado y combinada).
  - Files: `src/modules/intervenciones/domain/`.
- [x] 3.3 (+ registrar_intervencion; equipos_para_intervenciones con último frente/lugar) Funciones `iniciar_intervencion` y `cerrar_intervencion` ampliadas, `editar_intervencion`, `supervisores_para_intervenciones`, `equipos_para_intervenciones`.
  - Acceptance: spec 4.2.
  - Verify: `.sql` (CERRADA exige fin, horómetro, tiempo real, firma y ≥ 1 tarea; idempotencia por `clave`).
  - Files: SQL.
- [x] 3.4 (intervenciones-f40.sql todo ok) `dar_vb_intervencion`, `observar_intervencion`, historial y firmas congeladas.
  - Acceptance: nadie valida lo propio; editar vuelve a PENDIENTE e invalida firmas.
  - Verify: `.sql`.
  - Files: SQL.
- [x] 3.5 (1145 unitarias) Casos de uso, esquemas Zod y acciones.
  - Verify: `npm test`, `npm run typecheck`.
  - Files: `src/modules/intervenciones/application/`, `src/app/(app)/intervenciones/actions.ts`.
- [x] 3.6 (lista nueva: Día/Mes/Todas, ◀ ▶, chips de motivo, búsqueda sin tildes, tarjetas o tabla, tira de 7 días, abiertas arriba, paginación de 5, resumen del mes; domain/listado.ts con pruebas. Simplificado: los botones Cerrar/Editar/Eliminar de la tarjeta están en el detalle) UI: lista con vistas, tira de 7 días, filtros, tarjetas y "Por validar"; modales Iniciar, F-40, Detalle, V°B°.
  - Acceptance: spec 4.8.
  - Verify: `npm run build`; recorrido en Firefox.
  - Files: `src/app/(app)/intervenciones/`.
- [x] 3.7 (tests/e2e/intervenciones-f40.spec.ts pasó en Firefox; la E2E vieja intervenciones.spec.ts quedó desactualizada: usa el cierre viejo) E2E del flujo: iniciar, cerrar, V°B° por otro usuario, observar, corregir.
  - Verify: `npm run test:e2e -- tests/e2e/intervenciones.spec.ts`.
  - Files: `tests/e2e/intervenciones.spec.ts`.

**Control B (Firefox):** técnico crea, supervisor valida, otro técnico no la ve.

## F4 — PDF con imágenes

- [x] 4.1 (src/shared/exportar/pdf-documento.ts aparte; pdf.ts sin tocar; tests/unit/pdf-documento.test.ts) Incrustar imagen en `pdf.ts` (PNG con transparencia y JPEG) con `fflate`.
  - Acceptance: los PDF de OT y reporte diario salen igual que antes.
  - Verify: pruebas de contenido del PDF nuevo y de los viejos.
  - Files: `src/shared/exportar/pdf.ts`, `tests/unit/`.
- [x] 4.2 (application/pdf-f40.ts + /api/intervenciones/[id]/pdf; real descargado: 1 hoja A4; firma real con trazos verificada; las firmas E2E son PNG blancos) PDF F-40 de una hoja con firmas, y anexos fotográficos.
  - Verify: contenido y número de páginas; abrir en Firefox.
  - Files: `src/app/api/intervenciones/[id]/pdf/`, `src/modules/intervenciones/infrastructure/`.

**Control C (Firefox):** PDF F-40 con las firmas.

## F5 — Cierre de OT y Engrase

- [x] 5.1 (intervenciones-f5.sql; prueba intervenciones-ot-engrase.sql ok; botón "Cerrar con reporte F-40" en /trabajos/[id] junto a Cerrar RM; sin E2E propia) `cerrar_ot_con_reporte`: llama `cerrar_reporte`, guarda análisis y pendientes, un backlog por pendiente.
  - Verify: `.sql` (idempotente, MCI/MCP exige análisis).
  - Files: SQL, módulo, UI.
- [x] 5.2 (bloque de engrase en el F-40 con motivo ENGRASE; un solo registro aunque se edite) Engrase desde la intervención (`registrar_engrase`), sin duplicar al editar.
  - Verify: `.sql` y E2E.
  - Files: SQL, módulo, UI.

## F6 — Reportes, importación, WhatsApp

- [x] 6.1 (hoja "Respuestas de formulario 1" agregada al Excel mensual; PDF del día igual; ambos ya respetan la visibilidad porque usan intervenciones_reporte. Sin opción "Todos los meses") PDF del día y Excel mensual con las columnas del documento y visibilidad por rol.
  - Verify: contenido igual a la consulta; límites de filas y de descargas.
- [x] 6.2 (acepta encabezados de Google Forms, ID del contenido, MP1/LUBRICACIÓN…; arreglado: importar no llenaba tipo_parada desde F3. La vista previa sigue siendo el resumen después de importar) Importación de Excel (solo planificador, 2.5 MB, sin crear equipos, vista previa, idempotente).
  - Verify: importar dos veces no duplica; fila con equipo inexistente sale como error.
- [x] 6.3 (whatsapp.tsx; no probado en un celular real) WhatsApp: Web Share en celular; descarga y `wa.me` en computadora.
  - Verify: prueba manual en Firefox.

**Control D (Firefox):** OT, Engrase, importación y WhatsApp.

## Al cerrar

- [x] (memoria actualizada; cortes/ sin tocar: son historia) Actualizar `cortes/README.md` y `cortes/07-paradas-reportes.md` (nota de renombre), y la memoria del proyecto.
