# Tareas: Personal y cuentas (acceso-rls + cache-cliente + tablas-compartidas)

- [x] P1: `consultaCuentasSchema` / `consultaPersonasSchema` con prefijo en la URL (`c…` / `p…`) + unit
- [x] P2: Lector `resumen`, `cuentasPagina`, `personasPagina` (un viaje cada uno; persona ↔ cuenta embebidas por `usuarios_persona_id_empresa_id_fkey`)
- [x] P3: Casos de uso `verResumenPersonal`, `listarCuentas`, `listarPersonas` (misma regla que el viejo `verPersonal`: lectura propia ‖ acceso, superadmin con `empresaId`)
- [x] P4: GET `/api/personal/[tabla]` (`resumen|cuentas|personas`, `?empresa=` solo superadmin)
- [x] P5: `useConsultaUrl` con las claves de su tabla (no pisa la otra); Equipos y Cargos verdes
- [x] P6: `personalCache` + `vista-personal.tsx` (panel de cupo, botones, dos `TablaDatos`); `/empresas/[id]` usa la misma `TablaCuentas`
- [x] P7: Sin los 7 `refresh()` ni `router.refresh()`; modales invalidan `["personal"]` (y `["catalogos"]`: «Otro…» crea cargos). `BotonPersona` y `BotonDesactivarCuenta` pasan a `useAccionModal`
- [x] P8: e2e `cuentas`, `personal-carga`, `personal-filtros` verdes; medido; 375 px sin desborde

## Cambios respecto al plan

- Se quitó `verPersonal` / `lector.personal` (traía hasta 500 personas y todas las cuentas) y `FiltroEstado` (sin uso).
- Nuevo `PestanasFiltro` (`shared/ui/tabla`), lo usan Catálogos y Personal.
- `sanearBusqueda` acepta `@` (buscar por correo).
- Parámetros nuevos: `?cestado=`, `?cpagina=`, `?pestado=`… (los viejos `?ec=`, `?cuentas=` ya no se leen).

## Medido (next start, Firefox)

| Acción | ms |
|---|---|
| Carga `/personal` | 685 |
| Pestaña cuentas | 473 |
| Pestaña personal | 360 |
| Ordenar | 320 |
| Buscar (sin los 300 ms de espera al escribir) | ≈ 370 |
