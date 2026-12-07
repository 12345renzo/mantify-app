# Requerimientos de rendimiento: cómo aplicar los 3 módulos a una pantalla

Receta para llevar **cualquier módulo** a: acceso-rls → cache-cliente → tablas-compartidas. Se escribió con lo
que ya se hizo y midió en Equipos (piloto), Catálogos y Cargos, Personal y cuentas, Empresas y Registro de
intervenciones. Léela entera antes de tocar un módulo; no hace falta leer los `spec/SPEC-*.md` (son el historial).

Reglas que mandan sobre este documento (`REQUISITOS.md`): **no se quita ni se debilita ninguna validación, permiso,
RLS ni mensaje de error; el diseño visual no cambia; máximo 1 s por pantalla y por acción** (si no se llega, se dice
el número medido y qué lo impide). SQL destructivo: mostrarlo y esperar el OK del usuario.

## 0. Antes de empezar

1. Elige el módulo (pregunta al usuario si no lo dijo) y mide cómo está hoy: viajes en serie y ms con la app
   compilada (`next build && next start -p 3100`, Playwright en Firefox).
2. Escribe `tasks/plan-modulo-<x>.md` y `tasks/todo-modulo-<x>.md` (modelo: `tasks/*-modulo-personal.md`).
3. Haz una lista de **lo que la pantalla hace hoy** (filtros, botones, vistas, acciones) y no pierdas ninguna.
4. El usuario hace los commits; tú no.

## 1. acceso-rls: el permiso y los datos van a la vez

**Idea:** un viaje a Supabase cuesta ≈ 0,37 s. Pedir el acceso y *después* los datos son 2 viajes; en paralelo es 1.
Es seguro porque la base ya niega los datos si la sesión no es vigente (RLS usa `mi_empresa_id()` / `mi_rol()` /
`es_superadmin()`, que consultan `mi_acceso()`), y el código descarta lo leído si el permiso falla.

**Base (ya hecho para todas las tablas; solo revisa lo nuevo):**
- Tabla nueva con `empresa_id`: RLS activa, políticas `to authenticated` usando `(select public.mi_empresa_id())`,
  y agregada a `_tablas_respaldo`. Sin acceso directo: política `restrictive using (false)`.
- Función nueva: `security definer`, `set search_path to ''`, permisos revisados **dentro**.
- Escritura que toca varias tablas: una RPC PL/pgSQL (todo o nada); la app no hace varios inserts. Auth + base
  no pueden ir en una transacción: usa orden seguro o compensación.

**Código:**
- `leerConPermiso(actor | Promise<actor>, acción, recurso, lectura)` en
  `src/modules/identidad/application/acceso.ts`: lanza `lectura` (promesa **sin await**) mientras revisa el permiso y
  solo la devuelve si pasa. La empresa se lee por RLS (`empresa(null)`), no de un viaje aparte.
- Cada caso de uso de lectura lo usa (modelos: `listarEquiposPagina`, `listarIntervenciones`,
  `contexto()` en `intervenciones/application/casos-uso.ts`).
- La página pide acceso y datos juntos:
  ```ts
  const acceso = exigirAccesoEnPagina({ accion: "leer", recurso: "equipos" });
  const [actor, r] = await Promise.all([
    acceso,
    reposX().then((repos) => listarXPagina(acceso, consulta, repos)),
  ]);
  ```
  Los componentes hijos llaman `await exigirAccesoEnPagina()` sin argumentos: está en caché, no es otro viaje.
- Lo secundario (botones con formularios, opciones de listas) va en su propio `<Suspense>` para que la lista salga
  primero; no esperes lo que la pantalla no muestra todavía.
- Si usas «hoy» (`hoyEn`, `new Date()`) antes de leer algo del pedido: `await connection()` (de `next/server`)
  justo antes, o Next falla con *Blocking Route*.

**Presupuesto:** página ≤ 3 viajes en serie; acción ≤ 4 (+ los de la página que repinta). Tras esta fase la mayoría
queda en 1.

## 2. cache-cliente: React Query para lecturas, la página ya viene hidratada

**Idea:** la primera carga viene lista del servidor; cambiar un filtro o volver a una pantalla pide solo un GET (o sale
de la caché), y guardar invalida lo afectado sin repintar toda la página (`refresh()` esperaba hasta 2,8 s).

Piezas compartidas ya existentes: `src/shared/query/` (`QueryProvider`, `cacheServidor()`, `<Hidratar>`,
`leerJson`), `src/app/api/responder.ts` (`responderJson`), `valor()` de `shared/kernel/result.ts`.

**Pasos:**
1. **Contrato de llaves** `src/modules/<x>/ui/<x>-cache.ts` (sin imports de servidor; lo usan servidor y navegador):
   ```ts
   export const xCache = {
     todo: ["x"] as const, // lo que se invalida tras escribir
     lista: (consulta: ConsultaX) =>
       queryOptions({
         queryKey: ["x", "lista", consulta] as const,
         queryFn: () => leerJson<ListaX>(`/api/x?${new URLSearchParams(consultaXAParams(consulta))}`),
         placeholderData: keepPreviousData, // la anterior se ve atenuada mientras llega la nueva
       }),
   };
   ```
2. **GET** `src/app/api/<x>/route.ts`: mismo Zod, mismo caso de uso y mismo permiso que la página.
   ```ts
   export async function GET(req: Request) {
     const consulta = leerConsultaX(new URL(req.url).searchParams);
     return responderJson(await listarXPagina(obtenerActor(), consulta, await reposX()));
   }
   ```
   Si falla el permiso responde **solo el código HTTP, sin cuerpo** (`private, no-store`). Ruta dinámica con
   error de tipo `RouteContext`: `npx next typegen`.
3. **Página (servidor):** `const cache = cacheServidor(); cache.setQueryData(xCache.lista(consulta).queryKey, valor(r));`
   y `<Hidratar cache={cache}><ListaX inicial={consulta} /></Hidratar>` **dentro de `<Suspense>`** (con
   `cacheComponents`, `dehydrate` lee la hora). Lo secundario: `void cache.prefetchQuery({...xCache.opciones(),
   queryFn})` sin `await` (llega por streaming) y su botón con `fallback`.
4. **Cliente:** `const r = useQuery(xCache.lista(consulta)); if (r.isError && !r.data) throw r.error;`
   `cargando = r.isPlaceholderData`.
5. **Escrituras:**
   - Las server actions **no** llaman `refresh()`/`redirect()`: devuelven `{ exito: "…", aviso: true }`.
   - Formularios: `useFormulario({ accion, onListo, invalidar: INVALIDA_X, validar })`. Botones sin formulario
     (activar, dar de baja): `useAccionModal(accion, onListo, refrescar, invalidar)`.
   - `INVALIDA_X` incluye los módulos que leen lo mismo (p. ej. un catálogo invalida `["catalogos"]`, `["equipos"]`
     y `["personal"]`; una empresa invalida `["empresas"]` y `["personal"]`).
   - Pantallas que siguen repintando desde el servidor (detalle, OT) conservan `refrescar` como hoy.
6. **Seguridad de la caché:** una caché por render en el servidor (nunca compartida); el login la limpia en el
   navegador; no pongas datos de otra empresa en una llave; las lecturas **nunca** van por server action.

## 3. tablas-compartidas: búsqueda, filtros, orden y página en la base

**Idea:** cada vista pide solo su página (10 filas, `POR_PAGINA_TABLA`) y el total, y la tabla es una sola para toda
la app (`TablaDatos`, TanStack Table en modo manual).

1. **Consulta con Zod** en `<x>/application/esquemas.ts` (modelo: `consultaEquiposSchema`): cada campo con
   `.catch(valorPorDefecto)` (un valor raro en la URL nunca es un error); `q` con `sanearBusqueda`; `pagina`
   `z.coerce.number().int().min(1)`; `orden`/`dir` con lista cerrada. Exporta `consultaXAParams` (a la URL **solo
   lo que no es el valor por defecto**), `leerConsultaX` (con `valoresUrl`) y `CLAVES_CONSULTA_X`.
   Dos tablas en una página: prefijo en las claves de la URL (Personal usa `c…` y `p…`).
2. **Repositorio `pagina(consulta)`: una sola consulta** con `select(…, { count: "exact" })` + filtros + `order` +
   `range`, envuelta en `paginaSegura` (`src/shared/supabase/pagina.ts`: una página más allá del final sirve la
   última). Texto del usuario dentro de `or()` de PostgREST: siempre `sanearBusqueda` antes.
   Ordenar o filtrar por una columna de **otra tabla** necesita una vista (modelo: `v_empresas_estado`): SQL con OK.
3. **Caso de uso** `listarXPagina(actor, consulta, repos)` con `leerConPermiso` → `Pagina<T>` (`{ filas, total, pagina }`).
4. **UI** (modelos: `equipos/lista-equipos.tsx`, `empresas/lista-empresas.tsx`):
   ```tsx
   const { consulta, cambiar, cambiarLuego } = useConsultaUrl(inicial, consultaXAParams, leer, CLAVES_CONSULTA_X);
   const r = useQuery(xCache.lista(consulta));
   const tabla = useTablaManual({ columnas, filas: r.data?.filas ?? SIN_FILAS, orden: consulta.orden,
                                  dir: consulta.dir, alOrdenar: (orden, dir) => cambiar({ orden, dir }) });
   <Buscador etiqueta="…" inicial={consulta.q} alEscribir={(q) => cambiarLuego({ q })} />   // 300 ms
   <Selector … alElegir={(v) => cambiar({ estado: v || undefined })} />  // o <PestanasFiltro …>
   <TablaDatos tabla={tabla} tarjeta={(fila) => …} vacio="…" cargando={r.isPlaceholderData}
               textoCarga="Cargando equipos…" pagina={…} total={…} alCambiarPagina={(pagina) => cambiar({ pagina })}
               anchoMinimo="min-w-[52rem]" aLaDerecha={["horometro"]} />
   ```
   - `cambiar` vuelve a la página 1; para paginar pasa `pagina`. La URL se actualiza sola (enlace compartible) y
     `useConsultaUrl` solo toca **sus** claves.
   - Columnas a nivel de módulo (`columnasDe<T>()`); si dependen de datos, `useMemo`.
   - Móvil: una tarjeta por fila y un selector «Ordenar por» (ya lo trae `TablaDatos`). Mientras llega la página
     nueva sale la píldora «Cargando …» (el diseño único; no inventes otro). El estado «Todavía no hay …» solo
     si `!filtrado && total === 0 && !r.isPlaceholderData`.
   - Filtros = botones o `<select>` con `defaultValue` + `onChange` (nunca `value`, REQUISITOS 4.5); ya no son enlaces.
5. **Variante cuando la pantalla necesita agregados del mismo conjunto** (resumen del mes, tira de 7 días, paradas
   abiertas: Registro de intervenciones): el caso de uso lee el rango (último año) en **1 viaje junto con el permiso**,
   filtra, pagina y resume en la app, y devuelve todo en una sola respuesta. Marca el límite con
   `// shortcut: trae el año entero (≈ N filas); si pasa de unos miles al año, paginar en la base`.
   Los modales de acciones sobre una fila (V°B°…) usan `refrescar={false}` en la lista: se actualiza al invalidar.

## 4. Pruebas y medición

- **Unit (vitest):** el esquema (valores raros → defaults, ida y vuelta por la URL), el caso de uso (sin sesión o sin
  permiso no devuelve datos aunque la lectura ya salió), el filtro de búsqueda saneado, el GET (401/403/404 sin cuerpo).
- **e2e Firefox** (`tests/e2e/<x>*.spec.ts`; modelos: `equipos.spec.ts`, `empresas.spec.ts`,
  `intervenciones-filtros.spec.ts`): filtrar/buscar/paginar/ordenar → **ninguna petición RSC a la ruta** y N GET a
  `/api/<x>` (cuenta solo las RSC con `pathname` exacto: los prefetch de enlaces no cuentan); la URL abierta en otra
  pestaña muestra lo mismo; 375 px sin desborde (`scrollWidth`).
- **Medición:** app compilada, Firefox, promedio de 3 tras calentar. Una acción termina cuando **se cierra el modal y
  sale el aviso** (la recarga por detrás no cuenta). Playwright suma ≈ 0,35 s de sondeo: para ms reales usa
  timestamps dentro de la página.
- **Siempre:** `npx tsc --noEmit`, `npx eslint <carpetas tocadas>`, `npx vitest run`, `npx next build`.
- Las claves E2E las tiene el usuario (no leas `.env`): dale el comando de Playwright para que lo corra él.
- Para parar el servidor en el puerto 3100 mata por PID (`ss -ltnp | grep 3100`); `pkill -f "next start…"` en el
  mismo comando mata tu propia shell.
- WebKit/Safari no corre en esta máquina: dilo al cerrar cambios con `<select>` o modales.

## 5. Trampas conocidas

| Síntoma | Causa y arreglo |
|---|---|
| Ids duplicados, el test encuentra 2 filas | Con `cacheComponents` la ruta anterior queda montada y oculta. Ids con `useId`; en tests `tbody tr:visible` |
| *Blocking Route … `new Date()`* | `hoyEn`/`new Date()` antes de leer datos del pedido → `await connection()` antes |
| El modal tarda en cerrarse tras guardar | `invalidateQueries` dentro de la action hace esperar los GET. Ya va en `setTimeout` en `useAccionModal`; no lo muevas |
| Pantalla en blanco o «Sin datos» al cambiar filtro | Falta `placeholderData: keepPreviousData` o se usa `isLoading` en vez de `isPlaceholderData` |
| La búsqueda pierde `@` o `.` | `sanearBusqueda` (`shared/kernel/pagina.ts`) deja letras, números, espacio y `. _ / - @` |
| Error de tipo `RouteContext` en una ruta nueva | `npx next typegen` |
| Un `<select>` no deja elegir en iPhone | Está con `value`, o dentro de un modal con `backdrop-blur`. REQUISITOS 4.5 |
| Dos tablas en la misma página se pisan la URL | Prefijo distinto en cada `CLAVES_CONSULTA_*` y `useId` en los controles |
| `useActionState` nuevo pierde lo elegido tras un error | Usa `useFormulario` (react-hook-form + el mismo Zod del servidor) |
| MCP de Supabase y `delete` | Se cancela solo; pide al usuario que lo corra. `begin … rollback` en la misma llamada deshace también el DDL anterior: aplica en una llamada y prueba en otra |

## 6. Qué NO hacer

- No leer con server actions (van en fila, una a la vez por pestaña).
- No cambiar el diseño, textos ni permisos «de paso»; no quitar validaciones por tenerlas en el navegador.
- No dejar `or()` de PostgREST con texto del usuario sin sanear.
- No traer toda la tabla al navegador cuando puede paginarse en la base (sin un `shortcut:` explicado).
- No hacer commits ni `drop`/`delete` sin el OK del usuario; nunca `cascade`.

## 7. Estado por módulo (2026-12-07)

| Módulo | Estado | Carga | Filtros |
|---|---|---|---|
| Equipos (piloto) | los 3 módulos | 618 ms | 299–369 ms |
| Catálogos y Cargos | los 3 | 712 ms | 410–542 ms |
| Personal y cuentas | los 3 | 685 ms | 320–473 ms |
| Empresas | los 3 | 789 ms | 328–343 ms |
| Registro de intervenciones | los 3 (variante 5); **falta medir y correr su e2e** | — | — |
| Trabajos, Preventivos, Engrase, Neumáticos | **pendientes** (preguntar antes de empezar uno) | — | — |

Pendientes conocidos: «Editar empresa con logo» ≈ 1,2–1,7 s (la compresión y subida de la imagen dominan; la acción ya
está en 2 viajes); Safari/WebKit sin probar; el e2e de Preventivos no encuentra sus filas (la empresa de prueba acumula
16 programados y la lista no tenía buscador: lo resuelve migrarlo).

Historial detallado: `spec/SPEC-acceso-rls.md`, `spec/SPEC-cache-cliente.md`, `spec/SPEC-tablas-compartidas.md`,
`tasks/*-modulo-*.md`.
