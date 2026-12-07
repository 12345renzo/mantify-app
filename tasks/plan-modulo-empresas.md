# Plan: Empresas con acceso-rls + cache-cliente + tablas-compartidas

Contrato: los 3 specs (modelo: Equipos). Sin spec nuevo. Solo superadmin. Va después de Personal (comparte
los botones de cuentas en `/empresas/[id]`).

## Cómo está hoy

- `/empresas`: **acceso-rls no aplicado** — espera `exigirSuperadminEnPagina()` y recién después lee (2 viajes
  en serie). Igual `/empresas/[id]`.
- Lista: `v_empresas_estado` (vista `security_invoker`, respeta RLS) + `empresas` (razón social, correo, logo)
  en paralelo, unidas en memoria; ≤ 500; pagina en el servidor de Next (5 por página, sin búsqueda).
- Escritura: `AccionesFila` usa `refrescar: true` (`router.refresh()`), sin `refresh()` en las actions.
- `/empresas/[id]`: ficha + cuentas de la empresa (usa `verPersonal` con la empresa pedida).
- Datos hoy: 3 empresas.

## Qué cambia

1. **acceso-rls:** variante `leerComoSuperadmin(actor, lectura)` (como `leerConPermiso`, con
   `exigirSuperadmin`): acceso ‖ datos, se descartan si no es superadmin. En la lista y en la ficha.
2. **Servidor:** `consultaEmpresasSchema` (q = nombre/RUC, estado de membresía, plan, pagina, orden
   nombre|vence|estado) y `listarEmpresasPagina`. Para paginar en **una** consulta, la vista necesita las 3
   columnas que hoy salen de `empresas` → `create or replace view v_empresas_estado` agregándolas al final
   (decisión 3; cambio en la base, se muestra antes).
3. **GET** `/api/empresas` (solo superadmin) y caché `empresasCache` bajo `["empresas"]`.
4. **UI:** `TablaDatos` con búsqueda, filtros y orden; la página hidrata la consulta.
5. **Escritura:** `AccionesFila` y el modal de nueva empresa invalidan `["empresas"]` en vez de `router.refresh()`.
6. **Ficha `/empresas/[id]`:** acceso ‖ datos; sus cuentas usan `personalCache` del módulo Personal.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Cambiar la vista: hay que revisar quién la usa (funciones, políticas, código, tipos) | Estudio de impacto (REQUISITOS §2) y OK antes de ejecutar; `database.types.ts` a mano |
| Búsqueda por RUC/nombre en una vista | `ilike` saneado sobre columnas de la vista; 3 empresas hoy |
| La caché del superadmin no debe verla otra cuenta | Ya cubierto: el login limpia la caché |

## Checkpoints

Unit (schema, no-superadmin → 403 sin datos) → SQL de la vista mostrado y aprobado → e2e `empresas.spec.ts`
existente sigue verde + búsqueda/filtros → medir → 375 px.
