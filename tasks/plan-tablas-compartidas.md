# Plan: tablas-compartidas (piloto Equipos)

Spec: `spec/SPEC-tablas-compartidas.md`. Depende de cache-cliente (ya hecho).

## Orden y por qué

1. **Servidor primero (Fase 1).** El contrato `consulta → { filas, total }` es lo que todo lo demás usa.
   Se prueba solo, sin UI: schema, escape de la búsqueda, repositorio en un viaje, GET.
2. **Componente compartido (Fase 2).** `TablaDatos` + `useTablaUrl` sin conocer Equipos; se prueba con
   datos falsos. Requiere instalar `@tanstack/react-table` (pedir OK).
3. **Equipos encima (Fase 3).** Columnas, lista con `useQuery` + `keepPreviousData`, página que lee los
   parámetros y prefetch de solo esa página. Se borra el `limit(1000)` y el filtrado en el navegador.
4. **Cierre (Fase 4).** e2e, medición, 375 px, spec Resultado.

## Dependencias

```
T1 schema ─┬─> T2 repositorio ─> T3 caso de uso ─> T4 GET ─┐
           │                                               ├─> T7 equiposCache ─> T8 lista ─> T9 página
T5 instalar TanStack ─> T6 TablaDatos + useTablaUrl ───────┘
T9 ─> T10 e2e ─> T11 medir ─> T12 cierre
```

T1–T4 y T5–T6 pueden ir en paralelo.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Búsqueda del usuario rompe el `or()` de PostgREST (comas, paréntesis, `%`) | Escapar y citar cada valor; prueba unitaria con `,`, `)`, `%`, `_`, `"`, `\` |
| `count: "exact"` lento con flotas grandes | Las flotas son de cientos; medir. Si pasa de 1 s: `count: "planned"` o índice (pedir OK) |
| Cambiar de página con `useSuspenseQuery` mostraría el esqueleto | `useQuery` + `placeholderData: keepPreviousData`; la página 1 llega hidratada |
| API de TanStack Table 9 distinta a lo conocido | Leer su doc en `node_modules` antes de T6; caer a la 8 si no encaja |
| Invalidar `["equipos"]` pide de nuevo todas las páginas guardadas | Solo se re-piden las activas (React Query); las demás al volver |
| Otros módulos importan `Paginacion` | No se toca; `TablaDatos` reutiliza su visual |

## Checkpoints

- Tras Fase 1: `vitest` (schema, escape, GET) + probar el GET con curl autenticado (1 viaje, ≤ tamaño de página).
- Tras Fase 2: componente con datos falsos, 375 px.
- Tras Fase 3: tsc/eslint/build, e2e de cache-cliente sigue verde.
- Fase 4: medición antes/después con la app compilada.
