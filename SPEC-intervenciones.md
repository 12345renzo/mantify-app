# Spec: Mantify — Registro de intervenciones (renombre de Paradas + formato F-40)

Estado: **construida** (2026-11-30), sin commit. Falta la prueba del usuario en Firefox.
Fuentes funcionales: `cortes/mejora1.md` (reglas y reportes) y `cortes/modulo-registroIntervenciones.md` (pantallas, modales, campos numerados del F-40 y reglas de permisos del código original). Donde se contradicen, manda lo decidido en esta spec. `SPEC.md` (corte 8), `SPEC-corte9-neumaticos.md` y `SPEC-corte10-dashboard-exportaciones.md` no se tocan.

## 1. Objetivo

En la app original de Mantify no existen "paradas": lo que aquí se llama Paradas **es** el Registro de intervenciones. Esta spec hace dos cosas, en este orden:

1. **Renombrar** Paradas a *Registro de intervenciones* en todas partes (pantallas, código, tablas, funciones SQL), para que las consultas SQL se entiendan, **sin cambiar su comportamiento**.
2. **Mejorarlo** con lo del documento: formato SGIF-FOR-MTTO-40 con tareas, materiales, fotos y firmas, V°B° del supervisor, PDF con imágenes, cierre de OT con análisis de falla, integración con Engrase y WhatsApp.

Es **un solo módulo**, sin dividir en versiones. Como todo en Mantify, cada fila pertenece a una empresa (`empresa_id`, RLS, escritura solo por funciones SQL que revisan empresa y rol).

## 2. Decisiones tomadas

1. Un solo módulo; es el renombre y mejora del módulo Paradas existente, no uno nuevo.
2. Se renombra **todo** lo que dice "parada" (menos el catálogo `motivos_parada`, ver 3.3), para que el SQL se lea bien.
3. Código nuevo `RP-000001`. Los datos actuales se **borran** antes (ver 3.1), así que no conviven `ST-` y `RP-`.
4. Firma: sale la imagen subida en "Mi firma" dentro del PDF.
5. Lugar y frente salen de `ubicaciones` (tipos `LUGAR` y `FRENTE`).
6. El equipo queda `EN_MANTENIMIENTO` mientras haya una intervención abierta.
7. **Visibilidad:** el técnico ve solo lo que creó; el supervisor solo lo que se le asignó (más lo que él cree); planificador y gerente ven todo.
8. La importación de Excel no crea equipos (fila con error). Máximo 2.5 MB.
9. Nadie da V°B° a un reporte propio, tampoco el planificador.
10. **Tipo de parada** con tres valores (PLANIFICADA / NO PLANIFICADA / OTROS) en una columna nueva `tipo_parada`; `es_planificado` se conserva para los indicadores y vale verdadero solo en PLANIFICADA.
11. **Visibilidad ampliada:** el técnico ve las que creó **o** donde es el responsable (`creado_por` o `responsable_id`); el supervisor, las asignadas o creadas por él.
12. **Catálogos:** los carga Claude (sección 3.6) en la empresa de prueba que elijas, solo para poder mostrar y probar el módulo. No se crean valores por defecto para empresas nuevas.

## 3. Fase 0 — Limpieza y renombre (sin cambiar comportamiento)

### 3.1 Borrar los datos actuales

Hoy hay 22 paradas, 0 archivos de paradas y 6 backlogs que apuntan a una parada (`backlogs.parada_id`, sin cascada). Orden:

1. `update backlogs set parada_id = null where parada_id is not null` (los 6 backlogs **se conservan**; solo pierden el vínculo).
2. `delete from parada_archivos; delete from paradas;`
3. `delete from secuencias_empresa where tipo = 'PARADA'`, para que el contador empiece de 1.

Lo corre quien tenga acceso al SQL editor: el cliente MCP cancela solo los `delete` (ya pasó antes). Antes de borrar se hace una consulta de conteo para confirmar.

### 3.2 Renombres en la base

| Hoy                                  | Nuevo                                    |
| ------------------------------------ | ---------------------------------------- |
| tabla `paradas`                      | `intervenciones`                         |
| tabla `parada_archivos`              | `intervencion_archivos`                  |
| columna `parada_archivos.parada_id`  | `intervencion_id`                        |
| columna `backlogs.parada_id`         | `intervencion_id`                        |
| `iniciar_parada`, `cerrar_parada`    | `iniciar_intervencion`, `cerrar_intervencion` |
| `importar_paradas`, `paradas_reporte`| `importar_intervenciones`, `intervenciones_reporte` |
| `_parada_cruce`, `_parada_estado_equipo`, `_parada_lectura`, `_parada_responsable` | `_intervencion_*` |
| índices, FKs y política `paradas_*`, `parada_archivos_*`, `backlogs_parada` | mismos nombres con `intervencion(es)` |
| tipo de secuencia `PARADA` (prefijo `ST`) | `INTERVENCION` (prefijo `RP`) en `siguiente_codigo` |

`ALTER TABLE … RENAME` mueve solos los datos, las FKs y las políticas, pero **no** el texto de las funciones. Hay que recrear las que mencionan "parada" en su cuerpo: las de arriba más `crear_backlog`, `dashboard_datos`, `_tablas_respaldo`, `lecturas_antes_insert` y `siguiente_codigo` (se leen con `pg_get_functiondef` y se vuelven a crear con el nombre nuevo). Todo en una sola transacción. Al terminar se corre `tests/integration/*.sql` de los cortes 5 a 10 para comprobar que nada se rompió.

### 3.3 Lo que no se renombra

* Las demás columnas de `intervenciones` (`inicio`, `fin`, `duracion_horas`, `horometro_*`, `estado`, `descripcion`, `hallazgo`, `responsable_*`, `area_parada_id`, `area_demora_id`…): no dicen "parada" como nombre del módulo. `area_parada_id` es el "Responsable de la parada" del F-40.
* Catálogo `motivos_parada`: es el término del propio F-40 ("Motivo de parada"), y está en el catálogo de 11 listas.
* Cortes históricos `cortes/07-paradas-reportes.md` y las specs de cortes anteriores: son historia.

### 3.4 Renombres en el código

* Carpeta `src/modules/paradas` → `src/modules/intervenciones` y `src/app/(app)/paradas` → `src/app/(app)/intervenciones` (con `[id]`); `src/app/api/paradas` → `src/app/api/intervenciones`.
* Menú, títulos y textos visibles: "Paradas" → "Registro de intervenciones"; ruta `/intervenciones`; `src/proxy.ts` protege la ruta nueva.
* Variable de color `--mod-paradas` → `--mod-intervenciones` en `globals.css` (claro y oscuro) y sus usos; icono en `iconos.tsx`.
* Referencias en otros módulos: `reportes` (dashboard, bandeja, orden de bandeja, exportar, indicadores), `trabajos` (repositorio y casos de uso: `backlogs.parada_id`), `preventivos`, `neumaticos`, `equipos`, `catalogos`, `errores.ts` y los textos de login/planes que la mencionen.
* Tipos: se regeneran `database.types.ts` desde Supabase.
* Pruebas: `tests/unit/paradas.test.ts`, `tests/integration/paradas.sql` y `tests/e2e/paradas.spec.ts` se renombran y se actualizan; los datos de prueba pasan de `ST-` a `RP-`.
* Criterio: **tras el renombre, lint, typecheck, las pruebas unitarias y de integración y el build pasan sin cambiar ninguna regla.** Solo entonces empieza la Fase 1.

### 3.6 Catálogos que se cargan para poder mostrar el módulo

Los carga Claude con `execute_sql` en **una** empresa de prueba (propuesta: "Prueba Firefox Dos SAC", RUC 20999999994, que ya tiene algunos valores; solo se agregan los que falten, sin duplicar por `normalizar_nombre`). Valores tomados de `mejora1.md` y `modulo-registroIntervenciones.md`:

| Catálogo (tabla)                       | Valores                                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Motivos de parada (`motivos_parada`)   | PM1, PM2, PM3, PM4 (preventivos), MCI, MCP, MEJORATIVO, PREDICTIVO, ENGRASE, INSPECCION, BACKLOG, CAMPANA, OTROS |
| Sistemas (`sistemas_mantenimiento`)    | Motor, Transmisión, Diferencial, Mandos finales, Bastidor, Hidráulico, Neumático, Dirección, Electrónico, Eléctrico, Tren de rodamiento, Implementos, Llantas, Engrase, Suspensión, Cabina, A/C, Todos |
| Lugares (`ubicaciones`, tipo LUGAR)    | Taller externo, Campo, Taller mina                                                                |
| Frentes (`ubicaciones`, tipo FRENTE)   | Lomadas 4, Ampliación Lomadas 4, Aluviales 2                                                      |
| Responsable de la parada (`areas_responsables`, tipo PARADA) | Proveedor, Mantenimiento, Operador, Producción                              |
| Responsable de la demora (`areas_responsables`, tipo DEMORA) | Camabaja, Logística, Mantenimiento, Otro, Proveedor, Producción, Contabilidad, Factor climático |

Reglas del catálogo que hay que respetar: PM1 a PM4 exigen **duración estándar en horas** (no la tengo: la pones tú, o pongo un valor provisional que tú corriges); `es_planificado` se deduce del código (MCI no planificado). Los motivos con "otro" (OTRO) los cubre el campo "Otro motivo" del formulario.

### 3.5 Visibilidad por rol (esto sí cambia comportamiento)

| Rol          | Ve                                                                                       |
| ------------ | ---------------------------------------------------------------------------------------- |
| Técnico      | Las que él creó (`creado_por`) o donde es el responsable (`responsable_id`); baja el PDF solo de esas |
| Supervisor   | Solo las que se le asignaron (`supervisor_id`) y las que él creó                           |
| Planificador | Todas; edita, elimina, importa y da V°B° (menos al propio)                                  |
| Gerente      | Todas, solo lectura                                                                        |
| Superadmin   | Sin acceso (opera en `/panel`)                                                             |

Se aplica en la RLS de `intervenciones` y de sus tablas hijas, fotos y firmas. El PDF, el Excel y las rutas de descarga revisan lo mismo. Hoy la política `paradas_leer` ve toda la empresa: se reemplaza.

## 4. Fase 1 — Mejoras (sobre lo que ya existe)

### 4.1 Lo que ya funciona y se mantiene

Iniciar y cerrar con revisión de salida, horómetro, duplicados y cruces; motivo MCI siempre no planificado; hallazgo que crea backlog; engrase por `generaEngrase`; EN_MANTENIMIENTO y vuelta a OPERATIVO; reporte diario en PDF, Excel mensual con hojas Resumen e Intervenciones, importación de Excel con `id_importacion`; ranking de fallas; rango de reporte ≤ 366 días y máx. 5000 filas.

Columnas actuales de la tabla: `codigo`, `equipo_id`, `motivo_id`, `es_planificado`, `inicio`, `fin`, `duracion_horas` (generada de las fechas), `horometro_inicio/fin`, `responsable_id`/`responsable_externo`, `descripcion`, `hallazgo`, `area_demora_id`, `area_parada_id`, `estado` (ABIERTA/CERRADA), `cruce_confirmado`, `id_importacion`, `clave`, `clave_cierre`, `version`, `eliminado_en`.

### 4.2 Flujo

1. **Iniciar:** técnico, supervisor o planificador. Equipo, motivo, tipo, frente, lugar, **turno (DÍA/NOCHE, por defecto DÍA)**, fecha y hora (no futura, por defecto ahora), horómetro (por defecto el actual del equipo), responsable, síntoma (≤ 2000). Queda `ABIERTA`, equipo `EN_MANTENIMIENTO`. El motivo cambia el tipo solo: MCI ⇒ no planificada, el resto ⇒ planificada. Al elegir el equipo se autocompletan horómetro, frente y lugar con los de su última intervención (solo si el campo está vacío).
2. **Cerrar con el F-40:** salida, horómetro de salida (no baja), **tiempo real** (≤ horas entre fechas; se calcula solo como salida − parada y deja de recalcularse si el usuario lo edita a mano), sistemas (≥ 1), tipo y motivo (+ "otro" si aplica), lugar, responsable de parada y de demora, frente, tareas (1 a 12; cada una con descripción, técnico y HH opcionales), observaciones (≤ 3000), materiales (0 a 10), fotos (0 a 6, cada una con etapa ANTES/DURANTE/DESPUÉS y descripción), supervisor que valida, firma del responsable. Debajo del tiempo real se muestran el tiempo total fuera de servicio y la demora (total − efectivo). Queda `CERRADA` con V°B° `PENDIENTE`. El horómetro sube por `lecturas_horometro`.
3. **V°B°:** el supervisor asignado (o el planificador) **aprueba** con su firma o **observa** con nota obligatoria. Nadie valida lo propio.
4. **Corregir:** quien la creó edita; el V°B° vuelve a `PENDIENTE`, las firmas anteriores se invalidan y la nota previa queda en el historial.
5. **Final:** `APROBADO`, PDF con ambas firmas y envío por WhatsApp.

**Responsable:** el técnico queda con su propio nombre y no lo puede cambiar; supervisor y planificador pueden elegir a otra persona activa o escribir un externo (lo que ya existe en `responsable_id`/`responsable_externo`). "Elaborado por" toma nombre y **cargo** (`personas.cargo`) de la persona responsable, y su firma de "Mi firma"; si el planificador cambia el responsable, se carga la firma de esa persona.

Quién edita: el que la creó sobre las suyas, y el planificador sobre cualquiera. Un supervisor no edita las asignadas: las valida u observa. Quien registra elige al supervisor con una función `supervisores_para_intervenciones` (security definer), porque el técnico no ve a las demás personas; igual que `personas_activas`.

### 4.3 Reglas nuevas (dominio puro, con pruebas)

Se suman a `revision-parada` (renombrado a `revision-intervencion`): aviso si dura > 24 h; aviso si las horas reales difieren de las de las fechas en más de 0.05 h; tareas ≤ 12, materiales ≤ 10, fotos ≤ 6 (hoy el máximo de fotos es 5); en MCI y MCP el análisis de falla es obligatorio.

### 4.4 Cierre de Backlog / OT con reporte completo

Desde un backlog u OT (Trabajos) se abre el F-40 completo, con equipo fijo y estos campos extra: N° de reporte y de OT, turno, **análisis de falla** (síntoma, componente, modo de falla, causas, acción para evitar recurrencia; obligatorio en MCI/MCP), tiempos (total, efectivo ≤ total, demora = total − efectivo, diferencia de horómetro), motivo de demora, **estado final del equipo** (OPERATIVO por defecto), próximo mantenimiento, **pendientes** con la casilla "generar un backlog por cada pendiente", y firma del técnico líder.

Al guardar llama a `cerrar_reporte` (la OT pasa a "por validar" en Trabajos), guarda `intervenciones.backlog_id` y, si se marcó la casilla, llama a `crear_backlog` una vez por pendiente (idempotente por `clave`). Solo cierra una OT asignada el técnico asignado, un supervisor o el planificador. Esas funciones **se llaman, no se modifican**.

### 4.5 Integración con Engrase

Con motivo ENGRASE el formulario muestra el bloque del Control de Engrase (tipo de grasa, puntos, kg), precargado con `engrase_equipos`. Avisos: sin engrase programado ese día, último engrase, equipo sin plan, ya hay engrase ese día. Al cerrar llama a `registrar_engrase` y guarda `registro_engrase_id`; si se edita, no se duplica. Puntos y kg no negativos y al menos uno informado.

### 4.6 PDF F-40, firmas, fotos y WhatsApp

`src/shared/exportar/pdf.ts` se amplía para incrustar imágenes: firma (PNG con transparencia) y fotos (anexos en páginas aparte, JPEG). Sin dependencias nuevas: se usa `fflate`. Los PDF de la OT (corte 10) y el reporte diario **no cambian de resultado** (hay prueba). El F-40 cabe en una hoja, con logo y código `SGIF-FOR-MTTO-40 · Versión 00`. Si falta la firma o no se lee, el cierre no se bloquea: la casilla sale en blanco con aviso.

WhatsApp: en celular, Web Share API con el PDF; en computadora se descarga el PDF y se abre `wa.me` con un resumen para adjuntarlo. Cada usuario solo comparte lo que ve.

### 4.7 Reportes e importación

* El **PDF del día**, el **Excel mensual** y la **importación** ya existen: se renombran y se adaptan a las columnas nuevas (hoja "Respuestas de formulario 1" con las columnas del documento) y a la visibilidad por rol.
* Importación: solo planificador, `.xlsx` ≤ 2.5 MB, lector seguro, vista previa, idempotencia por `id_importacion`, **no crea equipos** (la fila se reporta como error), hallazgos generan backlog y engrase se registra.

### 4.8 Interfaz (pantalla principal y modales)

La estructura sale del código original, pero se dibuja con el estilo de Mantify: SaaS limpio, acento azul, tema claro/oscuro, color e icono del módulo (`--mod-intervenciones`), formularios en modales `<dialog>` (`src/shared/ui/modal.tsx`) y paginación de 5. **No** se copia el tema oscuro ámbar del original.

**Pantalla `/intervenciones`**, de arriba abajo:
1. Vistas `Día` · `Mes` · `Todas`, alternar tarjetas/tabla, `◀ ▶` (no avanza a fechas futuras) y selector de fecha o mes. Si hoy no hay registros, salta al último día con intervenciones.
2. Chips de motivo (salen del catálogo `motivos_parada`, más "Todos") y buscador (N°, código, flota, descripción, observaciones, responsable, sistema, frente, motivo; sin distinguir mayúsculas ni tildes).
3. Botones: **Iniciar parada** (rojo), **Intervención** (acento), PDF del día, Excel, Importar (solo planificador).
4. Tira de los últimos 7 días con contador (`29/11 · 2`), el día elegido resaltado.
5. "Paradas abiertas (n)" con borde rojo y etiqueta PARADA ABIERTA.
6. Título del día (`Intervenciones del 29/11/2026 · 2 · 11 h`) y las tarjetas.
7. Resumen del mes: cantidad, horas, % planificadas y horas por motivo.
8. Vista "Por validar" (V°B° pendientes) para quien puede validar; sirve de bandeja del supervisor sin tocar el módulo de Reportes.

**Tarjeta:** `RP-000006` (y OT si tiene), código del equipo, flota, insignia del motivo (MCI rojo, ENGRASE verde, resto azul), chip de V°B° (pendiente ámbar, aprobado verde, observado rojo), horario y horas, tipo y sistema, tareas (3 líneas), 📌 observaciones, metadatos (responsable, frente, lugar, horómetros, demora, parada, 📷 n), advertencia si las horas no cuadran, nota roja "Observado por … : …" y botón **Dar V°B°** solo a quien puede. Botones: ver detalle, PDF (no si está abierta), cerrar (si está abierta), editar (si está cerrada), eliminar (solo planificador, con confirmación).

**Modal Iniciar parada:** los campos de 4.2 paso 1. Botones `Cancelar` y `Iniciar parada`.

**Modal F-40** (título según modo: nuevo, cerrar parada, editar): cabecera con `SGIF-FOR-MTTO-40 · Versión 00 · N° RP-… (se asigna al guardar)`; si fue observado, cuadro rojo "Observado por … (fecha): … Corrige y guarda: vuelve a validación". Campos numerados como el papel: 1 Flota, 2 Código, 3 y 5 fechas, 4 y 6 horómetros, 7 Tipo (PLANIFICADA / NO PLANIFICADA / OTROS), 8 Motivo (+ otro), 9 Sistema (varios + otro), 10 Tiempo real, 11 Lugar, 12 Responsable de la parada, 13 Responsable de la demora, 14 Frente, 15 Tareas, 16 Observaciones, 17 Materiales, 18 Firmas (elaborado por + supervisor que valida), 19 Anexos fotográficos; bloque de Engrase si el motivo es ENGRASE. Las listas salen de los catálogos de la empresa. Error en una línea roja dentro del modal (nunca `alert`); botones `Cancelar` y `Guardar y generar PDF`.

**Validaciones al guardar, en este orden:** equipo; tipo y motivo; ≥ 1 sistema; 1 a 12 tareas; horómetros (salida ≥ parada); fechas (no futuras, salida posterior); tiempo real numérico y ≤ tiempo entre fechas; nombre del responsable; supervisor elegido; **firma del responsable** (la de su perfil); duplicado (equipo + hora de parada + motivo) **bloquea**; duración > 24 h y cruce **avisan y se confirman**.

**Detalle (solo lectura):** N° y OT, equipo, insignia, advertencia, tipo, sistema, componente, ejecutado por, frente, lugar, parada y salida con horómetros, tiempo fuera de servicio, efectivo y demora, tareas, observaciones, fotos y firmas.

**Modal V°B°:** resumen del reporte (parada, salida, tiempo real, lugar, sistemas, frente, responsables, trabajos, observaciones, fotos, "elaborado por" con su firma) y botón "Ver PDF del formato"; nombre y cargo del supervisor en solo lectura, firma de su perfil y observaciones. **Dar V°B°** exige firma; **Observar** exige escribir qué corregir. Si ya no está pendiente de este usuario: "Este reporte ya no está pendiente de tu V°B°."

## 5. Modelo de datos nuevo (sobre la tabla ya renombrada)

### 5.0 Mapeo de campos (tarea 0.1)

Qué dato del F-40 va en qué columna. Hoy `descripcion` es obligatoria al cerrar (CHECK de CERRADA) y la usan la búsqueda, el PDF del día, el Excel y la importación; por eso **no** cambia de significado.

| Dato del F-40 / documento                   | Columna                                          | Hoy                                  | Cambio                                                                 |
| ------------------------------------------- | ------------------------------------------------ | ------------------------------------ | ---------------------------------------------------------------------- |
| Síntoma / falla reportada (al iniciar)       | `sintoma` (nueva, ≤ 2000)                        | no existe                            | nueva, opcional                                                        |
| 15 · Detalles de trabajos realizados         | `intervencion_tareas` (filas) **y** `descripcion` | `descripcion` = la tarea, texto      | `descripcion` pasa a ser el **texto plano de las tareas** (una por línea), lo arma la función al cerrar; la importación lo sigue llenando directo |
| 16 · Observaciones generales (📌)            | `observaciones` (nueva, ≤ 3000)                   | no existe                            | nueva, opcional                                                        |
| Hallazgo que genera backlog                  | `hallazgo`                                       | igual                                | se mantiene en el F-40 como campo opcional bajo Observaciones          |
| Pendientes (solo cierre de OT)               | `intervencion_pendientes`                         | no existe                            | nueva; cada uno puede crear un backlog                                 |
| 10 · Tiempo real                             | `horas_reales` (nueva)                           | no existe                            | ≤ `duracion_horas`                                                     |
| Tiempo total fuera de servicio               | `duracion_horas` (generada de las fechas)        | igual                                | sin cambio                                                             |
| Demora                                       | se calcula: `duracion_horas − horas_reales`      | —                                    | no se guarda                                                           |
| 7 · Tipo de parada                           | `tipo_parada` (nueva) + `es_planificado`         | `es_planificado` copiado del motivo  | el usuario elige el tipo (por defecto según el motivo); `es_planificado` = `tipo_parada = 'PLANIFICADA'`. OTROS cuenta como no planificada en el ranking |
| 12 · Responsable de la parada                | `area_parada_id`                                 | igual                                | pasa a obligatorio al cerrar                                           |
| 13 · Responsable de la demora                | `area_demora_id`                                 | igual                                | pasa a obligatorio al cerrar                                           |
| 18 · Elaborado por                           | `responsable_id` / `responsable_externo`         | igual                                | sin cambio; la firma va a `intervencion_firmas`                        |
| 18 · Supervisor que valida                   | `supervisor_id` (nueva)                          | no existe                            | obligatorio al cerrar                                                  |

Se agregan a `intervenciones`: `tipo_parada` (PLANIFICADA/NO_PLANIFICADA/OTROS), `turno` (DIA/NOCHE), `frente_id`, `lugar_id` (ubicaciones LUGAR/FRENTE), `supervisor_id`, `horas_reales`, `motivo_otro`, `observaciones`, `vb_estado` (PENDIENTE/APROBADO/OBSERVADO), `vb_nota`, `vb_por`, `vb_en`, `backlog_id`, `registro_engrase_id`. `descripcion` pasa a ser el síntoma/falla reportada.

Tablas nuevas, todas con `empresa_id` y sin políticas de escritura: `intervencion_sistemas`, `intervencion_tareas` (≤ 12; `descripcion`, `tecnico`, `hh`), `intervencion_materiales` (≤ 10), `intervencion_firmas` (firma congelada con `hash_contenido` y `vigente`, modelo `backlog_firmas`), `intervencion_historial_vb` (con clave de idempotencia), `intervencion_analisis` (solo cierre de OT), `intervencion_pendientes`. `intervencion_archivos` sube su máximo de 5 a 6 fotos y gana `etapa` (ANTES/DURANTE/DESPUÉS, por defecto DESPUÉS) y `descripcion`. El tiempo total sale de `duracion_horas` (ya generada de las fechas) y la demora = total − `horas_reales`; no se guardan aparte.

Funciones nuevas: `dar_vb_intervencion`, `observar_intervencion`, `editar_intervencion`, `eliminar_intervencion`, `cerrar_ot_con_reporte`, `supervisores_para_intervenciones`, `equipos_para_intervenciones`. Las existentes (`iniciar_`, `cerrar_`, `importar_`, `_reporte`) se ajustan.

## 6. Comandos

```
Dev:        npm run dev
Build:      npm run build
Lint:       npm run lint
Typecheck:  npm run typecheck
Unitarias:  npm test
E2E:        npm run test:e2e -- tests/e2e/intervenciones.spec.ts   (Firefox)
Base:       tests/integration/intervenciones.sql  (se pega en el SQL editor; revierte todo)
```

## 7. Estructura final

```
src/modules/intervenciones/   domain/ application/ infrastructure/ ui/
src/app/(app)/intervenciones/ page.tsx, actions.ts, modales-intervencion.tsx, [id]/
src/app/api/intervenciones/   diario, mensual, [id]/pdf
tests/unit/intervenciones.test.ts · tests/integration/intervenciones.sql · tests/e2e/intervenciones.spec.ts
```

Next.js 16 tiene cambios de API: antes de escribir páginas o rutas se lee la guía en `node_modules/next/dist/docs/`.

## 8. Estilo

El del módulo actual: Server Components con filtros en la URL; Client Components solo en los modales; acciones que validan con Zod y llaman al caso de uso; el repositorio solo llama a funciones SQL; reglas como funciones puras; formularios en modales; español.

## 9. Pruebas

* **Fase 0:** lo que ya pasa hoy debe seguir pasando tras el renombre; el conteo de filas de `intervenciones` es 0 y los 6 backlogs siguen existiendo con `intervencion_id` nulo.
* **Unitarias:** reglas de 4.3 por separado y combinadas; análisis de falla obligatorio; tiempo efectivo ≤ total; quién edita y quién da V°B°; parseo de la importación.
* **Integración (SQL):** aislamiento entre empresas; técnico y supervisor solo ven lo que les toca; técnico no da V°B°; nadie valida lo propio; editar vuelve a PENDIENTE; CERRADA exige fin, horómetro, tiempo real, firma y ≥ 1 tarea; cierre de OT crea un backlog por pendiente sin duplicar; engrase no se duplica; importar dos veces no duplica.
* **PDF/Excel:** contienen las mismas filas que la consulta; el PDF incrusta la firma; los PDF anteriores no cambian.
* **E2E (Firefox):** iniciar → cerrar → V°B° por otro usuario → PDF; con empresa de prueba aparte.

## 10. Criterios de aceptación

* Tras la Fase 0, no queda ninguna tabla, función, ruta ni texto visible llamado "parada" salvo `motivos_parada`, y todo lo anterior pasa.
* Código nuevo `RP-000001`, correlativo por empresa.
* Una intervención iniciada deja el equipo en mantenimiento y aparece en "abiertas".
* Solo el supervisor asignado (o el planificador) aprueba; nadie aprueba lo propio.
* Editar una cerrada la devuelve a V°B° pendiente e invalida las firmas.
* El PDF F-40 cabe en una hoja y muestra la imagen de las firmas.
* Técnico y supervisor no ven ni descargan lo ajeno, ni manipulando la URL.
* Cerrar una OT con pendientes crea un backlog por pendiente, una sola vez; ENGRASE crea un solo registro de engrase.
* La empresa A nunca ve filas de la B.

## 11. Límites

* **Siempre:** validar en servidor, escribir solo por funciones SQL, `empresa_id` en cada tabla, probar antes de dar algo por hecho, todo el SQL con `execute_sql` y guardado como `.sql` en `tests/integration/`.
* **Preguntar antes:** dependencias nuevas, tocar `lecturas_antes_insert` más allá del renombre, modificar `cerrar_reporte`, `crear_backlog` o `registrar_engrase` más allá del renombre.
* **Nunca:** migraciones o CLI de Supabase, seeds, commit sin que lo pidas, borrar datos que no sean los de `paradas` ya autorizados, ni tocar datos de otras empresas.

## 12. Permisos actuales de Paradas (revisados)

* **No existe un recurso `paradas`** en la matriz `puede(...)` (`src/modules/identidad/domain/permisos.ts`). Paradas reutiliza el recurso `trabajos`: registrar = `crear` sobre `trabajos` (planificador, supervisor y técnico; el gerente solo lee). Importar usa `programa(rol)` (planificador y supervisor).
* **En la base**, `iniciar_parada` y `cerrar_parada` aceptan PLANIFICADOR, SUPERVISOR y TECNICO; `importar_paradas`, solo PLANIFICADOR y SUPERVISOR; `paradas_reporte` y la política `paradas_leer` dejan leer a los cuatro roles de empresa, **toda la empresa**.
* **Menú:** visible para los cuatro roles de empresa.
* **Cambio:** se crea el recurso `intervenciones` en la matriz, con estas reglas: técnico `leer` y `crear`; supervisor `leer`, `crear` y `editar`; planificador todo menos dar V°B° a lo propio; gerente `leer`. La importación pasa a ser **solo del planificador** (hoy también la hace el supervisor). El supervisor deja de importar.
* **Indicadores:** el dashboard y el ranking de fallas **siguen sumando toda la empresa** para todos los roles (solo números, sin filas ajenas), como hoy. Solo las listas, el detalle, el PDF y el Excel se limitan por rol.

## 13. Diferencias con el documento original (a propósito)

| Original (`modulo-registroIntervenciones.md`)                          | En Mantify                                                                 |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Roles `admin`, `supervisor`, `tecnico`                                  | `PLANIFICADOR` (≈ admin), `SUPERVISOR`, `TECNICO`, más `GERENTE` (solo lee) |
| Todos ven todo; cualquiera cierra una parada abierta                    | Técnico ve lo que creó; supervisor lo asignado; cada uno cierra lo suyo    |
| Admin da V°B° incluso a lo propio                                       | Nadie valida lo propio                                                      |
| Supervisor edita todos los reportes                                     | Supervisor solo valida u observa lo asignado                                |
| Pad de firma dibujado                                                   | Firma subida en "Mi firma"; se incrusta en el PDF                           |
| Frente con texto libre                                                  | Frente y lugar salen de `ubicaciones`                                       |
| Tema oscuro ámbar                                                       | Estilo Mantify (claro/oscuro, acento azul, color del módulo)                |
| Código `RP-0006` (4 dígitos)                                            | `RP-000006` (6 dígitos, como los demás códigos del sistema)                 |
| Supervisor lista = usuarios con rol supervisor                          | Personas activas con cuenta SUPERVISOR de la empresa                        |
| Panel del supervisor global                                             | Vista "Por validar" dentro del módulo (el módulo Reportes no se toca)       |

## 14. Preguntas abiertas

Ninguna. Resueltas: los catálogos se cargan en "Prueba Firefox Dos SAC" (RUC 20999999994) y PM1 a PM4 llevan 4, 8, 12 y 16 h como valor provisional que el usuario corrige después.
