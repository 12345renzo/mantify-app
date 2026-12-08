# Mantify · Módulo Estatus de equipos

Análisis del código publicado (commit `7cfd11f`, 06/12/2026) y de la app en pantalla (07/12/2026).

- **Parte 1:** negocio y lógica
- **Parte 2:** diseño de pantallas y modales

---

# PARTE 1 · Negocio y lógica

## 1.1 Qué resuelve

Es el **reporte diario de la flota**: por cada fecha se registra en qué estado está cada equipo, por qué está parado, cuántas horas y dónde. Al cerrar el día queda congelado en el historial y se puede entregar en PDF o Excel (formato `F-MT-32-TM`).

Reglas base:

- **Una fecha = un reporte.** El identificador del reporte es la fecha.
- **No hay fechas futuras.**
- El reporte guarda una **copia** de cada equipo. Cambiar el maestro después no altera un día cerrado.
- Solo hay dos situaciones del reporte: `BORRADOR` y `CERRADO`.

## 1.2 Roles

| Perfil | Cómo lo reconoce el sistema |
|---|---|
| Técnico | rol `tecnico` |
| Supervisor | rol `supervisor` |
| Jefe de mantenimiento | rol `supervisor` **y** su cargo contiene "Jefe" |
| Planner | rol `admin` |

> El "Jefe" no es un rol aparte: se deduce del texto del cargo. Cambiar el cargo cambia los permisos.

## 1.3 Matriz de acciones

| Acción | Técnico | Supervisor | Jefe | Planner |
|---|:-:|:-:|:-:|:-:|
| Ver reporte, historial, por equipo, comparar | ✅ | ✅ | ✅ | ✅ |
| Descargar PDF / Excel | ✅ | ✅ | ✅ | ✅ |
| Crear reporte del día | ✅ | ✅ | ✅ | ✅ |
| Capturar estados, horas, motivo, ubicación, observaciones | ✅ | ✅ | ✅ | ✅ |
| Agregar "Equipos nuevos" al borrador | ✅ | ✅ | ✅ | ✅ |
| Cerrar el día | ❌ | ✅ | ✅ | ✅ |
| Figurar como firmante del V°B° | ❌ | ✅ | ✅ | ❌ |
| Reabrir un día cerrado | ❌ | ❌ | ✅ | ✅ |
| Ver la auditoría | ❌ | ✅ | ✅ | ✅ |
| Pestaña Configuración | ❌ | ✅ | ✅ | ✅ |
| Importar días anteriores | ❌ | ❌ | ✅ | ✅ |
| Importar lista de equipos | ❌ | ❌ | ❌ | ✅ |
| Eliminar un borrador | ❌ | ❌ | ❌ | ✅ |

Además, el planner decide desde **Admin → Apartados visibles por perfil** si Técnico, Supervisor y Jefe ven el módulo. Por defecto los tres lo ven; el planner siempre.

## 1.4 Los cuatro estados de un equipo

| Estado | ¿Cuenta como disponible? | ¿Exige motivo y horas? | Color |
|---|:-:|:-:|---|
| OPERATIVO | Sí | No (horas = 0) | `#2E9E52` verde |
| STAND BY | Sí | No (horas = 0) | `#E8731A` naranja |
| INOPERATIVO | No | **Sí** | `#D7333A` rojo |
| CON PARO | No | **Sí** | `#8B3A12` marrón |

### Qué pasa al cambiar de estado

| Cambio | Horas | Motivo |
|---|---|---|
| A parado desde OPERATIVO o STAND BY | quedan vacías (hay que llenarlas) | se conserva |
| Entre INOPERATIVO y CON PARO | se conservan | se conserva |
| De parado a OPERATIVO o STAND BY | pasan a 0 | se borra |
| Entre OPERATIVO y STAND BY | 0 | se conserva |

## 1.5 Ciclo de vida del reporte

```
        Nuevo reporte
             │
             ▼
        ┌──────────┐   Cerrar día (supervisor / jefe / planner)   ┌─────────┐
        │ BORRADOR │ ───────────────────────────────────────────► │ CERRADO │
        └──────────┘ ◄─────────────────────────────────────────── └─────────┘
             │          Reabrir (jefe / planner, con motivo)
             ▼
     Eliminar (solo planner, y solo si nunca fue reabierto)
```

### 1.5.1 Creación

1. Se elige la fecha (por defecto hoy).
2. Si ya existe, se ofrece abrir el existente.
3. Si el maestro de equipos está vacío, se bloquea.
4. Se toma como base el **último día CERRADO con detalle anterior a esa fecha**. Los borradores no se copian.
5. Entran solo los equipos activos: no marcados como inactivos y no excluidos de "Estatus de equipos". Los códigos repetidos entran una sola vez.

Qué se hereda del día base:

| Dato | ¿Se copia? |
|---|---|
| Estado | Sí |
| Ubicación | Sí |
| Horas y motivo si estaba parado | Sí (**las mismas horas**, hay que actualizarlas) |
| Motivo de un OPERATIVO o STAND BY | No |

Un equipo que no estaba en el día base entra como **OPERATIVO** y marcado "nuevo". Si su ubicación en el maestro es "Stand by" o empieza con "Taller", aparece una **sugerencia** (STAND BY o INOPERATIVO), pero no cambia el estado.

### 1.5.2 Captura

- Cada cambio **se guarda solo**, equipo por equipo, para que dos personas puedan capturar a la vez sin pisarse.
- Horas: número ≥ 0, acepta coma decimal, se redondea a 2 decimales.
- Límites de texto: motivo 300, ubicación 80, observaciones 1000 caracteres.
- Editar la ubicación aquí **no** modifica el maestro.
- "Equipos nuevos" agrega los activos que faltan. **No quita** los que se desactivaron después de crear el borrador.

### 1.5.3 Cierre

Antes de cerrar se valida:

| Regla | Mensaje |
|---|---|
| Debe haber equipos | El reporte no tiene equipos. |
| Sin códigos repetidos | Código repetido en el reporte |
| Estado válido | Estado no válido |
| Parado sin motivo | Falta el motivo |
| Parado sin horas | Faltan las horas inoperativas |
| Horas negativas | Las horas inoperativas no pueden ser negativas |
| Disponible con horas | Un equipo X debe tener 0 horas inoperativas |

Al cerrar:

- Se registra quién cerró y cuándo, y se guarda el resumen de indicadores.
- Se quita la marca "nuevo".
- El reporte ya no se puede editar.
- Requiere conexión a internet.

### 1.5.4 V°B° (visto bueno con firma)

- Es **opcional**: se puede cerrar con el cajetín en blanco.
- Solo aparecen usuarios activos con rol supervisor (jefes primero). Quien no tiene firma registrada sale deshabilitado.
- Si quien cierra es supervisor y tiene firma, viene preseleccionado.
- Si se usa la firma de **otra persona**, hay que marcar la confirmación de autorización. El PDF indica quién la insertó.
- La firma, el nombre y la fecha quedan copiados dentro del reporte.

### 1.5.5 Reapertura y auditoría

- Solo jefe o planner, con **motivo obligatorio** y conexión.
- No se puede reabrir un día importado "solo resumen".
- Se guarda una copia de cómo estaba y **se borra el V°B°**.
- Se registra un evento `REAPERTURA` (quién, cuándo, motivo, quién lo había cerrado y resumen anterior).
- Al volver a cerrar se registra `RECIERRE` con las diferencias equipo por equipo (nuevo, retirado o cambio de estado, horas, motivo o ubicación).
- La auditoría solo se agrega: no se edita ni se borra.

## 1.6 Indicadores

| Indicador | Cálculo |
|---|---|
| Total | equipos del reporte |
| Disponibilidad % | (Operativos + Stand by) ÷ Total × 100, con 1 decimal |
| Horas inoperativas | suma de horas de INOPERATIVO y CON PARO |
| Disponibilidad promedio | promedio simple de la disponibilidad diaria del rango |
| Disponibilidad mínima | el peor día del rango |
| Inoperativos promedio | promedio de equipos en INOPERATIVO por día (no incluye CON PARO) |
| Días inoperativo (por equipo) | días en INOPERATIVO o CON PARO |
| Motivos frecuentes | agrupa sin distinguir mayúsculas, tildes ni signos |

Pantalla, PDF y Excel usan las mismas funciones de cálculo.

## 1.7 Categorías

La categoría sale del **tipo de equipo** del maestro:

| Categoría | Tipos asignados por defecto |
|---|---|
| Excavadoras | Excavadora |
| Cargadores frontales | Cargador Frontal |
| Tractores | Tractor, Tractor de Oruga |
| Volquetes | Volquete |
| Cisternas de agua | Cisterna de Agua |
| Transporte de personal | Camioneta, Minibús, Micro Bus |
| Transporte de equipos | Tracto-Cama Baja, Carreta-Cama baja |
| Zarandas | Zaranda, Zaranda Móvil |
| Generación de energía | Grupo Electrógeno, Generador |
| Iluminación | Torre de iluminación, Luminaria |
| Equipos auxiliares | Motoniveladora, Rodillo, Telehandler, Motobomba, Camión Minero y **todo tipo no reconocido** |

Desde Configuración se puede cambiar nombre, color y orden, crear categorías y reasignar tipos. Cada reporte conserva las categorías que tenía al crearse.

## 1.8 Importaciones

Solo `.xlsx` / `.xlsm` de hasta 10 MB. Las macros no se ejecutan. Siempre hay vista previa antes de importar.

**Lista de equipos** (hoja "Equipos"):

- Requiere las columnas FLOTA y CÓDIGO INTERNO.
- Si el código existe, actualiza (solo con celdas que traen dato); si no, crea. No borra equipos.
- Una segunda columna "ESTADO" se interpreta como CLASE.
- Rechaza filas sin código, duplicadas, o nuevas sin flota.

**Días anteriores** (hojas "Registro" e "Historial"):

- `Registro` = un día con detalle. Si está completo entra CERRADO; si faltan datos, entra BORRADOR.
- `Historial` = solo totales. Los estados deben sumar el total. Queda marcado "solo resumen".
- No importa fechas futuras ni pisa reportes existentes (excepto reemplazar un "solo resumen" por su detalle).

## 1.9 Datos y seguridad

| Colección | Contenido | Quién escribe (reglas de la base) |
|---|---|---|
| `fleet` | maestro de equipos | planner crea y borra |
| `es_reportes/{AAAA-MM-DD}` | un documento por día, con sus equipos | personal activo captura; supervisor cierra; jefe reabre; planner elimina borradores |
| `es_config/general` | empresa, unidad, logo, categorías, mapeo | supervisor, jefe, planner |
| `es_auditoria` | reaperturas y recierres | solo se agrega |

La pantalla carga los últimos 120 reportes; "Cargar más antiguos" amplía la lista.

## 1.10 Puntos a tener en cuenta

1. **Un borrador sin cerrar no se arrastra.** El día siguiente copia el último cerrado; si no hay ninguno, todos entran OPERATIVO.
2. **Las horas de los parados se heredan** del día anterior y pasan la validación aunque nadie las revise.
3. **La validación de motivo y horas es solo de la app.** Las reglas de la base no la repiten.
4. **Ocultar el módulo a un perfil es solo visual.** Las reglas siguen permitiendo a todo el personal activo leer y capturar.
5. **El logo no se congela** por reporte: un PDF antiguo sale con el logo actual. Empresa, unidad y categorías sí se conservan.
6. **El planner no puede firmar el V°B°**, porque la lista solo incluye supervisores.

---

# PARTE 2 · Diseño

## 2.1 Base visual

- Tema claro y oscuro (botón 🌙 arriba).
- Acento **ámbar**: pestaña activa y acción principal. **Verde**: cerrar día. **Rojo**: eliminar y errores. **Gris**: secundarios.
- Tarjetas con borde fino y esquinas redondeadas; botones de mínimo 44 px de alto; iconos emoji.
- Etiqueta `BORRADOR` en ámbar, `CERRADO` en verde.

## 2.2 Estructura general

```
📋 Estatus de equipos
   Empresa · Unidad
[📋 Reporte] [📈 Historial] [🚜 Por equipo] [⚖️ Comparar] [⚙️ Configuración]
──────────────────────────────────────────────
contenido de la pestaña
```

Las pestañas tienen scroll horizontal en pantallas angostas.

## 2.3 Pestaña Reporte · inicio

**Tarjeta "Nuevo reporte del día"**
- Campo fecha (máximo hoy) + botón ámbar `➕ Nuevo reporte del día`.
- Botón `Abrir el de hoy` si ya existe.
- Texto de ayuda sobre la copia del último cierre.

**Tarjeta "Últimos reportes"** (10): fecha en negrita, etiqueta de estado, "N equipos · % disp." Toda la fila es clicable. Los "solo resumen" llevan al Historial.

## 2.4 Reporte abierto

### Barra de acciones

| Botón | Cuándo se ve |
|---|---|
| `‹` volver, fecha y etiqueta | siempre |
| `✏️ Captura` / `👁️ Vista previa` | borrador |
| `🔄 Equipos nuevos` | borrador |
| `📄 PDF` / `📊 Excel` | siempre (con detalle) |
| `🔒 Cerrar día y guardar en historial` (verde) | borrador y con permiso |
| `↩️ Reabrir` | cerrado y con permiso |
| `🗑️` (rojo suave) | borrador nunca reabierto, planner |

Debajo va una línea de contexto: "Copiado del cierre del …" o "Primer reporte · los cambios se guardan solos". Si está cerrado: quién cerró, cuándo y el V°B°.

### Cinco indicadores

```
┌ TOTAL ┐ ┌ OPERATIVOS ┐ ┌ INOPERATIVOS ┐ ┌ CON PARO ┐ ┌ STAND BY ┐
   65          62              2              0             1
  100%        95.4%           3.1%           0.0%          1.5%
        Disponibilidad 96.9% · Horas inoperativas 0.0 h
```

Número grande en blanco sobre bloque de color; etiqueta y porcentaje debajo. Se actualizan al instante.

### Filtros (solo en Captura)

| Filtro | Tipo | Detalle |
|---|---|---|
| Buscar código… | texto | filtra al escribir; ignora guiones y mayúsculas |
| Categorías | lista | solo las presentes en el reporte |
| Estados | lista | los 4 estados + `⚠️ Con datos faltantes` |

Se combinan entre sí y se limpian al abrir otro reporte. Sin resultados: "Ningún equipo coincide con el filtro."

### Modo Captura

Grupos por categoría con banda de color, nombre y cantidad. Cada equipo es una fila:

```
EX-IF-01  Excavadora
[OPERATIVO] [STAND BY] [INOPERATIVO] [CON PARO]
[Motivo..................................] [Hrs]
[Ubicación]
```

- **Estados:** 4 botones de un toque; el activo se rellena con su color.
- **Hrs:** numérico (paso 0.5), deshabilitado si el equipo está disponible; muestra `Hrs *` si es obligatorio.
- **Motivo:** siempre editable; dice "(obligatorio)" si está parado.
- **Fila incompleta:** barra roja a la izquierda y fondo rojizo.
- Marcas bajo el código: "· nuevo" y "💡 sugerido: …".
- En pantallas de 1100 px o más todo va en una sola línea.

### Modo Vista previa (y reporte cerrado)

1. **Estado por categoría:** barras horizontales apiladas por color, con el número dentro.
2. **Tarjetas por categoría:** banda de color con resumen ("11 op. · 1 stand by · 1 inop.") y tabla *Equipo, Código, Estado (píldora), Hrs inop., Motivo, Ubicación*. Dos columnas desde 1200 px.

No tiene filtros.

### Pie del reporte

- **Observaciones del día:** área de texto en borrador; texto fijo si está cerrado.
- **🧾 Auditoría:** acción, persona, fecha-hora, motivo y cambios.

## 2.5 Modales

### Comportamiento común

- Ventana centrada con fondo oscurecido y scroll interno (alto máximo 92% de la pantalla).
- En celular (menos de 640 px) sale **desde abajo** a todo el ancho.
- Clic fuera: se cierra. Si ya se escribió o marcó algo, pregunta **"¿Salir sin guardar?"** con `Descartar` (rojo) y `Seguir editando` (ámbar).

### M1 · 🔒 Cerrar el {fecha}

Se abre solo si no hay errores.

- Resumen: total, operativos, stand by, inoperativos, con paro, disponibilidad y aviso de que no se podrá editar.
- Lista **V°B° Supervisor / Jefe de área**; primera opción "Sin firma digital (cajetín en blanco)".
- Al elegir persona: vista de su firma sobre fondo blanco, nombre y fecha.
- Si es otra persona: casilla obligatoria de autorización. Sin marcarla sale un error en rojo.
- Nota de dónde se registra la firma.
- Botones: `Cancelar` · `Cerrar día` (verde).

### M2 · No se puede cerrar

- Título rojo "N dato(s) por corregir".
- Lista: **código** (ámbar) + qué falta.
- Botones: `Cerrar` · `Ver solo los que faltan` (va a Captura con el filtro de datos faltantes).

### M3 · ↩️ Reabrir el {fecha}

- Aviso de que queda en auditoría con tu nombre.
- Campo **Motivo *** (obligatorio, 500 caracteres).
- Botones: `Cancelar` · `Reabrir` (ámbar).

### M4 · Confirmaciones

| Mensaje | Botones |
|---|---|
| Ya existe un reporte para el {fecha}. ¿Abrir el existente? | Cancelar · Abrir |
| ¿Eliminar el borrador del {fecha}? | Cancelar · Eliminar (rojo) |

### M5 · Avisos (botón "Entendido")

Fecha futura, maestro vacío, horas no válidas, error al guardar, sin cierres para exportar, resultado de una importación.

### M6 · 📄 PDF listo

Nombre del archivo y botones apilados: `⬇️ Descargar PDF`, `🔍 Visualizar en una pestaña nueva`, `📲 Compartir (WhatsApp, correo…)`, `Cerrar`.

### M7 · 📊 Excel listo

Nombre del archivo, `⬇️ Descargar` y `Cerrar`.

### M8 · 📥 Importar días anteriores

1. Explicación y selector de archivo.
2. Vista previa: **fecha de la hoja Registro** (editable), cantidad de equipos y de días, aviso si entrará como borrador, fechas omitidas y errores por fila (hasta 15 y "… y N más").
3. `Importar` deshabilitado hasta que haya algo válido.

### M9 · 📥 Importar lista de equipos

1. Selector de archivo.
2. Resumen: nuevos, a actualizar, errores (rojo) y avisos (ámbar).
3. Tabla con scroll: *Código, Flota, Marca y modelo, Clase, Ubicación*.
4. `Cancelar` · `Importar`.

### Avisos flotantes

Mensaje verde arriba al centro, unos 2.6 s: "Borrador creado…", "Día cerrado y guardado en el historial", "Reporte reabierto", "N equipo(s) agregado(s) como OPERATIVO".

## 2.6 Pestaña Historial

- **Filtros:** `Desde` y `Hasta`; `Cargar más antiguos` cuando se llega al límite.
- **Botones:** `📊 Exportar historial` y `📥 Importar días anteriores` (jefe/planner).
- **4 tarjetas:** días registrados, disponibilidad promedio (con mínima), horas inoperativas, inoperativos por día. Dos columnas en celular, cuatro desde 900 px.
- **Gráfico de línea** verde de disponibilidad (últimos 30 cierres). Cada punto muestra detalle y abre el día.
- **Tabla** (más reciente primero): Fecha (enlace), Total, Operat., Stand by, Inop., Con paro, Hrs, % Disp., Observaciones, Cerró, botón PDF o "solo resumen".

## 2.7 Pestaña Por equipo

- **Filtros:** `Desde`, `Hasta` (compartidos con Historial) y lista de códigos.
- **4 tarjetas:** días registrados, días inoperativo, horas inoperativas, días en stand by.
- **Línea de tiempo:** un bloque de color por día; muestra el motivo al pasar el cursor y abre ese reporte.
- **Motivos más frecuentes** (10), con formato "3× motivo".
- **Tabla:** Fecha, Estado, Hrs, Motivo, Ubicación.
- Vacío: "Todavía no hay días cerrados con detalle."

## 2.8 Pestaña Comparar

- Dos listas de fechas (**A vs B**); por defecto los dos últimos cierres.
- Tabla de indicadores: valor A, valor B y diferencia con signo.
- Tabla "N equipo(s) con cambios": código, cómo estaba y cómo quedó.
- Requiere al menos dos días cerrados con detalle.

## 2.9 Pestaña Configuración

Todo se guarda al cambiar el campo; no hay botón Guardar.

1. **Encabezado del reporte:** Empresa, Unidad minera (60 caracteres), vista del logo, subir PNG/JPG/WEBP y "Usar el predeterminado".
2. **Categorías:** tabla Orden, Nombre, Color (selector) y `+ Categoría`. No hay botón para eliminar.
3. **Tipo de equipo → categoría:** una lista desplegable por tipo.
4. **Maestro de equipos:** total y activos, e `📥 Importar lista de equipos` (planner).

Para excluir un equipo: apartado **Equipos** → su formulario → desmarcar "Estatus de equipos".

## 2.10 Diseño del PDF (A4 vertical)

1. Cabecera azul marino con logo, "REPORTE DIARIO · ESTATUS DE EQUIPOS", empresa, unidad y fecha. Marca "BORRADOR (sin cerrar)" si aplica.
2. Franja ámbar.
3. Resumen de flota: 5 indicadores, disponibilidad y horas.
4. Barras apiladas por categoría con leyenda.
5. Detalle en **2 columnas** de tarjetas; una categoría solo se parte si no cabe en una página.
6. Observaciones, barra de resumen total y alerta roja si hay inoperativos.
7. Cajetín V°B° con firma, nombre y fecha.
8. Pie: quién cerró y número de página.

## 2.11 Diseño del Excel

| Archivo | Hojas |
|---|---|
| Del día | **Registro** (encabezados fijos y autofiltro) y **Resumen** (indicadores y tabla por categoría) |
| Historial | **Historial**: 5 indicadores arriba y una fila por día, con % de disponibilidad por categoría |

Sin macros ni fórmulas.
