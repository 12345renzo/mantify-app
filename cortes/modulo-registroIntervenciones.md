# Módulo "Registro de intervenciones" — Mantify

Documentación funcional y de interfaz, sacada del código de Mantify (`app.js`, `formatos.js`, `f40.js`) para replicarlo en otro sistema.

> **Qué es:** un registro de cada vez que un equipo de la flota entra a mantenimiento (parada → trabajo → salida). Cada intervención se guarda con el formato **SGIF-FOR-MTTO-40 (Reporte de mantenimiento)**, genera un PDF, lo firma el responsable y lo valida (V°B°) un supervisor.

---

## 1. Flujo general

```
Técnico/Planner                         Supervisor / Jefe
────────────────                        ─────────────────
(A) 🛑 Iniciar parada  ──► parada ABIERTA (en curso)
          │
(B) ✅ Cerrar parada   ──┐
(C) ➕ Intervención    ──┴► Formulario SGIF-FOR-MTTO-40
                              │  Guardar y generar PDF
                              ▼
                     Estado: CERRADA + V°B° ⏳ PENDIENTE ──► 🛡️ Dar V°B°
                              ▲                                 │
                              │            ┌────────────────────┴───────────┐
                              │            ▼                                ▼
                              │     ✔ APROBADO (firma)             ↩️ OBSERVADO (nota obligatoria)
                              └──────── el responsable corrige y guarda: vuelve a PENDIENTE
```

Dos formas de registrar:

| Forma | Botón | Cuándo se usa |
|---|---|---|
| **Parada abierta** | 🛑 Iniciar parada | El equipo se detiene y aún no termina el trabajo. Se cierra después con ✅. |
| **Registro completo** | ➕ Intervención | El trabajo ya terminó. Se llena todo el formato de una vez. |

Si la intervención viene de un **Backlog** o una **OT** (orden de trabajo), se abre un formulario largo con 11 secciones y los datos precargados de la OT. Este documento describe el flujo principal (registro desde la pantalla de intervenciones).

---

## 2. Roles y permisos

El sistema tiene 3 roles: `admin`, `supervisor`, `tecnico`.

| Acción | Técnico | Supervisor | Admin |
|---|:--:|:--:|:--:|
| Ver lista, filtros, 👁️ detalle, 📄 PDF | ✅ | ✅ | ✅ |
| 🛑 Iniciar parada / ➕ Intervención | ✅ | ✅ | ✅ |
| ✅ Cerrar una parada **abierta** | ✅ (cualquiera) | ✅ | ✅ |
| ✏️ Editar un reporte ya cerrado | Solo los **suyos** | Todos | Todos |
| Campo "Responsable" | **Bloqueado**: queda con su propio nombre | Editable | Editable |
| 🛡️ Dar V°B° | ❌ | Solo si lo eligieron a él y **no es el responsable** del reporte | ✅ Cualquier pendiente |
| 🗑️ Eliminar | ❌ | ❌ | ✅ (con confirmación) |
| 📥 Importar Excel | ❌ | ❌ | ✅ |
| 📊 Exportar Excel / 📄 PDF del día | ✅ | ✅ | ✅ |

**Reglas exactas del código** (para copiarlas):

```js
isAdmin = () => me && me.role === 'admin'
isSup   = () => me && (me.role === 'supervisor' || me.role === 'admin')

// ¿puede editar/cerrar este reporte?
stCan(s) = !!me && ( isSup() || s.respUid === me.uid || s.status === 'ABIERTA' )

// ¿puede dar V°B°?
f40CanVal(s):
  if (!me || !isSup() || !s.vb || s.vb.st !== 'PENDIENTE') return false
  if (isAdmin()) return true
  if (s.respUid === me.uid) return false          // nadie se valida a sí mismo
  return s.vb.uid ? s.vb.uid === me.uid : normalizar(s.vb.name) === normalizar(me.name)
```

Si alguien sin permiso intenta editar, aparece un aviso: *"Solo el responsable, un supervisor o el planner pueden editar este reporte."*

---

## 3. Pantalla principal (lista de intervenciones)

De arriba hacia abajo:

1. **Selector de vista:** `Día` · `Mes` · `Todas` y un botón `🧾 Tabla` (alterna entre tarjetas y tabla).
2. **Navegación de fecha:** `◀` `▶` (no permite ir a fechas futuras).
3. **Chips de filtro por motivo:** `Todos`, `PM1`, `PM2`, `PM3`, `PM4`, `MCI`, `MCP`, `MEJORATIVO`, `PREDICTIVO`, `ENGRASE`, `INSPECCION`, `BACKLOG`, `CAMPANA`, `OTROS`. Además hay un buscador de texto que busca en N°, código, flota, descripción, observación, responsable, sistema, frente y motivo.
4. **Botones de acción:**
   - `🛑 Iniciar parada` (rojo)
   - `➕ Intervención` (ámbar)
   - `📄 PDF día` · `📊 Excel` · `📥 Importar` (este último **solo admin**)
5. **Tira de los últimos 7 días**, cada uno con su contador (ej. `29/11 · 2`). El día seleccionado va resaltado en ámbar.
6. **Título del día:** `INTERVENCIONES DEL 29/11/2026 · 2 · 11 H` (cantidad y horas totales).
7. **Tarjetas de intervención.**
8. **Resumen del mes:** `📈 NOVIEMBRE 2026 — 2 intervenciones · 11 h · 50% planificadas`, y debajo las horas por motivo (`PM3: 10 h · MCI: 1 h`).

Si hay paradas abiertas, aparecen arriba con borde rojo y la etiqueta **PARADA ABIERTA**.

### 3.1 Tarjeta de intervención

```
RP-0006 · OT   CF-AL-02  CARGADOR FRONTAL  [PM3]  [⏳ V°B° pendiente]
08:30 → 18:30 · 10 h · Planificada · TODOS                 [👁️][📄][✏️][🗑️]
- Tareas realizadas (hasta 3 líneas)
📌 Observación / pendiente
Resp. WALTER TANTA · Frente BAYOVAR 09 · Lugar TALLER MINA · Horóm. 6,000 → 6,000 · Demora MANTENIMIENTO · Parada MANTENIMIENTO · 📷 4
[🛡️ Dar V°B°]   ← solo lo ve quien puede validar
```

- Número correlativo `RP-0001`, `RP-0002`… (se asigna al guardar).
- Código del equipo en ámbar y negrita, flota en gris, **badge del motivo** (MCI rojo, ENGRASE verde, resto azul).
- **Chip de V°B°:** ⏳ pendiente (ámbar) · ✔ aprobado (verde) · ↩️ observado (rojo).
- Si las horas no cuadran con las fechas, aparece una **advertencia** (`Tiempo registrado X h; por las fechas serían Y h`).

**Botones de la tarjeta:**

| Botón | Qué hace | Quién lo ve |
|---|---|---|
| 👁️ | Abre el detalle de solo lectura | Todos |
| 📄 | Descarga el PDF del reporte | Todos (si la parada ya cerró) |
| ✅ | Cerrar parada abierta | Si la parada está abierta y `stCan` |
| ✏️ | Editar reporte | Si está cerrada y `stCan` |
| 🗑️ | Eliminar (pide confirmar: *"¿Eliminar esta intervención?"*) | Solo admin |
| 🛡️ Dar V°B° | Abre el modal de validación | Solo quien pasa `f40CanVal` |

---

## 4. Modales

Todos usan un mismo componente `show(html, ancho)` (modal centrado sobre fondo oscuro) y `hide()` para cerrar, con una **✕** arriba a la derecha. Hay además `ask(msg, onOk)` (confirmación con *Cancelar / Aceptar*) y `note(msg)` (aviso con botón *Entendido*).

### 4.1 Modal "🛑 Iniciar parada" (ancho 38rem)

Registra solo el **inicio**. El equipo queda con estado `ABIERTA`.

| Campo | Tipo | Obligatorio | Valor por defecto |
|---|---|:--:|---|
| Equipo | select (código · flota) | ✅ | vacío ("Selecciona…") |
| Motivo de parada | select (MP1, MP2… con descripción) | ✅ | `MCI` |
| Tipo de parada | select `PLANIFICADA` / `NO PLANIFICADA` | ✅ | `NO PLANIFICADA` (cambia solo según el motivo: MCI → no planificada, el resto → planificada) |
| Proyecto / frente | select | ✅ | el de la última intervención de ese equipo, o el primero de la lista |
| Lugar de intervención | select (`TALLER EXTERNO`, `CAMPO`, `TALLER MINA`) | ✅ | el último usado, o `CAMPO` |
| Fecha y hora de parada | `datetime-local` (máx. = ahora) | ✅ | ahora |
| Horómetro de parada | número | ✅ | horómetro actual del equipo |
| Responsable | texto con lista (`datalist`) | ✅ | usuario actual (bloqueado si es técnico) |
| Turno | select `DÍA` / `NOCHE` | – | `DÍA` |

Botones: `Cancelar` (gris) y **`Iniciar parada`** (rojo).

Al elegir un equipo, se autocompleta horómetro, frente y lugar con los de su última intervención (solo si el campo está vacío).

### 4.2 Modal "📝 Registro de intervención · Reporte de mantenimiento" (ancho 46rem)

Es el formulario principal (se abre con **➕ Intervención**). Los títulos cambian según el modo:

- Nuevo: `📝 Registro de intervención · Reporte de mantenimiento`
- Cerrar parada: `✅ Cerrar parada · Reporte de mantenimiento`
- Editar: `✏️ Editar reporte de mantenimiento`

**Cabecera:** título + `Formato SGIF-FOR-MTTO-40 · Versión 00 · N° RP-000X` (si es nuevo muestra *"Se asigna al guardar (RP-000X)"*). Si el reporte fue observado, se muestra un cuadro rojo: *"↩️ Observado por [supervisor] (fecha): [nota]. Corrige y guarda: vuelve a validación."*

**Campos numerados (igual que el formato en papel):**

| N° | Campo | Control | Obl. | Default |
|---|---|---|:--:|---|
| 1 | FLOTA | select (filtra los códigos) | ✅ | flota del equipo |
| 2 | CÓDIGO | select de equipos | ✅ | vacío / equipo recibido |
| 3 | FECHA Y HORA DE PARADA | `datetime-local`, máx. = ahora | ✅ | ahora |
| 4 | HORÓMETRO O KM (PARADA) | número | ✅ | horómetro actual del equipo |
| 5 | FECHA Y HORA DE SALIDA | `datetime-local`, máx. = ahora | ✅ | ahora |
| 6 | HORÓMETRO O KM (SALIDA) | número | ✅ | – |
| 7 | TIPO DE PARADA | radio: `PLANIFICADA` / `NO PLANIFICADA` / `OTROS` | ✅ | `NO PLANIFICADA` |
| 8 | MOTIVO DE PARADA | radio: MP1, MP2, MP3, MP4, MCI, MCP, LUBRICACIÓN, MANTTO. PREDICTIVO, MANTTO. MEJORATIVO, OTRO + caja "Otro motivo" | ✅ | `MCI` |
| 9 | SISTEMA | checkboxes (varios) + caja "Otro sistema / componente" | ✅ (≥1) | – |
| 10 | TIEMPO REAL DE LA INTERVENCIÓN (H) | número, paso 0.01 | ✅ | se calcula solo = salida − parada (editable) |
| 11 | LUGAR DE INTERVENCIÓN | select | ✅ | el último usado |
| 12 | RESPONSABLE DE LA PARADA | select: `PROVEEDOR`, `MANTENIMIENTO`, `OPERADOR`, `PRODUCCIÓN` | ✅ | `MANTENIMIENTO` |
| 13 | RESPONSABLE DE LA DEMORA | select: `CAMABAJA`, `LOGÍSTICA`, `MANTENIMIENTO`, `OTRO` | ✅ | `MANTENIMIENTO` |
| 14 | PROYECTO / FRENTE DE TRABAJO | input con lista de sugerencias (acepta texto libre) | ✅ | el último usado por ese equipo |
| 15 | DETALLES DE TRABAJOS REALIZADOS | filas dinámicas (1 descripción por fila, **máx. 12**) | ✅ (≥1) | empieza con 1–3 filas |
| 16 | OBSERVACIONES GENERALES | textarea (3000 caracteres) | – | vacío |
| 17 | MATERIALES Y/O REPUESTOS | filas: `Material/repuesto`, `Cant.`, `Und`, `Observaciones` | – | 1 fila vacía |
| 18 | FIRMAS · ELABORADO POR Y V°B° | ver abajo | ✅ | ver abajo |
| 19 | ANEXOS – EVIDENCIA FOTOGRÁFICA | hasta 6 fotos, cada una con etapa `ANTES` / `DURANTE` / `DESPUÉS` y descripción | – | etapa `DESPUÉS` |

**Bajo el campo 10** se muestra: *"Tiempo total fuera de servicio: X h"* (se llena solo) y la demora (total − tiempo efectivo).

**Campo 18 (firmas):**
- *Elaborado por:* `Nombre *` (con lista de personas), `Cargo` (se autocompleta), y un **pad de firma** (canvas). La firma se carga sola desde el perfil del usuario; si el planner/supervisor cambia el responsable, se precarga la firma de esa persona.
- *V°B° Jefe / Supervisor:* `select` "Supervisor que valida *" con los usuarios de rol `supervisor` (recuerda el último elegido en `localStorage`). Si no hay supervisores registrados, es un input de texto. Debajo dice *"⏳ Firma pendiente: se carga al dar su V°B°"*.

**Bloque extra de ENGRASE:** si el motivo es `ENGRASE`, aparece un recuadro con `Tipo` (EG/EP), `Puntos`, `Kg`, `Grasa`. Se rellena con el plan de engrase del equipo (módulo de engrase) y, al guardar, también crea/actualiza la fila en el *Control diario de engrase*.

**Pie del modal:** línea de error roja (oculta hasta que haya error, hace scroll hasta ella) y botones `Cancelar` (gris) y **`Guardar y generar PDF`** (verde).

### 4.3 Validaciones al guardar (en este orden)

1. Elegir equipo.
2. Marcar tipo de parada y motivo (si el motivo es OTROS, escribir cuál).
3. Marcar al menos un sistema (o escribir "otro").
4. Al menos 1 tarea y máximo 12.
5. Horómetro de parada y de salida ingresados; **salida ≥ parada**.
6. Fechas de parada y salida ingresadas; **no futuras**; **salida posterior a parada**.
7. Tiempo real numérico y **no mayor** al tiempo entre parada y salida.
8. Nombre del responsable.
9. Supervisor que valida elegido.
10. **Firma del responsable dibujada.**
11. **Duplicado:** mismo equipo + misma hora de parada + mismo motivo → bloquea.
12. Advertencias (no bloquean): duración mayor a 24 h, o cruce con otra intervención del mismo equipo.

Cada error se muestra en la línea roja del modal, no en un `alert`.

### 4.4 Qué pasa al guardar

- Estado del reporte: `CERRADA`; número `RP-000X` correlativo.
- V°B° queda en `PENDIENTE` con el supervisor elegido. **Cualquier edición posterior vuelve a pedir V°B°** (la firma anterior del supervisor se descarta).
- Si el horómetro de salida es mayor al horómetro del equipo, **actualiza el horómetro del equipo**.
- Calcula tiempo total (`t`), tiempo efectivo (`tEf`) y demora (`tDem = t − tEf`).
- Cierra el modal, refresca la lista (en el día de la parada) y abre el **PDF del formato** con mensaje: *"✔ Registro RP-000X guardado (N h). Pasa a V°B° de [supervisor]."* con opción de **enviar el PDF por WhatsApp**.

### 4.5 Modal de detalle 👁️ (solo lectura)

Cabecera con N° y OT, código · flota, badge de motivo (y **PARADA ABIERTA** si corresponde), advertencia si hay inconsistencia, y filas etiqueta/valor: Tipo de parada, Sistema, Componente, Ejecutado por, Frente, Lugar, Parada (fecha + horómetro), Salida, Tiempo fuera de servicio, Tiempo efectivo / demora, además de tareas, observaciones, fotos y firmas.

### 4.6 Modal "V°B° Jefe / Supervisor" (ancho 40rem)

Se abre con 🛡️ **Dar V°B°** o **🔎 Revisar y dar V°B°** (en el panel del supervisor).

Contenido: N° + código del formato, equipo, badge de motivo y tipo; grilla con Parada, Salida, Tiempo real, Lugar, Sistema, Proyecto, Resp. parada, Resp. demora; trabajos realizados, observaciones, miniaturas de fotos, cuadro "Elaborado por" con la firma, y botón `📄 Ver PDF del formato`.

Formulario inferior: `Nombre` (bloqueado = usuario), `Cargo`, pad de firma (se carga del perfil), `Observaciones` y dos botones:

- **✅ Dar V°B°** (verde): exige **firma**. Guarda `vb = {st:'APROBADO', name, uid, pos, date, sig, note}` y abre el PDF aprobado.
- **↩️ Observar** (rojo): exige **escribir la observación** (qué debe corregir). Estado `OBSERVADO`; el responsable lo ve en rojo y al corregirlo vuelve a `PENDIENTE`.

Si el reporte ya no está pendiente de este usuario: *"Este reporte ya no está pendiente de tu V°B°."*

---

## 5. Modelo de datos de una intervención (colección `stops`)

```jsonc
{
  "id": "ST-lx9a2b3c",           // generado
  "num": "RP-0006",              // correlativo
  "fleetId": "...", "cod": "CF-AL-02", "flota": "CARGADOR FRONTAL",
  "tipo": "PLANIFICADA | NO PLANIFICADA | OTROS",
  "motivo": "PM3", "motOtro": "",
  "sistemas": ["TODOS"], "sisOtro": "", "sistema": "TODOS",
  "tareas": [{ "d": "Cambio de filtros…", "tec": "WALTER TANTA", "hh": "" }],
  "desc": "texto plano de las tareas",
  "mats": [{ "m": "Filtro", "c": "2", "u": "UND", "o": "" }],
  "resp": "WALTER TANTA", "respUid": "uid",
  "ejec": { "name": "", "pos": "", "sig": "dataURL", "date": "" },
  "frente": "BAYOVAR 09", "lugar": "TALLER MINA",
  "fp": "2026-11-29T08:30", "fs": "2026-11-29T18:30",
  "hp": 6000, "hs": 6000,
  "t": 10, "tEf": 10, "tDem": 0,
  "rpar": "MANTENIMIENTO", "rdem": "MANTENIMIENTO",
  "obs": "", "pend": [], "photos": [], "fotos": [],
  "status": "ABIERTA | CERRADA",
  "vb": { "st": "PENDIENTE | APROBADO | OBSERVADO", "name": "", "uid": "", "pos": "",
          "date": "", "sig": "", "note": "", "sent": 1700000000000, "prev": null },
  "eng": { }, "bkRef": null, "otNum": null,
  "src": "app", "fmt": "RD", "f40": true, "ts": 1700000000000
}
```

Almacenamiento: **Firebase Firestore** (`put('stops', rec)`), con sincronización en vivo. Correlativos con `numMax('rp')`/`fmtNum('rp', n)`. PDF con **jsPDF**.

---

## 6. Guía para construirlo en tu otro sistema

**Piezas mínimas:**

1. **Usuarios con rol** (`admin`, `supervisor`, `tecnico`), con nombre, cargo y firma guardada en el perfil.
2. **Catálogo de equipos** (código, flota, horómetro actual, proyecto).
3. **Catálogos** configurables: motivos, sistemas, lugares, frentes, responsables de parada/demora, turnos.
4. **Pantalla de lista** (sección 3).
5. **Componente modal** reutilizable: `show(html, ancho)`, `hide()`, `ask()`, `note()`.
6. **Formulario SGIF-FOR-MTTO-40** (sección 4.2) con secciones numeradas, filas dinámicas (tareas, materiales), fotos y pad de firma.
7. **Modal de V°B°** (sección 4.6).
8. **Generación de PDF** del formato + envío por WhatsApp.

**Reglas de diseño visual (tema oscuro):**

- Fondo `slate-900`, tarjetas `slate-800` con borde `slate-700` y esquinas `rounded-xl`.
- Acento principal ámbar (`#f59e0b`); verde para guardar/aprobar; rojo para parada abierta/observado/eliminar.
- Cada sección del formulario es un bloque `fsec` con número en círculo + título en mayúsculas; la sección de firmas lleva borde ámbar.
- Campos en grilla de 2 columnas (se apilan en móvil); etiquetas con `*` para obligatorios.
- Errores en una línea roja dentro del modal, nunca con `alert`.
- Los botones del pie siempre son: `Cancelar` (gris) a la izquierda y la acción principal (color) a la derecha.

**Comportamientos automáticos que no debes olvidar:**

- Al elegir equipo: traer horómetro, frente y lugar de su última intervención.
- Al cambiar motivo: ajustar el tipo (MCI = no planificada, resto = planificada).
- Calcular tiempo total y tiempo real al cambiar fechas; si el usuario edita el tiempo real a mano, dejar de sobrescribirlo.
- Limitar fechas a "no futuras" con `max=ahora`.
- Cualquier edición posterior a un V°B° lo reinicia a `PENDIENTE`.
- Evitar duplicados (equipo + hora de parada + motivo).
- Actualizar el horómetro del equipo con el de salida.

**Pseudocódigo del permiso por botón:**

```js
const puedeEditar  = s => me && (esSupervisor() || s.respUid === me.uid || s.status === 'ABIERTA');
const puedeEliminar = () => me?.role === 'admin';
const puedeValidar = s => esSupervisor() && s.vb?.st === 'PENDIENTE'
                          && (esAdmin() || (s.respUid !== me.uid && s.vb.uid === me.uid));
```

---

## 7. Notas y límites de este documento

- Los textos y reglas salen del código publicado en `https://everalexandergh872-lang.github.io/Mantify/`. No ejecuté el flujo completo de guardado, así que algo del comportamiento (por ejemplo, si las advertencias de duración/cruce piden confirmar o solo avisan) está inferido del código.
- No detallé el formulario largo de 11 secciones (análisis de falla obligatorio en MCI/MCP, pruebas, estado final del equipo, pendientes para backlog, conformidad), que se abre desde Backlog/OT; ni la importación/exportación de Excel. Si los necesitas, lo documento aparte.
- Las listas de frentes y proveedores son configurables en el código (`ST_FRE`, `ST_DEM`, `ST_PAR`); mira ahí los valores reales.
