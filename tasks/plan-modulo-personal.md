# Plan: Personal y cuentas con acceso-rls + cache-cliente + tablas-compartidas

Contrato: los 3 specs (modelo: Equipos). Sin spec nuevo.

## Cómo está hoy

- `/personal`: **dos tablas** en una página — Cuentas (`?ec=` estado, `?cuentas=` página) y Personal (`?ep=`,
  `?personal=`). Filtros con enlaces: cada cambio rearma la página en el servidor.
- acceso-rls: ya aplicado (`verPersonal`: acceso ‖ 6 consultas en paralelo).
- `lector.personal()` trae **todo** de una vez: empresa, personas (≤ 500), cuentas, cupo, cargos. Las tablas se
  cruzan en memoria: nombre de la persona en la cuenta, rol de la cuenta en la persona, «personas libres»
  para asignar.
- Escritura: 7 actions con `refresh()`; `ModalCuenta` además hace `router.refresh()`.
- Los botones de cuentas (`ModalCuenta`, `AccionesCuenta`, `BotonPersona`, en `identidad/ui`) también los usa
  **`/empresas/[id]`** (superadmin gestionando una empresa).

## Qué cambia

1. **Servidor (identidad):** dos consultas paginadas, cada una en un viaje y con su cruce resuelto en la base:
   - `consultaCuentasSchema` (q = correo, estado, rol, pagina, orden correo|rol|último acceso) →
     `usuarios` + `personas(nombres, apellidos)` embebido.
   - `consultaPersonasSchema` (q = nombre/apellidos/documento, estado, cargo, pagina, orden apellidos|estado) →
     `personas` + `cargos(nombre)` + la cuenta (`usuarios` por `persona_id`: id y rol).
   - `resumenPersonal()`: empresa, cupo, cargos activos y personas libres (para los modales). En paralelo.
   - Todas con `empresaId | null` (null = la propia por RLS; superadmin pasa la de `/empresas/[id]`).
2. **GET:** `/api/personal/cuentas`, `/api/personal/personas`, `/api/personal/resumen` (`?empresa=` solo
   para superadmin; el caso de uso ya lo valida con `empresaDeTrabajo`).
3. **Caché:** `personalCache` bajo `["personal", empresaId | "propia", …]`.
4. **UI:** dos `TablaDatos` en la misma página. Cada una maneja **solo sus parámetros** de la URL (`c*` y `p*`):
   hay que ajustar `useConsultaUrl` para que no pise los de la otra tabla (cambio compartido, probarlo
   también en Equipos).
5. **Escritura:** modales con `invalidar: [["personal"]]`; se quitan los 7 `refresh()` y el `router.refresh()`.
6. **Página:** acceso ‖ resumen ‖ página de cuentas ‖ página de personas (1 viaje), hidrata las 3.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Permisos por fila (qué cuentas puede tocar cada rol: `rolesQuePuedeGestionar`) dependen del rol de la cuenta y de la persona | El rol llega embebido en cada fila; la regla sigue en el dominio y en el servidor (no se mueve) |
| Cupo de cuentas desactualizado tras crear/desactivar | El resumen está bajo `["personal"]`: se invalida con todo |
| `/empresas/[id]` usa los mismos botones | Las llaves llevan la empresa; invalidar `["personal"]` cubre ambas pantallas |
| Dos tablas pisándose la URL | Prefijos por tabla + prueba e2e de que cambiar una no reinicia la otra |

## Checkpoints

Unit (schemas, casos de uso sin permiso, superadmin con `?empresa=`) → GET probados contra la base →
e2e existentes (`cuentas`, `personal-carga`, `personal-filtros`) siguen verdes + filtros/búsqueda/orden de las 2 tablas →
medir → 375 px.
