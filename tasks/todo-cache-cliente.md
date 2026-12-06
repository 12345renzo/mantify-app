# Tareas: cache-cliente (piloto Equipos)

## Fase 1 — Base
- [x] T1: Provider por request (servidor) y único (navegador), defaults staleTime 30 s / retry 1
  - Acceptance: igual que la guía de Next; sin errores de prerender.  Verify: `next build`.
  - Files: `src/shared/query/query-provider.tsx`
- [x] T2: Helper `prefetch` (QueryClient + prefetchQuery sin await + dehydrate con pendientes)
  - Acceptance: devuelve estado para `<HydrationBoundary>`.  Verify: vitest.  Files: `src/shared/query/prefetch.ts`, test
- [x] T3: Contrato `equiposCache` (lista, ficha(id)) y `leerJson` (lanza si !ok)
  - Acceptance: una llave por dato; prefijo común `["equipos"]`.  Verify: vitest.  Files: `src/modules/equipos/ui/equipos-cache.ts`, test
- [x] T4: GET `/api/equipos` y `/api/equipos/[id]` con `listarEquipos`/`verEquipo`
  - Acceptance: 401/403 sin datos; 404 si no existe; `Cache-Control: private, no-store`.
  - Verify: vitest del handler + `curl` sin sesión.  Files: `src/app/api/equipos/route.ts`, `src/app/api/equipos/[id]/route.ts`
- [x] T5: Limpiar caché al cerrar sesión / sesión revocada
  - Acceptance: `queryClient.clear()` antes de ir a /login.  Verify: e2e (T11).  Files: `menu-perfil.tsx`, `login/actions.ts`

## Fase 2 — Lectura
- [x] T6: `/equipos` prefetchea y `lista-equipos.tsx` lee con `useSuspenseQuery`
  - Acceptance: mismo diseño, filtros y paginación; ≤ 1 s.  Verify: e2e + medición.  Files: `equipos/page.tsx`, `lista-equipos.tsx`
- [x] T7: `/equipos/[id]` igual con `equiposCache.ficha(id)`
  - Acceptance: 404 igual que hoy.  Verify: e2e.  Files: `equipos/[id]/page.tsx`, `ficha-equipo.tsx`

## Fase 3 — Escritura
- [x] T8: `useAccionModal` (sigue con `useActionState`, ver Resultado) + opción `invalidar: QueryKey[]`
  - Acceptance: invalida solo si `exito`; errores de campo y toast como hoy; `useFormulario` la pasa.
  - Verify: vitest.  Files: `src/shared/ui/formulario-modal.tsx`, `use-formulario.ts`
- [x] T9: Equipos: crear/editar/lectura/movilizar invalidan `["equipos"]`; quitar `refresh()` de sus actions
  - Acceptance: lista y ficha se actualizan sin recargar; nada queda viejo en pantalla.
  - Verify: e2e.  Files: `equipos/actions.ts`, `modales-equipo.tsx`
- [x] T10: Importar Excel invalida al cerrar (en vez de `router.refresh()`)
  - Verify: e2e importar.  Files: `equipos/modal-importar.tsx`

## Fase 4 — Cierre
- [x] T11: E2E Equipos (crear/editar/lectura sin recargar, volver a la lista sin esqueleto, salir → otro rol sin caché)
  - Files: `tests/e2e/equipos.spec.ts`
- [x] T12: Medir antes/después (carga, volver, guardar) con la app compilada en Firefox; 375 px; Safari si se puede
- [x] T13: `tsc`, `vitest`, `eslint`, build; actualizar `spec/SPEC-cache-cliente.md` (Resultado)
