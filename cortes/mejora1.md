# Mantify · Módulo "Registro de intervenciones"

> Documentación funcional del módulo **📝 Registro de intervenciones** (pestaña **Reporte**) de Mantify · Control de Mantenimiento.
> Formato asociado: **SGIF-FOR-MTTO-40 · Registro de intervención / Reporte de mantenimiento · Versión 00**.
> Documento elaborado a partir de la aplicación en producción (`everalexandergh872-lang.github.io/Mantify`) al 29/11/2026.

---

## Índice

1. [Propósito](#1-propósito)
2. [Acceso y permisos](#2-acceso-y-permisos)
3. [Pantalla principal](#3-pantalla-principal)
4. [Flujo 1 · Iniciar parada](#4-flujo-1--iniciar-parada)
5. [Flujo 2 · Registrar / cerrar una intervención (formato F-40)](#5-flujo-2--registrar--cerrar-una-intervención-formato-f-40)
6. [Flujo 3 · Cierre de Backlog / OT con reporte completo](#6-flujo-3--cierre-de-backlog--ot-con-reporte-completo)
7. [Validaciones y advertencias](#7-validaciones-y-advertencias)
8. [Integración con Engrase](#8-integración-con-engrase)
9. [Flujo de V°B° del supervisor](#9-flujo-de-vb-del-supervisor)
10. [Acciones sobre cada intervención](#10-acciones-sobre-cada-intervención)
11. [Reportes y exportaciones](#11-reportes-y-exportaciones)
12. [Importación desde Excel](#12-importación-desde-excel)
13. [Efectos sobre otros módulos](#13-efectos-sobre-otros-módulos)
14. [Modelo de datos](#14-modelo-de-datos)
15. [Catálogos](#15-catálogos)
16. [Ciclo de vida y estados](#16-ciclo-de-vida-y-estados)

---

## 1. Propósito

El módulo registra todas las **paradas e intervenciones de mantenimiento** de la flota (preventivos, correctivos, engrase, mejorativos, etc.). En él se puede:

- Dejar un equipo **"en mantenimiento"** en tiempo real (parada abierta) y cerrarlo después.
- Llenar digitalmente el formato **SGIF-FOR-MTTO-40** con firmas, materiales y fotos.
- Mandar el reporte a **V°B° del supervisor** y enviarlo por **WhatsApp** en PDF.
- Generar el **PDF diario**, exportar a **Excel** e importar el histórico.
- Alimentar los indicadores (disponibilidad, MTBF, MTTR), el horómetro del equipo, el Control de Engrase y los Backlogs.

---

## 2. Acceso y permisos

| Acción | Técnico | Supervisor / Planner | Administrador |
|---|:-:|:-:|:-:|
| Ver intervenciones | ✅ | ✅ | ✅ |
| Iniciar parada / registrar intervención | ✅ | ✅ | ✅ |
| Editar ✏️ una intervención | Solo las suyas (o cualquier parada abierta) | ✅ todas | ✅ |
| Cambiar el campo "Responsable" | ❌ (solo lectura, se pone su nombre) | ✅ | ✅ |
| Cerrar una OT asignada a otra persona | ❌ | ✅ | ✅ |
| Dar V°B° 🛡️ | ❌ | Solo el supervisor asignado (y nunca sobre un reporte propio) | ✅ |
| Eliminar 🗑️ | ❌ | ❌ | ✅ |
| Importar 📥 Excel | ❌ | ❌ | ✅ |

> Regla de edición: puede editar quien es supervisor, quien registró el reporte (`respUid`), o cualquiera si la parada sigue **ABIERTA**.

---

## 3. Pantalla principal

Se entra desde el menú lateral **📝 Registro de intervenciones** o la pestaña **Reporte**.

### 3.1 Barra de vistas y filtros

| Control | Función |
|---|---|
| **Día** | Muestra las intervenciones del día seleccionado (vista por defecto). |
| **Mes** | Muestra las del mes del día seleccionado, de la más reciente a la más antigua. |
| **Todas** | Muestra todo el histórico. |
| **🧾 Tabla** | Cambia entre vista de **tarjetas** y vista de **tabla**. |
| **◀ / ▶** | (Vista Día) día anterior / siguiente. No deja avanzar a fechas futuras. |
| **Selector de fecha / mes** | Salta directo a un día (vista Día) o a un mes (vista Mes). |
| **Filtro de motivo** | `Todos`, PM1, PM2, PM3, PM4, MCI, MCP, MEJORATIVO, PREDICTIVO, ENGRASE, INSPECCION, BACKLOG, CAMPANA, OTROS. |
| **Buscador** | Busca texto en N° reporte, código, flota, descripción, observaciones, responsable, sistema, frente y motivo (no distingue mayúsculas ni tildes). |
| **Tira semanal** | Botones con los últimos 7 días (`29/11 · 1`) que muestran cuántas intervenciones hubo cada día. |

> Al abrir el módulo, si hoy no hay registros, la app salta sola al último día que tenga intervenciones.

### 3.2 Botones de acción

| Botón | Acción |
|---|---|
| **🛑 Iniciar parada** | Abre el formulario rápido para dejar un equipo detenido ([Flujo 1](#4-flujo-1--iniciar-parada)). |
| **➕ Intervención** | Abre el formato completo SGIF-FOR-MTTO-40 ([Flujo 2](#5-flujo-2--registrar--cerrar-una-intervención-formato-f-40)). |
| **📄 PDF día** | Genera el *Reporte diario de mantenimiento* del día seleccionado. |
| **📊 Excel** | Exporta las intervenciones cerradas de un mes o de todo el histórico. |
| **📥 Importar** | (Solo admin) Carga un Excel con el formato "Respuestas de formulario". |

### 3.3 Secciones del listado

1. **🔴 Paradas abiertas (n):** equipos detenidos en este momento, con la etiqueta *PARADA ABIERTA* y "→ en curso".
2. **Intervenciones del dd/mm/aaaa · n · X h:** las intervenciones cerradas según la vista y los filtros (dice "(filtrado)" si hay búsqueda o motivo). Se muestran de 40 en 40 con el botón **Mostrar más (n restantes)**.
3. **📈 Resumen del mes:** número de intervenciones, horas totales, % planificadas y horas por motivo (ej. `MCI: 1 h`).

Si no hay resultados: *"No hay intervenciones con esos criterios. Usa 🗓️ Mes o 📋 Todas para ver más."*

### 3.4 Tarjeta de intervención

```
RP-0005  CF-AL-02  CARGADOR FRONTAL  [MCI]  ⏳ V°B° pendiente
14:10 → 15:10 · 1 h · No planificada · MOTOR          👁️ 📄 ✏️ 🗑️
Cambio de neumatico
📌 Medicion de remanentes constante
Resp. … · Frente … · Lugar … · Horóm. 723 → 723 · Demora … · Parada …
🛡️ Dar V°B°
```

- **Encabezado:** N° de reporte (y N° de OT si tiene), código, flota, insignia del motivo (MCI en rojo, ENGRASE en verde, el resto en azul) y estado del V°B°.
- **Línea de tiempo:** hora de parada → hora de salida, horas, tipo y sistema.
- **Descripción** de los trabajos y **📌 Observaciones**.
- **Metadatos:** responsable, frente, lugar, horómetro inicial → final, responsable de la demora y de la parada.
- **Indicadores extra:** `🔧 generó backlog`, `cierra BKL-…`, `📷 n` (fotos).
- **⚠️ Advertencia** si los tiempos no cuadran (ver [§7.3](#73-advertencias-en-la-tarjeta)).
- **↩️ Observado por …:** nota del supervisor si devolvió el reporte ("corrígelo con ✏️").
- **🛡️ Dar V°B°:** solo lo ve el supervisor que puede validarlo.

Botones: 👁️ ver detalle · 📄 PDF (no aparece si está abierta) · ✅ cerrar (si está abierta) · ✏️ editar (si está cerrada) · 🗑️ eliminar (solo admin).

### 3.5 Vista Tabla

Columnas: **N° · EQUIPO** (fija al desplazar) **· PARADA · SALIDA · H · TIPO · MOTIVO · SISTEMA · DESCRIPCIÓN · RESPONSABLE · FRENTE · LUGAR · HORÓM. PARADA · HORÓM. SALIDA · DEMORA · PARADA POR · OBSERVACIONES**. Al hacer clic en una fila se abre el detalle.

---

## 4. Flujo 1 · Iniciar parada

Sirve para registrar **en el momento** que un equipo se detiene. El equipo aparece como *en mantenimiento* hasta que se cierre la parada.

**Campos:**

| Campo | Obligatorio | Comportamiento |
|---|:-:|---|
| Equipo | ✅ | Lista de equipos (código · flota). |
| Motivo de parada | ✅ | Por defecto **MCI**. Si eliges MCI, el tipo pasa a *No planificada*; con cualquier otro motivo, a *Planificada*. |
| Tipo de parada | ✅ | PLANIFICADA / NO PLANIFICADA. |
| Proyecto / frente | ✅ | Se propone el de la última intervención del equipo. |
| Lugar de intervención | ✅ | Se propone el último usado (por defecto CAMPO). |
| Fecha y hora de parada | ✅ | Por defecto, ahora. No puede ser futura. |
| Horómetro de parada | ✅ | Se propone el horómetro actual del equipo. |
| Responsable | ✅ | Tu nombre (el técnico no lo puede cambiar). |
| Síntoma / falla reportada | — | Texto libre de hasta 2000 caracteres. |

**Al guardar:** se asigna el N° `RP-xxxx`, el registro queda con estado **ABIERTA** y aparece el mensaje *"Parada RP-xxxx iniciada: [código] figura en mantenimiento hasta que la cierres."*

**Cerrar la parada:** con ✅ en la tarjeta, en el Dashboard ("🔧 Paradas abiertas → ✅ Cerrar") o en la ficha del equipo. Se abre el formato F-40 con los datos ya cargados.

---

## 5. Flujo 2 · Registrar / cerrar una intervención (formato F-40)

Se abre con **➕ Intervención**, al cerrar una parada abierta o al editar ✏️. El encabezado indica `Formato · Versión 00 · N° Se asigna al guardar (RP-000n)` y el código **SGIF-FOR-MTTO-40**.

### 5.1 Identificación del equipo

| Campo | Obligatorio | Detalle |
|---|:-:|---|
| **FLOTA** | ✅ | Camión minero, Camioneta, Cargador frontal, Carreta-cama baja, Cisterna de agua, Excavadora, Micro bus, Motobomba, Motoniveladora, Rodillo compactador, Telehander, Tracto-cama baja, Tractor, Volquete. |
| **CÓDIGO** | ✅ | Solo muestra los códigos de la flota elegida (*"Elige la flota para ver solo sus códigos"*). |

### 5.2 Inicio y fin de la intervención

| Campo | Obligatorio | Detalle |
|---|:-:|---|
| Fecha y hora de parada | ✅ | `datetime-local`, no puede ser futura. |
| Horómetro o kilometraje (parada) | ✅ | Numérico. |
| Fecha y hora de salida | ✅ | Tiene que ser posterior a la parada y no futura. |
| Horómetro o kilometraje (salida) | ✅ | No puede ser menor al de parada. |

### 5.3 Clasificación

- **TIPO DE PARADA \*** – PLANIFICADA · NO PLANIFICADA · OTROS.
- **MOTIVO DE PARADA \*** – MP1 · MP2 · MP3 · MP4 · MCI · MCP · LUBRICACIÓN · MANTTO. PREDICTIVO · MANTTO. MEJORATIVO · OTRO (con "Otro motivo", obligatorio si eliges OTRO).
- **SISTEMA \*** (puedes marcar varios) – Motor, Transmisión, Diferencial, Mandos finales, Bastidor, Hidráulico (HYD), Neumático, Dirección, Electrónico, Eléctrico, Tren de rodamiento, Implementos, Llantas, Engrase, Suspensión, Cabina, A/C, Todos, Otro (con "Otro sistema / componente"). El **primer sistema marcado** es el que se muestra como sistema principal.

### 5.4 Tiempos y responsables

| Campo | Obligatorio | Detalle |
|---|:-:|---|
| **Tiempo real de la intervención (h)** | ✅ | Muestra el texto *"Fuera de servicio según las fechas: X h"* calculado solo; se puede corregir, pero no puede superar el tiempo entre parada y salida. |
| **Lugar de intervención** | ✅ | Taller externo · Campo · Taller mina. |
| **Responsable de la parada** | ✅ | Proveedor · Mantenimiento (por defecto) · Operador · Producción. |
| **Responsable de la demora** | ✅ | Camabaja · Logística · Mantenimiento (por defecto) · Otro · Proveedor · Producción · Contabilidad · Factor climático. |
| **Proyecto / frente de trabajo** | ✅ | Puedes elegirlo de la lista (Lomadas 4, Ampliación Lomadas 4, Aluviales 2…) o escribirlo. |

### 5.5 Trabajos, observaciones y materiales

- **Detalles de trabajos realizados \*** – una tarea por fila, **hasta 12** (botones *＋ Agregar fila* / *Quitar fila*). Tiene que haber al menos una.
- **Observaciones generales** – texto libre (sale como 📌 en la tarjeta).
- **Materiales y/o repuestos** – filas con *Material / repuesto · Cant. · Und · Observaciones*, **hasta 10**.

### 5.6 Firmas

| Bloque | Detalle |
|---|---|
| **Elaborado por: responsable de la intervención** | *Nombre \** y *Cargo*. Al cambiar el responsable se cargan solos su firma y su cargo del perfil. |
| **✍️ Firma del responsable \*** | Se precarga **bloqueada** desde el perfil (🔒). Para firmar de nuevo se usa *Borrar*; también se puede *📷 Subir foto* de la firma. |
| **V°B° Jefe / Supervisor de mantenimiento** | *Supervisor que valida \**: lista de supervisores y jefes. La app recuerda el último que elegiste. Su firma queda pendiente: *"⏳ Firma pendiente: se carga al dar su V°B° desde 🛡️ Supervisor."* |

### 5.7 Anexos – evidencia fotográfica (sección 19)

Es opcional: hay que marcar la casilla para activarlo. Admite **hasta 6 fotos**, que se comprimen al subirlas. Si no marcas la casilla, el PDF sale sin panel fotográfico.

### 5.8 Guardar

El botón **Guardar y generar PDF**:

1. Valida el formulario ([§7](#7-validaciones-y-advertencias)).
2. Asigna el N° correlativo `RP-xxxx` (solo si es un registro nuevo).
3. Guarda el registro con estado **CERRADA**, `fmt: 'RD'`, `f40: true` y el V°B° en **PENDIENTE**.
4. Actualiza el horómetro del equipo si el de salida es mayor.
5. Si el motivo es ENGRASE, también lo registra en el Control diario de engrase ([§8](#8-integración-con-engrase)).
6. Abre el **PDF SGIF-FOR-MTTO-40** con las opciones de envío por WhatsApp y el mensaje *"✔ Registro RP-xxxx guardado (X h). Pasa a V°B° de [supervisor]."*

> ⚠️ **Cualquier edición vuelve a pedir el V°B°.** La firma anterior del supervisor deja de valer. Si el reporte estaba *Observado*, la observación previa se guarda en `vb.prev`.

---

## 6. Flujo 3 · Cierre de Backlog / OT con reporte completo

Cuando la intervención **cierra un Backlog u OT** (desde el módulo de Backlogs con "Cerrar"), se abre el **reporte de mantenimiento completo**. Incluye todo lo del F-40 y además:

- **N° reporte / N° OT** enlazados. El equipo no se puede cambiar.
- **Turno** (DÍA por defecto).
- **Análisis de falla:** síntoma / falla reportada, componente, modo de falla, **causa raíz** (varias opciones u otra) y **acción para evitar recurrencia**.
- **Tiempos:** tiempo total fuera de servicio, **tiempo efectivo de reparación**, **tiempo de demora / espera** (= total − efectivo) y diferencia de horómetro (prueba).
- **Motivo de demora** y **estado final del equipo \*** (por defecto OPERATIVO).
- **Próximo mantenimiento** (horómetro y tipo).
- **Pendientes** y la casilla *"Generar un backlog por cada pendiente"*.
- **Firma del técnico líder** (obligatoria, sección 11).

**Al guardar:**
- Si marcaste la casilla, se crea **un Backlog por cada pendiente** (`BKL-…`) y aparece *"🔧 Los pendientes de este reporte ya generaron backlogs."*
- El Backlog / OT pasa a **PENDIENTE_VALIDACION**, con la fecha de cierre, el técnico, el horómetro, el tiempo fuera de servicio, las notas y la firma. Mensaje: *"La OT … quedó pendiente de validación del supervisor."*
- Solo puede cerrar una OT asignada el técnico asignado, un supervisor o el planner.

---

## 7. Validaciones y advertencias

### 7.1 Errores (bloquean el guardado)

| Regla | Mensaje |
|---|---|
| Falta el equipo | *Elige el código del equipo.* |
| Falta el tipo / motivo | *Marca el tipo de parada.* / *Marca el motivo de parada.* |
| Elegiste OTRO sin escribir cuál | *Escribe cuál es el otro motivo de parada.* |
| Ningún sistema marcado | *Marca al menos un sistema intervenido.* |
| Ninguna tarea escrita | *Describe al menos un trabajo realizado (sección 15).* |
| Más de 12 tareas / 10 materiales | *El formato admite hasta 12 tareas / 10 materiales: agrupa algunas.* |
| Falta un horómetro | *Ingresa el horómetro de parada / de salida.* |
| Horómetro de salida menor al de parada | *El horómetro de salida (X) no puede ser menor al de parada (Y).* |
| Faltan las fechas | *Ingresa la fecha y hora de parada y de salida.* |
| Fecha futura | *Las fechas no pueden ser futuras.* |
| Salida igual o anterior a la parada | *La salida debe ser posterior a la parada.* |
| Falta el tiempo real o es mayor al de las fechas | *Ingresa el tiempo real…* / *…no puede superar el tiempo entre parada y salida.* |
| Falta el responsable / supervisor / firma | *Escribe el nombre del responsable…* / *Elige al supervisor que validará el reporte (V°B°).* / *Falta la firma del responsable de la intervención (sección 18).* |
| Duplicado: mismo equipo, misma hora de parada y mismo motivo | *Ya existe una intervención de este equipo con la misma hora de parada y motivo (posible duplicado).* |
| Fotos demasiado pesadas | *El registro tiene demasiadas fotos o muy pesadas. Quita alguna e intenta otra vez.* |
| (Reporte completo) Correctivo MCI/MCP sin análisis de falla | *En correctivos (MCI / MCP) el análisis de falla es obligatorio: escribe el síntoma y marca la causa raíz.* |
| (Reporte completo) Tiempo efectivo mayor al fuera de servicio | *El tiempo efectivo de reparación no puede superar el tiempo total fuera de servicio.* |
| (Engrase) Puntos o kg negativos, o ambos vacíos | *Los puntos engrasados / La grasa (kg) no pueden ser negativos.* / *En el engrase ingresa los puntos engrasados o la grasa usada (kg).* |

### 7.2 Advertencias (hay que confirmar)

En estos casos la app muestra *"Revisa: … Si es correcto, presiona Guardar otra vez."* y se guarda recién con el **segundo clic**:
- La intervención dura **más de 24 h**.
- Se **cruza en el tiempo** con otra intervención del mismo equipo.

### 7.3 Advertencias en la tarjeta

Aparece ⚠️ cuando:
- La salida es anterior o igual a la parada.
- Las horas registradas difieren en más de 0.05 h de las que salen de las fechas (*"Tiempo registrado X h; por las fechas serían Y h"*).

---

## 8. Integración con Engrase

Si el motivo es **LUBRICACIÓN / ENGRASE**, el formulario muestra un bloque con los mismos datos que el **Control diario de engrase**:

- **Tipo de engrase** (por defecto el que el programa del mes tiene para ese día, o EG).
- **Puntos engrasados** y **grasa (kg)**: se llenan con el plan del equipo y se pueden corregir.
- **Grasa usada** (según la configuración del equipo).
- Avisos: *Sin engrase programado ese día*, el último engrase registrado, si el equipo no aplica a engrase, o si ya hay un engrase ese día (*"Este registro no creará otro"*).
- Correspondencia de datos: Engrasó = Responsable (18) · Horómetro = Horómetro de parada (4) · Fecha = Fecha de parada (3).

Al guardar, se crea el registro en Engrase (`GR-…`) con el mensaje *"Se registró también en el Control diario de engrase."* Si después editas la intervención, también se actualiza esa fila del Control diario.

---

## 9. Flujo de V°B° del supervisor

```
Registro guardado ──► V°B° PENDIENTE ──┬──► ✅ APROBADO (firma del supervisor)
                                       └──► ↩️ OBSERVADO ──► el responsable corrige ✏️ ──► PENDIENTE
```

**Quién valida:** solo el supervisor asignado en el registro (por uid o nombre) o un administrador. Un supervisor **no puede validar un reporte que él mismo registró**. Los pendientes aparecen en el botón **🛡️ Dar V°B°** de la tarjeta y en la pestaña **🛡️ Supervisor**.

**Pantalla de validación:** resumen del reporte (parada, salida, tiempo real, lugar, sistemas, proyecto, responsables, trabajos, observaciones, materiales, fotos y quién lo elaboró con su firma), el botón **📄 Ver PDF del formato**, el nombre y cargo del supervisor (solo lectura), **Observaciones** y la firma (se carga sola del perfil).

| Acción | Requisito | Resultado |
|---|---|---|
| **✅ Dar V°B°** | Firma del supervisor | `vb.st = APROBADO` con fecha, firma y nota. Se abre el PDF aprobado: *"Envía el PDF aprobado por WhatsApp."* |
| **↩️ Observar** | Observación obligatoria | `vb.st = OBSERVADO`. La tarjeta muestra la observación y se pide avisar por WhatsApp al responsable para que corrija. |

---

## 10. Acciones sobre cada intervención

| Icono | Acción | Detalle |
|:-:|---|---|
| 👁️ | **Ver detalle** | Ficha completa: equipo, OT, sistemas, componente, parada/salida con horómetros, tiempo efectivo y de demora, estado final, V°B° o revisión con fecha y nota, tareas con HH y materiales. Incluye 📲 WhatsApp y, en reportes de backlog, la opción de firmar la revisión. |
| 📄 | **PDF del reporte** | Los registros F-40 abren el PDF **SGIF-FOR-MTTO-40**. Con una parada abierta muestra *"La parada sigue abierta. Ciérrala para generar el reporte de mantenimiento."* |
| ✅ | **Cerrar parada** | Solo en paradas abiertas. |
| ✏️ | **Editar** | Vuelve a abrir el formulario. Al guardar, el V°B° vuelve a quedar pendiente. |
| 🗑️ | **Eliminar** | Solo admin, con la confirmación *"¿Eliminar esta intervención?"* |

### PDF SGIF-FOR-MTTO-40

- Encabezado con **logo | título | código, vigencia y versión**.
- Clasificación marcada con **X**, trabajos realizados, materiales y **firmas** (elaborado por y V°B°).
- El formato ocupa **una sola hoja** (se compacta si hace falta). Los **anexos fotográficos** van en páginas aparte.
- **Envío por WhatsApp:** en el celular se comparte el archivo PDF directamente. En la computadora, el PDF se descarga y se abre WhatsApp (`wa.me`) con un resumen: *"arrastra o adjunta el PDF descargado en el chat."*

---

## 11. Reportes y exportaciones

### 11.1 📄 PDF día – *Reporte diario de mantenimiento*

- Encabezado con la **fecha** y **emitido por**.
- **Resumen del día:** intervenciones (cerradas / abiertas) y horas por motivo.
- Por cada intervención: código, flota, motivo, tipo, horario (o *(abierta)*), sistema, descripción, responsable, frente, lugar, horómetros y observaciones.
- Firmas al pie: **Planner de mantenimiento** y **Supervisor (V.B.)**.

### 11.2 📊 Excel – *Exportar reporte de mantenimiento*

- Eliges un **mes** o **Todos los meses**. Las **paradas abiertas no se incluyen** hasta cerrarlas (se avisa cuántas hay).
- Genera un `.xlsx` con la hoja **"Respuestas de formulario 1"**: tabla `Form_Responses` con filtros, encabezado fijo y el mismo formato de la hoja original de Google Forms.
- Columnas: *Marca temporal · Flota · Código · Tipo de parada · Motivo de parada · Sistema · Descripción · Responsable · Frente · Horómetro de parada · Horómetro de salida · Fecha y hora de parada · Fecha y hora de salida · Tiempo real · Responsable de la demora · Responsable de la parada · Lugar · Observaciones · Foto* (si hay fotos en la app, dice "(n foto(s) en la app)").
- Si el período no tiene datos: *"No hay intervenciones cerradas en ese período."*

---

## 12. Importación desde Excel

*Solo administradores.* **📥 Importar** carga el histórico desde el Excel exportado de Google Forms.

1. **Validación del archivo:** solo `.xlsx` de hasta **10 MB**, que sea un Excel real y que tenga al menos una hoja.
2. **Columnas mínimas:** Marca temporal, Tipo de parada, Motivo de parada, Horómetro de parada, Horómetro de salida, Fecha y hora de parada, Fecha y hora de salida, Tiempo real, Responsable de la demora, Responsable de la parada. Si falta alguna: *"No reconozco las columnas del Excel (faltan: …). Debe ser el formato 'Respuestas de formulario'."*
3. **Normalización:** pasa textos a mayúsculas y quita espacios, interpreta fechas y números, ajusta tipo y motivo a los catálogos y calcula las horas si faltan.
4. **Vista previa** antes de confirmar:
   - 📄 Filas leídas (y las que se omiten por no tener código o fecha).
   - 🚜 **Equipos nuevos a crear** (crea la flota automáticamente con su categoría y horómetro) / ya existentes.
   - 🔧 Intervenciones nuevas (y las que ya se habían importado: no se duplican porque cada fila tiene un id fijo generado a partir de su contenido).
   - 📌 **Backlogs a crear desde hallazgos** en las observaciones (las que solo dicen "Materiales: …" no generan backlog).
   - 🛢️ Engrases a registrar.
   - ⚠️ Advertencias de tiempos.
5. Al confirmar, guarda todo y actualiza el horómetro máximo de cada equipo.

---

## 13. Efectos sobre otros módulos

| Módulo | Efecto |
|---|---|
| **Equipos** | El horómetro del equipo sube si el de salida (o el de parada, si sigue abierta) es mayor. Mientras haya una parada abierta, el equipo figura **en mantenimiento**. |
| **Dashboard** | Tarjeta *🔧 Paradas abiertas* con ✅ Cerrar. KPIs de disponibilidad, MTBF y MTTR, y el contador de *Paradas cerradas*. |
| **Engrase** | Crea o actualiza el registro del Control diario de engrase. |
| **Backlogs / OT** | Cierra el backlog o la OT y la pasa a validación. Crea backlogs a partir de los pendientes o hallazgos. |
| **Supervisor** | Bandeja de reportes con V°B° pendiente. |

---

## 14. Modelo de datos

Colección **`stops`** (Firestore). Campos principales:

| Campo | Descripción |
|---|---|
| `id` | `ST-<base36>`. |
| `num` | Correlativo `RP-xxxx`. |
| `ts` | Marca temporal de creación. |
| `fleetId`, `flota`, `cod` | Equipo. |
| `tipo`, `motivo`, `motOtro` | Clasificación. |
| `sistema`, `sistemas[]`, `sisOtro` | Sistemas intervenidos. |
| `fp`, `fs` | Fecha y hora de parada / salida (`AAAA-MM-DDTHH:MM`). |
| `hp`, `hs` | Horómetro de parada / salida. |
| `t`, `tEf`, `tDem` | Horas fuera de servicio, tiempo efectivo (real) y demora. |
| `lugar`, `frente`, `turno` | Ubicación. |
| `rpar`, `rdem` | Responsable de la parada / de la demora. |
| `desc`, `tareas[]`, `obs`, `mats[]` | Trabajos (`{d, tec, hh}`), observaciones y materiales (`{m, c, u, o}`). |
| `resp`, `respUid` | Responsable y usuario que registró. |
| `ejec` | `{name, pos, date, sig}`: elaborado por. |
| `vb` | `{st: PENDIENTE/APROBADO/OBSERVADO, name, uid, pos, date, sig, note, sent, prev}`. |
| `rev` | Datos de la revisión aprobada. |
| `status` | `ABIERTA` / `CERRADA`. |
| `fmt`, `f40` | `'RD'` / `true` en registros con el formato F-40. |
| `src` | Origen: `app` o importación. |
| `conFotos`, `fotos[]`, `photos[]` | Evidencia fotográfica (máx. 6). |
| `eng`, `grLogId` | Datos del engrase y enlace con el Control de Engrase. |
| `bkRef`, `otNum`, `backlogId`, `pendDone` | Enlaces con Backlogs / OT. |
| `sint`, `comp`, `modo`, `causas[]`, `accion`, `estFin`, `proxMp`, `proxTipo` | Análisis de falla y cierre (reporte completo). |

---

## 15. Catálogos

**Motivos de parada**

| Código | Descripción |
|---|---|
| PM1 – PM4 | MP1 a MP4 · Preventivos |
| MCI | Correctivo imprevisto |
| MCP | Correctivo programado |
| MEJORATIVO | Mantenimiento mejorativo |
| PREDICTIVO | Mantenimiento predictivo |
| ENGRASE | Lubricación / engrase |
| INSPECCION | Inspección |
| BACKLOG | Backlog |
| CAMPANA | Campaña / boletín |
| OTROS | Otro |

**Lugar:** Taller externo · Campo · Taller mina.
**Frentes sugeridos:** Lomadas 4 · Ampliación Lomadas 4 · Aluviales 2 (también se pueden escribir otros).
**Responsable de la parada:** Proveedor · Mantenimiento · Operador · Producción.
**Responsable de la demora:** Camabaja · Logística · Mantenimiento · Otro · Proveedor · Producción · Contabilidad · Factor climático.

---

## 16. Ciclo de vida y estados

```
           🛑 Iniciar parada                       ✅ Cerrar / ➕ Intervención
 (nuevo) ───────────────────► ABIERTA ─────────────────────────────► CERRADA
                                                                        │
                                                               V°B° PENDIENTE
                                                                 │         │
                                                       ✅ APROBADO    ↩️ OBSERVADO
                                                                           │
                                                                ✏️ corrección ──► PENDIENTE
```

- **ABIERTA:** el equipo está detenido. No genera PDF de reporte, no se incluye en el Excel y no suma a las horas del mes.
- **CERRADA:** suma a los indicadores, se exporta y se puede validar.
- **Editar una CERRADA** devuelve el V°B° a PENDIENTE.
