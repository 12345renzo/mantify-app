# Capability Map: Rendimiento y arquitectura de lectura

| Module id | Responsabilidad | Depende de |
|---|---|---|
| acceso-rls | RLS exige acceso vigente en TODAS las tablas; `mi_acceso` corre en paralelo con los datos; escrituras multi-tabla en RPC atómico | — |
| cache-cliente | React Query: prefetch en servidor + `HydrationBoundary`, `useQuery`/`useMutation`, llaves únicas por recurso | acceso-rls |
| tablas-compartidas | `<TablaDatos>` con TanStack Table (manual: server-side; cliente solo en catálogos pequeños); reemplaza `paginacion.tsx` | cache-cliente |

Orden: acceso-rls → cache-cliente → tablas-compartidas. Piloto de los dos últimos: **Equipos**.

Decisiones del usuario (2026-12-06): prefetch+hidratación; TanStack Table en modo manual (cliente solo en tablas pequeñas);
piloto Equipos; tope 1 s manda sobre todo salvo causa externa justificada.
