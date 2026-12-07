# Plan: Importar equipos con categorías y ubicaciones nuevas

Pedido del usuario (2026-12-06). Hoy la importación exige que la categoría y la ubicación ya existan en
Catálogos: si en una fila escriben una nueva, sale «no existe o está inactiva».

## Decisiones del usuario

1. Plantilla en 4 hojas: **Instrucciones**, **Categorías**, **Ubicaciones**, **Equipos**.
2. Categorías y Ubicaciones: las guardadas salen **bloqueadas**; debajo, filas libres para agregar nuevas.
   - Categoría nueva: **NOMBRE** + **SE MIDE EN** (Horas / Kilómetros).
   - Ubicación nueva: **NOMBRE** + **TIPO** (Sede / Frente / Lugar).
3. En Equipos, CATEGORIA y UBICACION se eligen con **lista desplegable** (solo lo de las hojas 2 y 3).
4. Mismo nombre sin importar mayúsculas ni tildes = la misma: **se usa la guardada de su empresa** (nunca de
   otra). Lo nuevo se guarda con **la primera letra en mayúscula y el resto en minúscula**.
5. Las categorías y ubicaciones nuevas **se guardan aunque ningún equipo las use**.
6. Equipo con código que ya existe: **se actualiza** (como hoy).
7. La ubicación del equipo sigue siendo **opcional**.
8. Empresa y autor salen de la sesión: `mi_empresa_id()` y los triggers `catalogo_auditar` /
   `persona_auditar` (`creado_por`, `creado_por_persona`). Nada de eso viene del Excel.

## Cómo

### Plantilla (`plantillaImportacion` + `crearXlsx`)
- `crearXlsx` gana tres opciones por hoja (sin dependencias nuevas):
  - `bloqueo`: `<sheetProtection>` con las filas guardadas bloqueadas y las columnas libres desbloqueadas
    (estilo `locked=0` por columna, estilo bloqueado en las celdas existentes);
  - `listas`: `<dataValidation type="list">` (desplegables; inline como `"Horas,Kilómetros"` o rango de otra
    hoja como `'Categorías'!$A$2:$A$600`);
  - `anchos` (ya existe).
- Hoja Equipos: desplegables de CATEGORIA/UBICACION apuntando a las hojas 2 y 3 (incluye las filas nuevas
  que escriban), y de ESTADO.

### Lectura (`excel-lector.ts`)
- Lee las hojas **por nombre** (`Equipos`, `Categorías`, `Ubicaciones`). Si no hay «Equipos», la primera hoja
  (plantillas viejas). Si borraron Categorías/Ubicaciones, no hay nuevas. Mismos controles de zip/tamaño.

### Dominio (`importacion.ts`)
- `formatoNombre(t)`: espacios colapsados + «Primera mayúscula, resto minúscula».
- `leerNuevas(filas)`: categorías {nombre, medidor} y ubicaciones {nombre, tipo} nuevas; ignora las que ya
  existen (claveNombre) y las repetidas en la hoja; valida tipo/medidor y largo (≤ 80, sin caracteres de control).
- Cada fila de equipo lleva el **nombre** de categoría/ubicación (no el id). Si el nombre no está ni guardado
  ni en las nuevas → error de esa fila (respaldo del desplegable: se puede pegar texto). Una guardada
  **inactiva** → error «está desactivada; actívala en Catálogos y Cargos» (como hoy; no se debilita).
- Límites: 1000 equipos (como hoy), 200 categorías nuevas, 200 ubicaciones nuevas.

### Base (un solo viaje)
- Función nueva `importar_flota(p_datos jsonb)` (security invoker, solo PLANIFICADOR, `search_path ''`):
  1. crea las categorías nuevas y luego las ubicaciones nuevas (cada una en su bloque: si otra persona la
     creó a la vez, se usa esa);
  2. por cada fila: resuelve categoría y ubicación por nombre en **su empresa** → crea o actualiza el equipo
     → lectura de horómetro si cambió (lo mismo que hoy). Cada fila en su bloque: un error no corta las demás.
  3. devuelve por fila CREADO / ACTUALIZADO / error, y los nombres creados.
- Luego `drop function importar_equipos(jsonb)` (deja de usarse): **SQL destructivo → se muestra con su
  estudio de impacto y se ejecuta solo con OK**. Guardado en `tests/integration/importar-flota.sql`.
- `database.types.ts` a mano.

### Interfaz (`modal-importar.tsx`)
- Resumen: creados / actualizados / con error + «Categorías nuevas: …» y «Ubicaciones nuevas: …».
- Invalida `["equipos"]` y `["catalogos"]`.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Pegar texto salta el desplegable | El servidor vuelve a validar cada nombre |
| «Mina Toquepala» queda «Mina toquepala» (regla 4) | Es la regla pedida; se puede corregir en Catálogos y Cargos |
| Ubicación con el mismo nombre en dos tipos ya guardada | Se usa la activa (como «Otra…»); la nueva con ese nombre no se crea |
| Excel viejo (hoja Equipos primero, sin hojas nuevas) | Se sigue leyendo: sin nuevas, como hoy |
| El bloqueo de hoja de Excel se puede quitar | El servidor nunca confía en esas hojas para lo guardado: solo toma filas nuevas y las valida |

## Verificación
Unit (formatoNombre, leerNuevas, nombres desconocidos/inactivos, límites) → SQL probado con rollback →
e2e: descargar plantilla, agregar categoría/ubicación nueva + equipo que las usa, importar, verlas en la
tabla y en Catálogos → medir (≤ 1 s para ~50 filas).
