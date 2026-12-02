# Tareas: Registro de intervenciones — mejora 3

## Fase A — Base
- [ ] A1. Responsables fijos: columnas `responsable_parada(_otro)` / `responsable_demora(_otro)` con CHECK; copiar los 15 valores; recrear las 5 funciones; borrar `area_parada_id`, `area_demora_id`, `areas_responsables` (y de Catálogos).
  - Verify: consulta de conteo antes/después; SQL de integración adaptados pasan.
- [ ] A2. Borrar la columna `hallazgo` y su uso: funciones SQL, columna «Hallazgo» del Excel mensual y de la importación (un Excel viejo con esa columna se ignora sin error), línea «Hallazgo:» del PDF y botón «Crear backlog desde el hallazgo». El Excel y el PDF se quedan.
- [ ] A3. Regla de horómetro en `_intervencion_guardar_f40`: salida ≥ parada + 1; en equipos HORAS, ≤ parada + 24.
  - Verify: SQL nuevo con 100→100, 100→90, 100→125 (horas) fallan; 100→110 pasa; km 100→500 pasa.
- [ ] A4. `empresas.logo_ruta` + bucket privado + política (escribe solo superadmin, lee la propia empresa).
- [ ] A5. Parchear `database.types.ts` a mano.

## Fase B — react-hook-form
- [ ] B1. Instalar `react-hook-form` y `@hookform/resolvers`; helper común (`useFormularioModal`: zodResolver, envío a la action, `setError` con los errores del servidor, aviso al salir bien).
- [ ] B2. Equipos con RHF: nuevo/editar, lectura/corrección, movilizar, importar. Quitar `sinReinicio`.
  - Verify: script Playwright de toasts de Equipos (ya existe) pasa igual.

## Fase C — Formulario F-40
- [ ] C1. F-40 a RHF (`useFieldArray` para tareas, materiales y fotos); quitar `alEnviar`.
- [ ] C2. T1 título «Registro de intervención» sin descripción.
- [ ] C3. T2 en el esquema Zod compartido (error bajo el campo 6 al escribir) + dominio.
- [ ] C4. T3 selectores con «Otros» + campo etiquetado.
- [ ] C5. T4 secciones 15 y 16 separadas, sin hallazgo, checkbox maqueta «Generar backlog».
- [ ] C6. T5 checkbox «Tiene evidencia fotográfica».
  - Verify: tests unitarios del esquema; e2e intervenciones.

## Fase D — Avisos, carga, móvil
- [ ] D1. Avisos en registrar, editar, cerrar, V°B° (aprobar/observar), eliminar, importar; errores de campo bajo el campo; scroll al primer error.
- [ ] D2. `Esqueleto cargando` en lista y detalle.
- [ ] D3. Móvil 375 px y selects con la secuencia de eventos de Safari.
  - Verify: Playwright Firefox + Chromium móvil, capturas.

## Fase E — Logo y PDF
- [ ] E1. Subir/cambiar logo en `/empresas/[id]` (superadmin, comprimido, ≤ 1 MB).
- [ ] E2. PDF con encabezado del modelo (logo + «SISTEMA DE GESTIÓN {EMPRESA} - REPORTE DE MANTENIMIENTO») y X en responsables.
  - Verify: generar PDF con y sin logo y compararlo con `cortes/pdf/intervencion.pdf`.

## Fase F — Velocidad
- [ ] F1. Contar viajes en serie de lista, filtros, detalle, modal y cada acción; bajarlos (paralelo, filtros en el navegador, Suspense).
- [ ] F2. Medir con la app compilada y reportar ms; tsc, vitest, SQL y e2e en verde; borrar datos de prueba.
