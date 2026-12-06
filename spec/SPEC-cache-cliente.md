# Spec: cache-cliente — V1

Status: implemented (2026-12-06, sin commit)

## Objective
Que volver a una pantalla ya vista sea instantáneo y que guardar no espere a que se rearme toda la página.
Hoy cada visita vuelve a pedir todo al servidor y cada guardado llama a `refresh()`/`router.refresh()`, que
re-renderiza la página entera (medido: hasta 2,8 s). Con TanStack Query (ya instalado, `@tanstack/react-query` 5.108,
provider en `src/app/layout.tsx` sin usar):
- **Primera carga:** igual de rápida que hoy (≤ 1 s): el servidor hace prefetch y la hidrata (`HydrationBoundary`).
- **Volver a la pantalla:** se pinta al instante desde la caché y se refresca por detrás.
- **Guardar:** la server action escribe; el cliente invalida solo las consultas afectadas (`invalidateQueries`), sin `refresh()`.

Piloto: **Equipos** (lista `/equipos` y ficha `/equipos/[id]`). Los demás módulos, después, con el mismo patrón.

## Decisiones (aprobadas 2026-12-06)
- Prefetch en el servidor + hidratación (guía `node_modules/next/dist/docs/01-app/02-guides/client-side-data-fetching/tanstack-query.md`).
- Lecturas nunca por server action (REQUISITOS 3.5): el `queryFn` del navegador llama a un **GET** (Route Handler)
  que usa el mismo caso de uso (`listarEquipos`, `verEquipo`) con su permiso + RLS.
- Escrituras: siguen siendo las server actions actuales (misma validación Zod, mismos mensajes).

## Diseño
1. **Contrato de caché por recurso** (sin imports de servidor ni de cliente), p. ej. `src/modules/equipos/ui/equipos-cache.ts`:
   `equiposCache.lista` / `equiposCache.ficha(id)` → `queryOptions({ queryKey, queryFn: fetch('/api/equipos…'), staleTime })`.
   Una sola llave por dato; el servidor y el cliente importan la misma.
2. **Provider** (`src/shared/query/query-provider.tsx`): cliente nuevo por render en el servidor, uno reutilizado en el
   navegador (patrón de la guía); defaults: `staleTime` 30 s, `refetchOnWindowFocus` sí, `retry` 1.
3. **Helper de servidor** `prefetch(opciones, cargar)` en `src/shared/query/` que crea el `QueryClient`, lanza
   `prefetchQuery` sin `await` y devuelve el `dehydrate` (incluye consultas pendientes) → `<HydrationBoundary>`.
   Todo dentro del `<Suspense>` que ya existe (cacheComponents: `dehydrate` lee la hora).
4. **Lectura en el cliente:** `useSuspenseQuery(equiposCache.lista)` en `lista-equipos.tsx` y en `ficha-equipo.tsx`;
   la página deja de pasar `filas` por props. Filtros/pestañas siguen en el navegador como hoy.
5. **Escritura:** `useFormulario`/`useAccionModal` aceptan `invalidar?: QueryKey[]`; tras `exito` llaman a
   `queryClient.invalidateQueries` (por dentro con `useMutation`, que da `isPending`/`onSuccess`). Las actions de Equipos
   dejan de llamar a `refresh()` cuando la pantalla ya lee por React Query.
6. **Seguridad de la caché:** al cerrar sesión (`cerrarSesion`) y al detectar `SESION_REVOCADA`, `queryClient.clear()`,
   para que otro usuario en el mismo navegador no vea datos en caché. El GET responde 401/403 sin datos si el permiso falla
   (mismo `leerConPermiso`) y con `Cache-Control: private, no-store`.

## Commands
`npx tsc --noEmit` · `npx vitest run` · `npx eslint src tests` · `npx next build && npx next start -p 3100` ·
e2e: `node --env-file=.env node_modules/@playwright/test/cli.js test equipos --reporter=line` (Firefox)

## Project Structure
- `src/shared/query/query-provider.tsx` (cambia), `src/shared/query/prefetch.ts` (nuevo)
- `src/modules/equipos/ui/equipos-cache.ts` (nuevo, contrato de llaves)
- `src/app/api/equipos/route.ts`, `src/app/api/equipos/[id]/route.ts` (nuevos GET)
- `src/app/(app)/equipos/page.tsx`, `lista-equipos.tsx`, `[id]/page.tsx`, `[id]/ficha-equipo.tsx`, `actions.ts`, `modales-equipo.tsx`
- `src/shared/ui/formulario-modal.tsx`, `use-formulario.ts` (opción `invalidar`)
- `src/app/(publico)/login/actions.ts` + `menu-perfil.tsx` (limpiar caché al salir)

## Code Style
```ts
// equipos-cache.ts: una llave por dato, compartida por servidor y navegador.
export const equiposCache = {
  lista: queryOptions({ queryKey: ["equipos"], queryFn: () => leerJson<EquipoFila[]>("/api/equipos") }),
  ficha: (id: string) => queryOptions({ queryKey: ["equipos", id], queryFn: () => leerJson(`/api/equipos/${id}`) }),
};
```

## Testing Strategy
- Unit (vitest): contrato de llaves (lista y ficha comparten prefijo → invalidar `["equipos"]` refresca ambas);
  `useAccionModal` invalida solo con `exito`; GET devuelve 401/403 sin cuerpo de datos.
- E2E Firefox (`tests/e2e/equipos*.spec.ts`, nuevo si falta): crear/editar/lectura → la lista y la ficha muestran el cambio
  sin recargar; volver a `/equipos` desde la ficha pinta la lista sin esqueleto; cerrar sesión y entrar con otro rol no
  muestra datos del anterior.
- Medición (app compilada, Firefox): primera carga, volver a la lista, guardar → ms antes/después.

## Boundaries
- Always: misma validación Zod y mensajes; `confirmarSalida`, esqueletos y `CargaFiltros` igual; mismo diseño.
- Ask first: agregar dependencias (no hacen falta: React Query ya está); extender a otros módulos fuera del piloto.
- Never: leer con server actions; datos de otra empresa en la caché; quitar validaciones o el permiso en el GET.

## Success Criteria
- `/equipos` y `/equipos/[id]` primera carga ≤ 1 s (hoy 564 ms la lista).
- Volver a una pantalla ya vista: contenido visible < 100 ms (desde caché) y refresco por detrás.
- Crear/editar equipo, lectura de horómetro y movilización: el modal se cierra y la lista/ficha se actualiza sin `refresh()`;
  tiempo clic→lista actualizada medido y menor que hoy.
- Cerrar sesión borra la caché (probado en e2e).
- `tsc`, `vitest`, `eslint`, build y e2e de Equipos verdes.

## Out of Scope (Deferred)
- Resto de módulos (tras validar el piloto).
- TanStack Table y buscador: módulo `tablas-compartidas`.
- Actualizaciones optimistas (`onMutate`): solo si la invalidación no alcanza el objetivo.
- `use cache` / `cacheTag` en servidor: los datos son por usuario/empresa; se evalúa aparte.

## Open Questions
1. `staleTime` de 30 s para Equipos: ¿bien, o prefieres que siempre refresque al volver (staleTime 0, pero pinta la caché primero)?

## Resultado (2026-12-06)

Piloto Equipos implementado. `staleTime` 30 s, `retry` 1 solo en errores ≥ 500.

- **Base:** `src/shared/query/` (`query-provider.tsx`: cliente por render en el servidor y uno solo en el
  navegador; `servidor.tsx`: `cacheServidor()` + `<Hidratar>` que deshidrata también lo pendiente;
  `leer-json.ts`: 401 → `/login` con recarga completa). `src/app/api/responder.ts`: `Result` → JSON o solo el
  estado HTTP (sin cuerpo, `private, no-store`). `valor()` en `shared/kernel/result.ts`.
- **GET:** `/api/equipos`, `/api/equipos/[id]` (uuid; otra empresa = 404 por RLS), `/api/equipos/opciones`
  (solo quien crea o edita la flota). Mismos casos de uso que las páginas.
- **Llaves:** `equiposCache` (`src/modules/equipos/ui/equipos-cache.ts`), todas bajo `["equipos"]`.
- **Páginas:** `/equipos` y `/equipos/[id]` esperan el acceso y los datos en paralelo (conservan `notFound`
  y el error del panel), los ponen en la caché con `setQueryData` e hidratan. Las opciones del formulario se
  precargan sin `await` (streaming; el botón muestra `BotonCargando` mientras). La ficha pasó a cliente
  (`FichaEquipo`); los permisos los decide el servidor.
- **Escritura:** se mantuvo `useActionState` en `useAccionModal` (cambiar a `useMutation` tocaba todos los
  formularios sin ganar velocidad); nueva opción `invalidar` en `useAccionModal`/`useFormulario`. Las 4
  actions de Equipos ya no llaman a `refresh()`; Importar invalida al cerrar.
- **Sesión:** el login limpia la caché del navegador al montarse (cerrar sesión, sesión revocada o vencida).
- **Extra de rendimiento:** `registrarLectura` lee el equipo en paralelo con el acceso (`leerConPermiso`) y
  `paraLectura` trae la zona horaria con join (eran 2 consultas).

### Medición (app compilada, Firefox, planificador; promedio de 3–4 tras calentar)

Criterio acordado con el usuario: una acción termina cuando **se cierra el modal y sale el aviso**; la
recarga de la lista o la ficha por detrás no cuenta.

| Acción | Antes | Después |
|---|---|---|
| Cargar `/equipos` | 500 ms | 596 ms |
| Registrar lectura (clic → modal cerrado) | ≈ 1 500 ms (esperaba el `refresh()`) | 459 ms |
| Crear equipo (clic → modal cerrado) | — | 653 ms |
| Volver de la ficha a la lista | 877 ms | 879 ms |

- Hallazgo: `invalidateQueries` llamado dentro de la transición de la action hacía que React esperara a
  los GET para cerrar el modal. Se lanza con `setTimeout` en `useAccionModal` (vale para todo formulario
  con `invalidar`). El dato nuevo aparece ≈ 0,3–0,4 s después del cierre.
- «Antes» de registrar lectura es lo medido hasta ver el dato (1 892 ms), con el modal abierto todo ese
  tiempo porque la action esperaba al `refresh()`.
- Crear equipo son 3 viajes en serie (`mi_acceso` → `resolver_catalogo_equipo` → insert).
- Volver a la lista no mejora: la página se arma en el servidor y vuelve a pedir la flota aunque la caché
  esté fresca. Mejorarlo es parte de tablas-compartidas.
- La carga de `/equipos` +≈ 90 ms está dentro del ruido entre corridas (0,47–0,61 s); no se investigó.
- 375 px: lista y ficha sin desborde (`scrollWidth` 375). Safari/WebKit no se probó (no cambió ningún `<select>`).

### Pruebas

`tsc`, `eslint` y build limpios. vitest 1198/1198: `tests/unit/cache-cliente.test.ts` (17: llaves,
`responderJson`, los 3 GET sin fuga de datos en 401/403/404, `leerJson`, `valor`) y 1 caso nuevo en
`equipos.test.ts`. e2e nuevo `tests/e2e/equipos.spec.ts` (Firefox): crear, lectura y edición se ven sin
ninguna petición RSC; la segunda edición usa la versión que trajo la caché (sin conflicto); tras cerrar
sesión `/api/equipos` responde 401 vacío.
