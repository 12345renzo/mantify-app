# Spec: tablas-compartidas — V1 (piloto Equipos)

Status: implemented (2026-12-06, sin commit)

## Objective

Una sola tabla de datos para toda la app (`<TablaDatos>`, con TanStack Table) que traiga búsqueda, filtros
propios, orden y paginación hechos **en la base** (modo manual), en lugar de que cada módulo arme su tabla,
su tarjeta móvil y su paginación a mano. En V1 se aplica solo a **Equipos**; los demás módulos la adoptan
después, uno por uno, sin cambiar este contrato.

Hoy Equipos trae toda la flota al navegador (`limit(1000)`, marcado como `shortcut:`) y la filtra ahí. Con
el modo manual, cada vista pide solo su página.

## Decisiones ya tomadas (capability map, 2026-12-06)

- TanStack Table en **modo manual** (filtrar, ordenar y paginar en el servidor); modo cliente solo para
  catálogos chicos (no entra en V1).
- Los datos llegan por la caché de React Query de cache-cliente (`equiposCache`, GET `/api/equipos`).
- Piloto: Equipos. Tope de 1 s por pantalla y por acción.

## Comportamiento

| Acción del usuario | Qué pasa |
|---|---|
| Abre `/equipos?vista=…&q=…&pagina=…&orden=…` | El servidor lee esos parámetros (mismo Zod que el GET), trae **solo esa página + el total** y la hidrata en la caché |
| Cambia pestaña, filtro, orden o página | URL actualizada (se puede compartir); GET de esa página; la lista anterior queda atenuada con la píldora «Cargando equipos…» hasta que llega (mismo diseño de `CargaFiltros`) |
| Escribe en la búsqueda | Espera 300 ms sin teclear y pide; el cuadro responde al instante |
| Vuelve a una página ya vista (< 30 s) | Sale de la caché, sin viaje |
| Guarda / crea / importa | Se invalida `["equipos"]` (como hoy): todas las páginas guardadas se vuelven a pedir |
| Parámetro raro en la URL (`pagina=abc`, `orden=x`) | Cae al valor por defecto, nunca error; página mayor que el total → última |

Columnas, móvil y estados se ven igual que hoy (incluidas las 3 columnas de estado nuevas).

## Diseño

- **Dominio / aplicación (equipos):** `consultaEquiposSchema` (Zod) con `vista`, `q` (≤ 40), `pagina`,
  `orden` (`codigo` | `horometro` | `estado`, `asc`/`desc`) y los filtros propios que se aprueben (ver
  preguntas). `listarEquiposPagina(actor, consulta, repos)` → `{ filas, total }` con `leerConPermiso`
  (acceso ‖ consulta: 1 viaje).
- **Repositorio:** `pagina(consulta)` en **una consulta**: `select(…, categorias_equipo(nombre, tipo_medidor),
  ubicaciones(nombre), { count: "exact" })` + filtros + `order` + `range`. La búsqueda escapa `%`, `_`, `,`,
  `(`, `)` y comillas antes de armar el `or(...)` de PostgREST (prueba unitaria obligatoria). `listar()`
  completo se queda para el Excel de reportes.
- **GET `/api/equipos`:** valida los parámetros con el mismo schema; responde `{ filas, total }`.
- **UI compartida (`src/shared/ui/tabla/`):**
  - `TablaDatos<T>`: recibe la instancia de TanStack Table + `tarjeta(fila)` para el móvil; pinta encabezados
    con orden (`aria-sort`, botón accesible), filas, vacío, `data-resultados`, la píldora de carga y la
    paginación (la visual de `Paginacion` de hoy).
  - `useTablaUrl`: estado de la tabla ↔ URL (`ponerEnUrl`), debounce de la búsqueda, página 1 al cambiar
    filtro.
- **Equipos:** `columnas-equipos.tsx` (definición de columnas) y `lista-equipos.tsx` usando `TablaDatos`
  + `useQuery(equiposCache.lista(consulta))` con `placeholderData: keepPreviousData`.
- `paginacion.tsx` se queda para los módulos no migrados.

## Commands

```
npx tsc --noEmit
npx vitest run
npx eslint src tests
npx next build && npx next start -p 3100
node --env-file=.env node_modules/@playwright/test/cli.js test equipos --reporter=line
```

## Project Structure

```
src/shared/ui/tabla/            → TablaDatos, useTablaUrl (nuevo)
src/modules/equipos/application → consultaEquiposSchema, listarEquiposPagina
src/modules/equipos/infrastructure/equipos-repositorio.ts → pagina()
src/modules/equipos/ui/equipos-cache.ts → lista(consulta)
src/app/api/equipos/route.ts    → GET con parámetros
src/app/(app)/equipos/          → page.tsx, lista-equipos.tsx, columnas-equipos.tsx
tests/unit/tabla-*.test.ts, tests/unit/equipos.test.ts, tests/e2e/equipos.spec.ts
```

## Testing Strategy

- Unit: schema (valores raros → defaults), escape de la búsqueda, `listarEquiposPagina` sin permiso no
  devuelve datos, GET 400/401/403, `useTablaUrl` (URL ↔ estado).
- e2e Firefox: buscar, filtrar, ordenar, paginar, URL compartible, volver atrás; crear/editar siguen
  actualizando la lista; 375 px.
- Medición con la app compilada: carga, cambiar página/filtro/orden, volver a la lista.

## Boundaries

- Always: mismo Zod en página y GET; RLS + `leerConPermiso`; un viaje por página; diseño actual intacto.
- Ask first: instalar `@tanstack/react-table`; cualquier cambio en la base (índices, vistas, RPC).
- Never: quitar validaciones; dejar `or()` de PostgREST con texto del usuario sin escapar; tocar otros
  módulos en V1.

## Success Criteria

1. `/equipos` carga ≤ 1 s y cambiar página, filtro u orden muestra el resultado ≤ 1 s (app compilada).
2. La base devuelve solo la página pedida (≤ tamaño de página) y el total; ya no existe el `limit(1000)`.
3. URL compartible: abrirla en otra pestaña muestra la misma vista.
4. Crear / editar / lectura / importar siguen viéndose sin recargar (e2e de cache-cliente sigue verde).
5. Sin desborde a 375 px; tabla y tarjetas iguales a las de hoy.
6. tsc, vitest, eslint, build y e2e de Equipos en verde.

## Out of Scope (Deferred)

- Migrar Trabajos, Preventivos, Intervenciones, Engrase, Neumáticos, Personal, Empresas, Catálogos (V2, uno por uno).
- Modo cliente para catálogos chicos (llega con Catálogos).
- Ordenar por categoría o ubicación (columna de otra tabla: necesita vista o RPC en la base).
- Columnas ocultables, exportar desde la tabla, selección múltiple.

## Decisiones del usuario (2026-12-06)

10 por página; filtros de estado operativo y categoría; orden por código, horómetro y estado operativo;
`@tanstack/react-table` 9.3.1.

## Resultado (2026-12-06)

- **Compartido:** `src/shared/ui/tabla/tabla-datos.tsx` (`TablaDatos`, `useTablaManual`, `columnasDe`,
  `funcionesTabla` = solo `rowSortingFeature` en modo manual) y `use-consulta-url.ts` (consulta ↔ URL,
  cada cambio pasa por el Zod de la tabla; búsqueda con espera de 300 ms). `src/shared/kernel/pagina.ts`
  (`POR_PAGINA_TABLA = 10`, `Pagina<T>`, `valoresUrl`). `Paginacion` acepta `porPagina`.
  En el celular `TablaDatos` pone un selector «Ordenar por» (no hay encabezados).
- **Equipos:** `consultaEquiposSchema` / `leerConsultaEquipos` / `consultaAParams` (esquemas.ts; ahí se movió
  `sanearBusqueda`, que se sigue exportando desde casos-uso). `listarEquiposPagina` con `leerConsultaEquipos`.
  Repositorio `pagina()`: filtros + orden + `range` + `count: "exact"` en una consulta, en paralelo con los
  nombres (que también dan las categorías del filtro). Página pedida más allá del final → la última (solo
  ahí hay más viajes). `columnas-equipos.tsx` (columnas, píldoras de estado y tarjeta móvil).
- `listar()` completo (con `limit(1000)`) queda solo para el Excel de reportes.

### Medición (app compilada, Firefox, planificador; promedio de 3 tras calentar)

| Acción | Antes | Después |
|---|---|---|
| Cargar `/equipos` | 596 ms (toda la flota) | 618 ms (solo 10 filas) |
| Cambiar de página | instantáneo (en el navegador) | 369 ms |
| Ordenar | — (no había) | 367 ms |
| Filtrar (estado) | — (no había) | 299 ms |
| Buscar (tras la espera de 300 ms) | instantáneo | 320 ms |
| Volver de la ficha a la lista | 879 ms | 377–876 ms |

Cambiar de página o buscar ahora cuesta un viaje (antes era en el navegador, pero traía toda la flota de
una vez); a cambio, la carga no crece con el tamaño de la flota. Volver a una página ya vista (< 30 s) sale
de la caché.

### Pruebas

tsc, eslint, build limpios; vitest 1202/1202 (schema: valores raros → defaults, búsqueda saneada, ida y
vuelta por la URL; `listarEquiposPagina` sin sesión / superadmin / técnico no devuelve datos; GET pasa la
consulta validada). e2e Firefox (2/2): el de cache-cliente y uno nuevo de la tabla (paginar, ordenar,
filtrar, buscar sin peticiones RSC; la URL abierta en otra pestaña muestra lo mismo). 375 px sin desborde.
**Safari/WebKit no se probó:** Playwright WebKit no arranca en esta máquina (faltan librerías del sistema,
`playwright install-deps` pide sudo). Los `<select>` nuevos usan `defaultValue` + `onChange` y no están en
un `<dialog>`.
