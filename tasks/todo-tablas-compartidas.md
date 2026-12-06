# Tareas: tablas-compartidas (piloto Equipos)

## Fase 1 — Servidor (consulta paginada en la base)
- [x] T1: `consultaEquiposSchema` (vista, q ≤ 40, pagina, orden + filtros aprobados); valores raros → defaults
  - Acepta: `pagina=abc` → 1; `orden=x` → código asc; `q` recortado
  - Verifica: unit en `tests/unit/equipos.test.ts`
  - Archivos: `src/modules/equipos/application/esquemas.ts`
- [x] T2: Repositorio `pagina(consulta)`: una consulta con join de categoría/ubicación, `count: "exact"`, filtros, orden, `range`; búsqueda escapada
  - Acepta: devuelve ≤ tamaño de página + total; `listar()` sigue para reportes
  - Verifica: unit del escape (`,` `)` `%` `_` `"` `\`); tsc
  - Archivos: `equipos-repositorio.ts`, `application/repositorios.ts`
- [x] T3: Caso de uso `listarEquiposPagina` con `leerConPermiso` (acceso ‖ consulta)
  - Acepta: sin sesión / sin permiso → error y ningún dato
  - Verifica: unit
  - Archivos: `application/casos-uso.ts`, `tests/unit/equipos.test.ts`
- [x] T4: GET `/api/equipos` con parámetros (mismo schema) → `{ filas, total }`
  - Acepta: 401/403 sin cuerpo; parámetros raros → defaults
  - Verifica: `tests/unit/cache-cliente.test.ts` actualizado
  - Archivos: `src/app/api/equipos/route.ts`

## Fase 2 — Componente compartido
- [x] T5: Instalar `@tanstack/react-table` (pedir OK) y leer su doc en `node_modules`
  - Verifica: `npm ls @tanstack/react-table`; build
- [x] T6: `TablaDatos<T>` + `useTablaUrl` en `src/shared/ui/tabla/`
  - Acepta: encabezados con orden (`aria-sort`), tarjeta móvil por fila, vacío, `data-resultados`, `PildoraCarga`, paginación con la visual de hoy, URL ↔ estado, debounce 300 ms, página 1 al filtrar, `min-h-11` en controles
  - Verifica: unit de `useTablaUrl` (lógica pura); tsc/eslint
  - Archivos: `src/shared/ui/tabla/tabla-datos.tsx`, `use-tabla-url.ts`

## Fase 3 — Equipos sobre la tabla compartida
- [x] T7: `equiposCache.lista(consulta)` con la consulta en la llave; sigue bajo `["equipos"]`
  - Archivos: `src/modules/equipos/ui/equipos-cache.ts`
- [x] T8: `columnas-equipos.tsx` + `lista-equipos.tsx` con `TablaDatos` y `useQuery` + `keepPreviousData`; se quita el filtrado en el navegador
  - Acepta: se ve igual que hoy (3 columnas de estado, tarjetas móviles)
  - Archivos: `src/app/(app)/equipos/lista-equipos.tsx`, `columnas-equipos.tsx`
- [x] T9: `/equipos` lee los parámetros con el schema, trae solo esa página en paralelo con el acceso e hidrata
  - Acepta: URL compartible; 1 viaje; `limit(1000)` eliminado
  - Archivos: `src/app/(app)/equipos/page.tsx`

## Fase 4 — Cierre
- [x] T10: e2e Equipos: buscar, filtrar, ordenar, paginar, URL compartida, volver atrás; crear/editar/lectura siguen sin recargar
  - Archivos: `tests/e2e/equipos.spec.ts`
- [x] T11: Medir antes/después (carga, cambiar página/filtro/orden, volver) con la app compilada en Firefox; 375 px
- [x] T12: tsc, vitest, eslint, build; spec Resultado; avisar al usuario

## Cambios respecto al plan
- T2: sin join ni escape propio. Los nombres y las categorías del filtro siguen saliendo de `nombres()`, en
  paralelo (mismo viaje), y la búsqueda usa el `sanearBusqueda` que ya usaba la app (movido a esquemas.ts).
- T6: el hook se llama `useConsultaUrl` (`use-consulta-url.ts`). No tiene prueba unitaria propia (vitest corre
  en node, sin entorno de React); su lógica (Zod de ida y vuelta) está probada y el e2e lo cubre.
- T9: `limit(1000)` sigue en `listar()`, que ahora solo usa el Excel de reportes.
- Extra: selector «Ordenar por» en el celular dentro de `TablaDatos`.
