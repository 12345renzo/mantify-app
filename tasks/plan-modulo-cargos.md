# Plan: Cargos con acceso-rls + cache-cliente + tablas-compartidas

Contrato: `spec/SPEC-acceso-rls.md`, `spec/SPEC-cache-cliente.md`, `spec/SPEC-tablas-compartidas.md`
(modelo: Equipos). Sin spec nuevo: es adopción del mismo contrato.

## Cómo está hoy

- `/cargos` no tiene código propio: usa `VistaCatalogo` (`catalogos/vista-catalogo.tsx`), la misma vista de
  **Catálogos**, con `fijo={{ catalogo: "cargos" }}`.
- acceso-rls: ya aplicado (acceso ‖ `listarCatalogo` en paralelo).
- Lista: trae hasta 1000 filas y pagina en el servidor de Next con `paginar` (5 por página, sin búsqueda ni orden).
- Escritura: `guardarElementoAction` y `cambiarActivoAction` llaman a `refresh()` (la página se rearma entera).
- Datos hoy: máx. 15 cargos por empresa, pero el usuario pidió pensar en miles.

## Qué cambia

1. **Servidor:** `consultaCatalogoSchema` (q, estado activo/inactivo/todos, pagina, orden nombre asc/desc) y
   `listarCatalogoPagina` → `{ filas, total, pagina }` con `leerConPermiso` (1 viaje). Repositorio
   `pagina(c, consulta)`: búsqueda `ilike` en el campo nombre (saneada), `count: "exact"`, `range`.
   `listar()` completo se queda para quien necesita todo (formularios de persona, selects).
2. **GET** `/api/catalogos/[codigo]?…` (código validado contra `CATALOGOS`, mismo permiso `leer catalogos`).
3. **Caché:** `catalogosCache.lista(codigo, consulta)`, todo bajo `["catalogos", codigo]`.
4. **UI:** `VistaCatalogo` pasa a `TablaDatos` (columnas armadas desde `CATALOGOS[codigo].campos`, tarjeta
   móvil) con búsqueda, filtro de estado y orden. Página: lee la consulta, prefetch de esa página, hidrata.
5. **Escritura:** los modales invalidan `["catalogos", codigo]` (y `["personal"]` si es `cargos`: el nombre del
   cargo sale en la lista de personal); se quita `refresh()` de las 2 actions.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| `VistaCatalogo` es compartida con **Catálogos** | Cambia para los dos (decisión 1). Si no, habría que duplicarla |
| Catálogos con columna «categoría» (nombre por id) | Se sigue leyendo `categorias_equipo` en paralelo (mismo viaje) |
| Otros módulos leen cargos con `listarCatalogo` | No se toca `listar()` |

## Checkpoints

Unit (schema, GET 401/403/404 de código desconocido) → tsc/eslint/build → e2e `cargos.spec.ts` actualizado
(crear y verlo sin recargar; buscar; desactivar) → medir y 375 px.
