# Plan: cache-cliente (piloto Equipos)

Spec: `spec/SPEC-cache-cliente.md` · Tareas: `tasks/todo-cache-cliente.md`. Orden por dependencias; cada fase deja la app funcionando.

## Fase 1 — Base compartida (sin cambiar pantallas)
Provider por request/navegador, helper `prefetch` (dehydrate con pendientes), contrato `equiposCache`, GET `/api/equipos`
y `/api/equipos/[id]` con `leerConPermiso` (401/403 sin datos, `no-store`). Limpiar caché al cerrar sesión.
Riesgo: cacheComponents + `dehydrate` leyendo la hora → todo bajo el `<Suspense>` existente (lo dice la guía).
Checkpoint: tsc/vitest/build; `curl` al GET sin sesión = 401; con sesión = mismas filas que la página.

## Fase 2 — Lectura de Equipos por React Query
Lista y ficha leen con `useSuspenseQuery` de la caché hidratada; la página prefetchea en vez de pasar props.
Riesgo: doble pedido (servidor + navegador al hidratar) → `staleTime` evita el refetch inmediato.
Checkpoint: carga ≤ 1 s; volver a la lista < 100 ms; filtros iguales; e2e Equipos verde.

## Fase 3 — Escritura con invalidación
`useAccionModal`/`useFormulario` con `useMutation` + `invalidar`; actions de Equipos sin `refresh()`; importar Excel invalida al cerrar.
Riesgo: alguna parte de la página que no lee de React Query (botones, opciones) quedaría vieja → inventariar qué muestra cada
pantalla y mantener `router.refresh()` solo donde haga falta.
Checkpoint: crear/editar/lectura/movilizar se ven sin recargar; ms antes/después.

## Fase 4 — Verificación y cierre
E2E Firefox (incluye cerrar sesión → otro rol no ve caché), Safari/WebKit si se puede, 375 px, medición final, actualizar spec.

Paralelo posible: Fase 1 (GET) y el inventario de la Fase 3. Secuencial: 1 → 2 → 3 → 4.
