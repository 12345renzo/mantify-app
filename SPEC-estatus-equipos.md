# Spec (delta): Estatus de equipos — V1

Estado: **borrador para aprobar** (2026-12-08). Base: `cortes/EstatusDeEquipos.md` (viene de otra app).
Es un módulo **nuevo**; no cambia `SPEC.md` (corte 8). Donde este documento difiere del md, manda este.
Se acopla a lo que Mantify ya tiene: roles, `equipos`, `categorias_equipo`, `ubicaciones`, firmas de `personas`,
exportadores PDF/Excel y las reglas de `REQUISITOS.md`.

## 1. Objetivo

Reporte diario de la flota: por cada fecha, el estado de cada equipo (OPERATIVO, STAND BY, INOPERATIVO,
CON PARO), horas paradas, motivo y ubicación. Al cerrar el día queda congelado en el historial y se entrega en
PDF o Excel (formato `F-MT-32-TM`). Una fecha = un reporte por empresa; sin fechas futuras.

Usuarios: personal de mantenimiento que captura (técnico), quien cierra (supervisor, planificador) y quien solo
mira (gerente).

## 2. Decisiones ya tomadas (con el usuario)

| Tema | Decisión |
|---|---|
| Roles | Solo los roles de Mantify. **«Jefe» no existe**: era el texto del cargo y no se usa para permisos. |
| Copia del día | El detalle guarda solo lo propio del día (`equipo_id`, estado, horas, motivo, `ubicacion_id`). Código, tipo y categoría salen con `join`. Si luego cambian la categoría de un equipo, los días viejos se reagrupan: se acepta. |
| Motivo | Texto libre propio del día (excepción permitida en REQUISITOS §1). |
| Ubicación | Catálogo `ubicaciones`; «Otro…» crea una nueva y guarda su id. |
| Categorías | Las de `categorias_equipo`. **No** hay pestaña de mapeo tipo → categoría. |
| Paradas e intervenciones | Independiente: no se sugiere estado desde ellas. |
| Alcance V1 | Reporte + cierre/reapertura/auditoría, Historial/Por equipo/Comparar, PDF y Excel, V°B° con firma e importar días anteriores. |

## 3. Permisos

Todo sale de `puede(rol, acción, recurso)` en `identidad/domain/permisos.ts`. Recursos nuevos `estatus`
(captura) y `estatus_cierre` (cerrar, reabrir, auditoría, importar).

| Acción | Técnico | Supervisor | Planificador | Gerente |
|---|:-:|:-:|:-:|:-:|
| Ver reporte, historial, por equipo, comparar; descargar PDF/Excel | ✅ | ✅ | ✅ | ✅ |
| Crear el día, capturar, «Equipos nuevos» | ✅ | ✅ | ✅ | ❌ |
| Cerrar, reabrir (con motivo), ver auditoría, importar días anteriores | ❌ | ✅ | ✅ | ❌ |
| Eliminar un borrador nunca reabierto | ❌ | ❌ | ✅ | ❌ |
| Firmar el V°B° (figurar en la lista) | ❌ | ✅ | ❌ | ❌ |

- El técnico **no** lee `equipos` (corte 6). Igual que `equipos_para_preventivos()`, la lista de equipos del
  reporte llega por función `security definer`.
- Superadmin: sin pantalla, como en engrase.
- Ocultar el módulo a un rol es solo del menú; la seguridad real está en RLS y las funciones.
- Por qué la importación de equipos del md no entra: Mantify ya la tiene (`importar-flota`).

## 4. Lo que ya existe y se reutiliza

| Pieza | Uso |
|---|---|
| `equipos` (`categoria_id`, `ubicacion_id`, `eliminado_en`) | Maestro de la flota |
| `categorias_equipo` (`nombre`, `orden`, `activo`) | Agrupar el reporte. **No tiene color**: los colores salen de una paleta fija por orden (sin tocar la base) |
| `ubicaciones` | Lugar del equipo en el día |
| `personas.firma_archivo_id` | Firma del V°B° (el PDF la lee con `join`, no se copia) |
| `eventos_auditoria` | Reapertura y recierre (`registro_id` apunta a varias tablas, ver §5) |
| `src/shared/exportar` (`pdf`, `xlsx`, `imagenes-pdf`) | PDF y Excel |
| `Modal` con `confirmarSalida`, `useFormulario`, `Campo`, `CargaFiltros`, `Esqueleto`, `avisar` | Interfaz |
| `hoyEn(zona)`, `diasEntre`, `sumarDias` | Fechas |
| `modulos.tsx` + `navegacion.ts` | Entrada «Estatus de equipos» en el menú |

## 5. Datos

Tablas (todas con `empresa_id`, FK compuestas `(x_id, empresa_id)`, RLS por empresa; leen los 4 roles de la
empresa; **sin políticas de escritura**, todo por funciones):

| Tabla | Campos propios | Reglas |
|---|---|---|
| `estatus_reportes` | `fecha`, `situacion` (`BORRADOR`/`CERRADO`), `reporte_base_id?` (FK a sí misma), `observaciones?`, `cerrado_por?` y `cerrado_en?` (persona), `vb_persona_id?`, `vb_insertado_por?` | `unique (empresa_id, fecha)`; fecha ≤ hoy en la zona de la empresa; observaciones ≤ 1000 |
| `estatus_reporte_equipos` | `reporte_id`, `equipo_id`, `estado` (4 valores), `horas`, `motivo?`, `ubicacion_id?`, `nuevo` | `unique (reporte_id, equipo_id)`; CHECK disponible → `horas = 0`; horas ≥ 0 con 2 decimales; motivo ≤ 300 |
| `estatus_resumenes` | `reporte_id`, `total`, `operativos`, `stand_by`, `inoperativos`, `con_paro`, `horas` | Solo para solo resumen (importación «Historial»); la suma de estados = total. Los días con detalle **no** guardan totales: salen del detalle |
| `equipos.incluir_en_estatus` | bool, por defecto `true` | Columna nueva (cambio a tabla existente: estudiar impacto y pedir OK, REQUISITOS §2) |

- «Ya fue reabierto» = existe un evento `ESTATUS_REAPERTURA`; «solo resumen» = existe fila en `estatus_resumenes`. No son columnas.
- Indicadores de días con detalle: vista `v_estatus_resumen` (un solo cálculo, sin duplicar). Pantalla, PDF y
  Excel usan las mismas funciones de dominio.
- Auditoría: se reutiliza `eventos_auditoria` con acciones `ESTATUS_REAPERTURA` / `ESTATUS_RECIERRE`; si sus
  columnas no alcanzan para las diferencias, se crea `estatus_auditoria` (solo inserciones). Se decide al escribir el SQL.
- Motivo de reapertura: guardado en el evento de auditoría (texto libre del registro).
- Respaldo: las tablas nuevas con `empresa_id` entran en `_tablas_respaldo` (`tests/integration/reportes.sql`).
- SQL en `execute_sql`, guardado en `tests/integration/estatus.sql`; `database.types.ts` a mano.

**Funciones** (`security definer`, `search_path to ''`, revisan empresa activa, rol y situación):

| Función | Roles | Hace |
|---|---|---|
| `crear_estatus_reporte(p_fecha)` | técnico, supervisor, planificador | Falla si ya existe o el maestro está vacío. Copia estado, ubicación, y horas/motivo de los parados del **último CERRADO con detalle anterior**; equipos sin base entran OPERATIVO y `nuevo` |
| `guardar_estatus_equipo(p_reporte, p_equipo, p_datos)` | los 3 | Guarda un equipo; solo en BORRADOR. Aplica la tabla de cambios de estado (horas y motivo) |
| `agregar_estatus_equipos_nuevos(p_reporte)` | los 3 | Agrega activos que faltan como OPERATIVO; no quita los desactivados |
| `cerrar_estatus_reporte(p_reporte, p_vb_persona?, p_autorizado)` | supervisor, planificador | Valida todo (§6), cierra, quita `nuevo`. Si el V°B° es de otra persona exige `p_autorizado` |
| `reabrir_estatus_reporte(p_reporte, p_motivo)` | supervisor, planificador | Motivo obligatorio; no si es solo resumen; borra V°B°; audita. El recierre audita las diferencias equipo por equipo |
| `eliminar_estatus_borrador(p_reporte)` | planificador | Solo BORRADOR con sin evento de reapertura |
| `importar_estatus_dias(p_datos)` | supervisor, planificador | Registro → CERRADO si está completo, si no BORRADOR; Historial → solo resumen (fila en `estatus_resumenes`). No pisa existentes (salvo resumen → detalle) |
| `equipos_para_estatus(...)` | los 4 | Equipos con código y categoría para quien no lee `equipos` |

## 6. Reglas de negocio (dominio puro, con pruebas)

`src/modules/estatus/domain/`: `estados.ts` (4 estados, disponible o no, cambios de estado), `indicadores.ts`
(disponibilidad = (OPERATIVO + STAND BY) ÷ total × 100 con 1 decimal; horas inoperativas = INOPERATIVO + CON PARO;
promedio y mínima del rango; días inoperativo por equipo; motivos frecuentes sin distinguir mayúsculas, tildes
ni signos), `validar-cierre.ts` (mismos mensajes del md: sin equipos, código repetido, estado no válido, falta
motivo, faltan horas, horas negativas, disponible con horas), `diferencias.ts` (nuevo / retirado / cambio de
estado, horas, motivo o ubicación), `comparar.ts`.

Cambios de estado: a parado desde disponible → horas vacías, motivo se conserva; entre INOPERATIVO y CON PARO →
se conservan; parado → disponible → horas 0 y motivo borrado; entre OPERATIVO y STAND BY → horas 0.

La validación de cierre está **en la función SQL y en Zod** (el md solo la tenía en la app).

## 7. Estructura y pantallas

```
src/modules/estatus/
  domain/ application/ (casos-uso.ts, esquemas.ts) infrastructure/ ui/
src/app/(app)/estatus/            page.tsx (Reporte), historial/, por-equipo/, comparar/, layout con pestañas
src/app/api/estatus/[id]/pdf|excel, historial/excel
```

| Vista | Contenido (del md, adaptado) |
|---|---|
| Reporte · inicio | Tarjeta «Nuevo reporte del día» (fecha ≤ hoy) y últimos 10 reportes |
| Reporte · abierto | Barra de acciones, 5 indicadores, filtros (código, categoría, estado, datos faltantes), captura por categoría, vista previa, observaciones, auditoría |
| Historial | Desde/Hasta, 4 tarjetas, gráfico de línea en SVG (no hay librería de gráficos en el proyecto), tabla, «Cargar más antiguos» (120) |
| Por equipo | Rango y código, 4 tarjetas, línea de tiempo, 10 motivos, tabla |
| Comparar | Dos fechas A y B, indicadores con diferencia, equipos con cambios |

Modales (con `Modal`, `useFormulario` y `confirmarSalida` donde hay formulario): cerrar día con V°B°, datos por
corregir, reabrir con motivo, confirmaciones (abrir existente, eliminar borrador), PDF/Excel listos, importar días
anteriores (con vista previa). Avisos de éxito con `avisar`, no un diseño propio.

- Captura: 4 botones de estado por equipo, motivo, horas y ubicación; **autoguardado por equipo** (server action
  por cambio, en fila por pestaña). Las filas usan el mismo esquema Zod que la función. `<select>` de ubicación con
  `defaultValue` + `onChange`.
- Color de categorías: paleta fija por `orden`; colores de estado como en el md.
- Cerrado y vista previa: sin filtros. Los «solo resumen» llevan al Historial.

## 8. Rendimiento (≤ 1 s, REQUISITOS §3)

| Operación | Viajes en serie |
|---|---|
| Página de reporte (acceso + cabecera y detalle en paralelo) | ≤ 3 |
| Autoguardado de un equipo | 1 a la función + `mi_acceso` |
| Cerrar día (validación, firma y cierre en una función) | ≤ 4 + los de la página |
| Historial / Por equipo / Comparar | ≤ 3, desde la vista `v_estatus_resumen`; lo secundario en `<Suspense>` |

Filtros de Historial y Por equipo van por `?param=` con `CargaFiltros`; los de la captura (en el navegador) con
`useTransition` + `PildoraCarga`. PDF: fotos/logo por `webpAJpeg`. Se mide con la app compilada.

## 9. PDF y Excel

PDF A4 vertical como §2.10 del md (cabecera, resumen, barras por categoría, tarjetas en 2 columnas, observaciones,
cajetín V°B° con firma, pie con quién cerró). Excel del día (**Registro** y **Resumen**) y del historial. Sin
macros ni fórmulas. El logo se toma de `empresas` (no se congela, como en el md).

## 10. Pruebas

- `vitest`: `domain/` completo (estados, indicadores, validar cierre, diferencias, comparar).
- `tests/integration/estatus.sql`: RLS por rol, técnico sin acceso a `equipos`, no cerrar con datos faltantes, no
  reabrir sin motivo, borrador reabierto no se elimina, `unique (empresa_id, fecha)`, importación sin pisar.
- e2e en Firefox: crear día → capturar → cerrar con V°B° → reabrir → recierre → PDF; revisar a 375 px y Safari
  (`webkit`) en los modales con `<select>`.
- `npx tsc --noEmit`, `npx vitest run`.

## 11. Límites

**Siempre:** relaciones por id con FK compuesta; validar en Zod y en la función; permisos por rol; esqueleto y
píldora de carga; ≥ 44 px en botones.
**Preguntar antes:** `alter table equipos add incluir_en_estatus` y cualquier `drop`/`delete` masivo (mostrar
impacto primero, sin `cascade`); cambiar `eventos_auditoria`.
**Nunca:** deducir permisos del texto del cargo; copiar código/categoría/nombre al reporte; `window.confirm`;
`value` en `<select>`; quitar validaciones.

## 12. Diferido (fuera de V1)

Sugerir estado desde paradas/intervenciones; categorías con color propio; importar lista de equipos (ya existe
`importar-flota`); congelar la categoría al cerrar.

## 13. Orden de construcción

1. **E1 Base:** tablas, `equipos.incluir_en_estatus`, permisos, `crear` / `guardar_equipo` / `equipos_nuevos` /
   `eliminar`, dominio, página Reporte con captura y vista previa.
2. **E2 Cierre:** validación, V°B°, reapertura, recierre y auditoría.
3. **E3 Análisis:** vista `v_estatus_resumen`, Historial, Por equipo, Comparar.
4. **E4 Exportación:** PDF y Excel (día e historial).
5. **E5 Importación:** días anteriores (Registro e Historial).

Cada paso termina con sus pruebas pasando antes de seguir.
