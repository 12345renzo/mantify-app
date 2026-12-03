# Requisitos de Mantify: leer antes de escribir o cambiar código

Un solo documento con todas las reglas, separadas por tema. Valen para código nuevo **y** para cualquier
código existente que se toque: si lo que tocas no las cumple, arréglalo en el mismo cambio (salvo lo que
la sección 1 deja como está).

**Nunca a costa de requisitos**: no se quita ni se debilita ninguna validación (Zod, reglas de dominio,
permisos, RLS, triggers), ninguna funcionalidad ni ningún mensaje de error. Si una regla de aquí choca con
un requisito, gana el requisito y se avisa al usuario.

1. [Base de datos: relaciones solo por id (regla general)](#1-base-de-datos-relaciones-solo-por-id-regla-general)
2. [Cambios en la base](#2-cambios-en-la-base)
3. [Rendimiento: máximo 1 s](#3-rendimiento-máximo-1-s)
4. [Interfaz](#4-interfaz)
5. [Antes de terminar un cambio](#5-antes-de-terminar-un-cambio)

---

## 1. Base de datos: relaciones solo por id (regla general)

**Regla principal.** Toda conexión entre tablas es una llave foránea por id, y nada más. Un dato vive en
**una sola tabla**; las demás lo obtienen con un `join`.

Ejemplo: `boleta` y `detalle_boleta`.

- `detalle_boleta` tiene `boleta_id` (FK a `boleta`). Esa es la **única** conexión.
- `boleta` no copia nada de su detalle (ni ítems, ni cantidades, ni totales armados a mano) y
  `detalle_boleta` no copia nada de la boleta (ni fecha, ni cliente, ni número).
- Para ver una boleta con su detalle: `select … from boleta b join detalle_boleta d on d.boleta_id = b.id`.

Por eso:

- **Nada de columnas con el nombre de otra cosa.** Se guarda `cargo_id`, no `cargo` en texto; `persona_id`,
  no el nombre de la persona; `posicion_id`, no el código de la posición. El nombre sale con `join`.
- **Un solo camino por dato.** No tener `lugar_id` y además `lugar_texto` para lo mismo.
- **Lo nuevo va al catálogo, no a un texto suelto.** Si el usuario escribe algo que no está («Otro…»), se
  crea en su tabla y se guarda su id (como `cargo_asegurar` con los cargos).
- **Toda columna `*_id` / `*_por` que apunta a una tabla lleva su FK**, compuesta con `empresa_id` cuando la
  tabla es por empresa (`foreign key (cargo_id, empresa_id) references cargos (id, empresa_id)`).
- **Excepciones válidas** (no hay tabla a la que unir): personas o empresas externas (`responsable_externo`,
  `tercero`), texto libre propio del registro (descripción, observaciones, materiales) y columnas que
  apuntan a varias tablas a la vez (`eventos_auditoria.registro_id`), que no pueden llevar FK.
- **Lo que ya existe distinto se deja como está** (decisión del 2026-12-03): las firmas con
  `nombre_firmante`, `eventos_neumatico.posicion`, `lugar_texto`/`frente_texto`, los «otro» en texto y los
  `creado_por` sin FK de `intervencion_archivos` / `preventivo_archivos`. No se copian como modelo para
  tablas nuevas.

## 2. Cambios en la base

- **Supabase directo con SQL** (MCP `execute_sql` o el editor web), **sin migraciones** ni carpeta
  `supabase/migrations`. El SQL aplicado se guarda en `tests/integration/*.sql`.
- **Antes de borrar o cambiar una columna, tabla o función, estudiar todo lo que afecta** y mostrárselo al
  usuario **antes** de ejecutar:
  - datos: qué filas pierden información (contarlas);
  - funciones PL/pgSQL que la usan: Postgres **no** revisa su cuerpo, un `drop column` no avisa y la
    función falla recién al ejecutarse (buscar en `pg_proc.prosrc`);
  - vistas, políticas RLS, triggers e índices;
  - el respaldo (`_tablas_respaldo`): toda tabla con `empresa_id` debe estar ahí
    (`tests/integration/reportes.sql`, punto 6);
  - el código de la app, `database.types.ts` y las pruebas (unitarias, integración, e2e).
- **SQL destructivo (drop, delete, update masivo) se muestra primero y se ejecuta solo con el OK del
  usuario.** Nunca con `cascade`.
- `database.types.ts` se corrige a mano; no se regenera entero.
- Seguridad en la base: RLS por empresa, funciones `security definer` con `set search_path to ''` y permisos
  revisados dentro de la función.

## 3. Rendimiento: máximo 1 s

Toda pantalla y toda acción de Mantify debe responder en **máximo 1 s** (medido con la app compilada).

### De dónde sale la lentitud

Cada viaje a Supabase cuesta **≈ 0,37 s** con la conexión abierta (medido desde la máquina de
desarrollo en Perú; una conexión nueva, 0,7–1,9 s). El tiempo total ≈ **viajes en serie × 0,37 s**.
Los viajes en paralelo cuentan como uno.

| Presupuesto (viajes en serie) | Máximo |
|---|---|
| Página (incluye `mi_acceso`) | 3 |
| Server action (incluye `mi_acceso` y el `refresh()`/`redirect` que pinta la página) | 4 + los de la página que vuelve a pintar |
| Abrir un modal | 0 (los datos ya están) o 1 |

### Reglas

1. **Paralelo por defecto.** Lo que no depende de otra consulta va en `Promise.all`. Antes de un
   `await` en fila, pregúntate si de verdad necesita el resultado anterior.
   Patrón: `contexto(actor, acción, repos, false, cargar)` en
   `src/modules/intervenciones/application/casos-uso.ts` revisa el permiso primero y después
   carga la empresa y `cargar` a la vez.
2. **Pide solo lo que usas.** Para validar un motivo, una consulta del motivo, no las 9 de
   `opciones()`. Sin URLs firmadas (`obtener(id, false)`) si nadie las muestra.
3. **Nada de `await` en bucle** (`for … await`). Subidas y lecturas múltiples, en `Promise.all`.
4. **La página no espera lo que no muestra.** Lo secundario (botones con formularios, opciones,
   resúmenes) va en su propio `<Suspense>` para que la lista salga primero.
5. **Server actions solo para escribir.** Van **en fila, una a la vez por pestaña**: una lectura
   hecha con action espera a cualquier otra en curso. Para leer: promesa sin `await` desde el
   server component + `use()` en el cliente (ver `layout.tsx` → `cuenta/modal-ficha.tsx`), o un GET.
6. **Modales: datos listos al abrir.** Pásalos desde el servidor o precárgalos al abrir el menú
   (ver `precargarFirma` en `trabajos/modal-firma.tsx`), nunca 3 viajes después del clic.
7. **Valida primero, sube después.** Las fotos se suben cuando ya pasó toda la validación (si no,
   quedan huérfanas), pero en paralelo entre ellas.
8. **Imágenes livianas.** Las fotos pasan por `comprimirImagen` (WebP 1600 px). Un PDF con fotos
   pasa antes por `webpAJpeg` (`src/shared/exportar/imagenes-pdf.ts`).
9. **Mostrar estado mientras carga** («Cargando…», esqueleto), nunca un estado falso
   (p. ej. «Sin firma» mientras aún no se sabe).

Si no se llega a 1 s sin tocar requisitos, se dice con el número medido y qué lo impide (p. ej. la
latencia a la región de Supabase), en vez de recortar validaciones.

## 4. Interfaz

### 4.1 Siempre se ve que algo está cargando

- Cada página envuelve su contenido en `<Suspense>` con `Esqueleto` (`src/app/(app)/encabezado.tsx`)
  del tamaño de lo que va a salir y con su texto `cargando` («Cargando equipos…»). Nunca una pantalla
  en blanco ni un estado falso («Sin datos» mientras aún se carga).
- **Filtros que van al servidor** (enlaces `?param=`, chips, pestañas, paginación, búsqueda con
  `<form role="search">`): todo el bloque de filtros y resultados va dentro de `CargaFiltros`
  (`src/shared/ui/carga-filtros.tsx`) con su texto (`<CargaFiltros texto="Cargando registros…">`), y cada
  tarjeta de resultados lleva `data-resultados`. Mientras llega la página nueva sale abajo al centro
  la píldora «Cargando registros…» con el ícono girando, y los resultados se atenúan. Es el diseño
  único para todos los módulos: no inventar otro indicador. Modelo: `intervenciones/page.tsx` y
  `personal/page.tsx`. Los enlaces que no empiezan con `?` (detalle, descargas) no se tocan.
- El texto dice **qué** se carga: «Cargando equipos…», «Cargando cuentas…». Con dos listas en la misma
  página, cada bloque pone el suyo con `data-cargando="Cargando personal…"`.
- Filtros que corren en el navegador (Equipos): el cambio va en `useTransition` y, mientras se pinta,
  se muestra la misma píldora con `PildoraCarga` (ver `equipos/lista-equipos.tsx`).
- **Aviso de éxito (toast), uno solo para toda la app:** al guardar, crear, dar de baja, etc., la
  server action devuelve `{ exito: "Datos guardados.", aviso: true }` y sale el aviso de
  `src/shared/ui/avisos.tsx` (abajo a la derecha en PC, abajo a lo ancho en el celular, borde verde,
  ícono ✓, 5 s, con X para cerrarlo). Si el formulario no usa `useFormulario`, se llama a
  `avisar(r.exito)`. Nunca otro diseño ni otra posición; los errores van dentro del modal, no en el aviso.
- Botones que guardan o generan: deshabilitados y con «Guardando…» / «Generando…» mientras corren
  (`PieFormulario`, `src/shared/ui/formulario-modal.tsx`).

### 4.2 Formularios con react-hook-form (`useFormulario`)

- Todo formulario usa `useFormulario` (`src/shared/ui/use-formulario.ts`): react-hook-form que valida
  con **el mismo esquema Zod que la server action**. Ejemplos: `equipos/modales-equipo.tsx`,
  `personal/modal-persona.tsx`, `identidad/ui/formulario-cuenta.tsx`.
- `validar` lee el FormData con la misma lista de campos que el servidor (p. ej. `valoresDe` +
  `CAMPOS_PERSONA` en `identidad/application/esquemas.ts`): nunca dos validaciones distintas.
- Los errores se pintan debajo de su campo con `Campo` (`src/shared/ui/campo.tsx`, lleva
  `data-error`): al guardar, la vista baja al primer error. Campos con reglas entre sí (horómetros)
  van en `alInstante` para que el error salga mientras se escribe.
- El servidor vuelve a validar todo. No se quita ninguna validación del servidor ni de la base por
  tenerla en el navegador.
- Nada de `useActionState` + `<form action>` a mano en formularios nuevos: tras un error React
  reinicia el formulario y los `<select>` pierden lo elegido.

### 4.3 Aviso al salir de un formulario a medio llenar

- Todo `Modal` que contiene un formulario lleva `confirmarSalida` (`src/shared/ui/modal.tsx`).
- Clic fuera del modal o Esc, **con algo escrito**: pregunta «¿Salir sin guardar?» con el estilo
  del sistema (nunca `window.confirm`). Si no se escribió nada, cierra directo.
- «Cancelar» y la X cierran sin preguntar: ahí la persona ya decidió salir.
- Los modales de solo confirmación (Desactivar, Dar de baja) o de solo elegir y descargar (Excel) no lo
  necesitan.

### 4.4 Responsivo en todos los módulos

- Se revisa en celular (≈ 375 px), tablet y PC. Nada se sale de la pantalla ni obliga a hacer zoom.
- Tablas anchas: en el celular, una tarjeta por fila (`sm:hidden` / `hidden sm:table`, ver
  `equipos/lista-equipos.tsx`) o, como mínimo, la tabla dentro de `overflow-x-auto`.
- Formularios: una columna en el celular, dos desde `sm:` (`grid gap-4 sm:grid-cols-2`).
- Modales de formularios largos: `<Modal ancho>` ocupa toda la pantalla en el celular, con el pie
  de botones fijo abajo.
- Encabezados y botones de acción con `flex-wrap` para que bajen de línea en vez de cortarse.
- Áreas táctiles de al menos 44 px de alto (`min-h-11`) en botones y pestañas.

### 4.5 Compatible con Safari (iPhone y Mac)

El problema conocido: en Safari de iOS, un `<select>` dentro de un `<dialog>` se abre pero **no deja
elegir** la opción. Por eso:

- Sin `backdrop-filter` (desenfoque) en el `<dialog>` en el celular: el `Modal` solo desenfoca el
  fondo desde `sm:` (`sm:backdrop:backdrop-blur-[3px]`). No agregues `backdrop-blur` a un modal ni a
  un contenedor que tenga `<select>` adentro.
- El cierre por clic en el fondo mira **dónde empezó** el clic (`onPointerDown`): Safari entrega el
  clic de elegir una opción con el `<dialog>` como destino, y sin esto el modal se cerraba.
  Cualquier modal nuevo usa `Modal`, no un `<dialog>` propio.
- `<select>` nativos con `name` (no componentes que imitan un select) y sin `pointer-events` raros
  encima.
- `<select>` con `defaultValue` + `onChange`, **nunca `value`** en formularios: con `value`, React vuelve
  a marcar la opción en cada render y en el celular la lista abierta se traba (y luego todas las demás).
- Fechas y horas con `<input type="date">` / `datetime-local`; probar que Safari muestre su selector.
- Antes de cerrar un cambio con formularios, probarlo en Safari de iPhone (o con Playwright
  `webkit`). Firefox sigue siendo el navegador principal de pruebas.

## 5. Antes de terminar un cambio

- **Base:** ¿las relaciones nuevas son solo por id, con FK y sin columnas duplicadas (sección 1)? ¿Se
  estudió y mostró todo lo que afecta un cambio o borrado (sección 2)?
- **Rendimiento:** cuenta los viajes en serie de lo que tocaste y compáralos con el presupuesto. Si es una
  pantalla o acción importante, mídela con la app compilada (`next build && next start -p 3100` + un
  script Playwright en Firefox) y di los milisegundos.
- **Interfaz:** ¿hay esqueleto o indicador mientras carga? ¿El formulario usa `useFormulario` con el mismo
  Zod del servidor y su modal tiene `confirmarSalida`? ¿Se ve bien a 375 px? ¿Los `<select>` se pueden
  elegir en Safari?
- **Pruebas:** `npx tsc --noEmit`, `npx vitest run` y el e2e del módulo en Firefox: deben seguir pasando.
