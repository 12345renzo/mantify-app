# Tareas: Cargos (acceso-rls + cache-cliente + tablas-compartidas)

- [x] C1: `consultaCatalogoSchema` + `leerConsultaCatalogo` / `consultaCatalogoAParams` (c, q saneada, estado, pagina, orden natural|principal, dir)
- [x] C2: Repositorio `pagina(consulta)` + `listarCatalogoPagina` (`leerConPermiso`; categorías en paralelo si el catálogo las usa; cargos solo PLANIFICADOR/GERENTE)
- [x] C3: GET `/api/catalogos?c=…` (un código raro cae en el primer catálogo, como la página; 401/403 sin cuerpo)
- [x] C4: `catalogosCache` (`["catalogos", c, consulta]`) + `INVALIDA_CATALOGO` (catálogos, equipos, personal)
- [x] C5: `ListaCatalogo` cliente con `TablaDatos`; rediseño: menú lateral agrupado por módulo (Flota, Mantenimiento, Engrase, Neumáticos) en PC, selector agrupado en celular, cabecera con ícono y color del grupo
- [x] C6: `ModalElemento` pasa a `useFormulario` (mismo Zod) + `confirmarSalida`; ambos modales invalidan; sin `refresh()`
- [x] C7: e2e `cargos.spec.ts` + buscar; `equipos.spec.ts` sigue verde; 375 px sin desborde

## Cambios respecto al plan

- GET con `?c=` en vez de `/api/catalogos/[codigo]`: así el GET lee la misma consulta (Zod) que la página.
- `paginaSegura` (`src/shared/supabase/pagina.ts`): la «página fuera de rango → última» de Equipos pasó a ser compartida.
- `sanearBusqueda` pasó a `shared/kernel/pagina.ts` (Equipos lo re-exporta).
- `useConsultaUrl` recibe las claves de su tabla y no toca las demás de la URL (para Personal).
- Ids con `useId` en `TablaDatos` y el buscador: con `cacheComponents` la ruta anterior queda montada oculta y los ids se repetían.

## Medido (next start, Firefox)

| Acción | ms |
|---|---|
| Carga `/catalogos` | 712 |
| Cambiar de catálogo | 542 |
| Filtro estado | 410 |

## 2026-12-06 · Cargos dentro de «Catálogos y cargos» (pedido del usuario)

- Se quitó el módulo Cargos del menú; el de Catálogos se llama «Catálogos y cargos».
- Cargos es el grupo «Personal» del menú lateral (`GRUPOS_CATALOGO`), visible solo para PLANIFICADOR y GERENTE
  (`puedeVerCatalogo`): la página redirige `?c=cargos` a `/catalogos` y el GET responde 403 a los demás roles.
- `/cargos` solo redirige a `/catalogos?c=cargos` (enlaces guardados).
- e2e `cargos.spec.ts`: flujo del planificador + técnico sin cargos.
