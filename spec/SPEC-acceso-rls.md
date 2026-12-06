# Spec: acceso-rls — V1

Status: implemented (2026-12-06), sin commit

## Objective
Quitar el viaje en serie de `mi_acceso` en cada página/acción sin perder seguridad: la base misma debe negar
cualquier dato si la sesión no es vigente (revocada, cuenta/persona inactiva, empresa vencida), de modo que la app
pueda pedir `mi_acceso` y los datos **en paralelo** (`Promise.all`) y descartar los datos si `habilitado=false`.
Las escrituras que tocan varias tablas van en una función PL/pgSQL (una transacción: todo o nada).

## Hallazgos (verificados 2026-12-06)
- 57 tablas con RLS activa; sin políticas: `neumaticos`, `eventos_auditoria`, `secuencias_empresa` (¿intencional? confirmar).
- Políticas ya usan `mi_empresa_id()` / `mi_rol()`, que llaman a `mi_acceso()` y filtran `habilitado`
  (sesión viva + cuenta + persona + empresa activas). Es decir, **gran parte del RLS ya es "vigente"**.
- Brecha 1: `es_superadmin()` lee solo `auth.jwt()->app_metadata->rol`: no mira sesión revocada ni estado.
  Un SUPERADMIN con sesión revocada sigue leyendo hasta que expire el JWT.
- Brecha 2: `equipos_select/insert/update` usan `roles={public}` (otras `{authenticated}`): unificar a `authenticated`.
- Hecho 2026-12-06 (paso 1): política explícita `restrictive using (false)` para `anon, authenticated` en `neumaticos`, `eventos_auditoria`, `secuencias_empresa` (solo se usan vía `security definer`/triggers; la app no las lee). SQL en `tests/integration/acceso-rls.sql`.
- Brecha 3: sin auditar aún: tablas cuyas políticas no usen los helpers, `_acceso_trabajo`, vistas (`security_invoker`?),
  funciones `security definer` con permisos revisados dentro.
- Costo: `mi_acceso()` se evalúa varias veces por consulta (se envuelve en `(select …)` para initPlan: ya se hace).

## Alcance (V1)
1. Auditoría completa: por tabla, política y función (script SQL de solo lectura guardado en `tests/integration/acceso-rls.sql`).
2. `es_superadmin()` pasa a exigir sesión viva y estado vigente reusando `mi_acceso()` (sin recursión; `security definer`, `search_path ''`; misma firma). Aplicado 2026-12-06: el SQL está en `tests/integration/acceso-rls.sql`. Además, envolver las llamadas sueltas en las políticas como `(select public.es_superadmin())` para que se evalúe una vez por consulta, no por fila (ej. `equipos_select`).
3. Cerrar brechas halladas (roles, tablas sin política si no es intencional, vistas).
4. Código: `obtenerActor` y los casos de uso lanzan `mi_acceso` + carga de datos en `Promise.all`; si `!habilitado` se
   descarta y redirige. Patrón `contexto(...)` de `intervenciones/application/casos-uso.ts`, ya existente.
5. Escrituras multi-tabla: inventariar las que hacen varios inserts desde la app → RPC PL/pgSQL
   (`security definer`, `set search_path to ''`, permisos revisados dentro, valida con las mismas reglas de dominio).
6. Pruebas de integración SQL: usuario con sesión revocada / cuenta inactiva / empresa vencida / otra empresa
   → 0 filas en SELECT y error en INSERT/UPDATE en TODAS las tablas.

## Commands
- SQL: MCP `execute_sql`, sin migraciones; el SQL aplicado se guarda en `tests/integration/*.sql`
- `npm run typecheck` · `npm test` · `npm run test:e2e` (Firefox) · `npm run build && npx next start -p 3100`

## Project Structure
- `tests/integration/acceso-rls.sql` (nuevo) · `src/modules/acceso/infrastructure/sesion.ts` · `src/modules/*/application/casos-uso.ts`
- `src/shared/supabase/database.types.ts` (a mano para RPC nuevos)

## Code Style
Seguir el patrón existente:
```ts
const [actor, datos] = await Promise.all([obtenerActor(), cargar()]);
if (!actor?.habilitado) salidaSinAcceso(actor); // datos descartados
```

## Testing Strategy
Integración SQL (suplantando `request.jwt.claims` por rol/empresa/estado) + vitest unit de los casos de uso + e2e Firefox
del flujo login→baja→siguiente petición cortada. Medir con build compilado: viajes en serie antes/después.

## Boundaries
- Always: mostrar el SQL antes de ejecutarlo; contar filas afectadas; revisar `pg_proc.prosrc`, vistas, triggers, `_tablas_respaldo`.
- Ask first: cualquier `drop`/`alter` de política o función existente (se muestra y se ejecuta solo con tu OK); nunca `cascade`.
- Never: quitar o debilitar validaciones/RLS/permisos; confiar en datos del cliente para rol o empresa.

## Success Criteria
- Páginas: 0 viajes en serie por acceso (antes 1); sigue ≤ 3 viajes en total.
- Con sesión revocada / cuenta inactiva / empresa vencida: consulta paralela devuelve 0 filas y la app redirige (probado por tabla).
- `es_superadmin()` falla cerrado ante sesión revocada.
- Escrituras multi-tabla: ante un error intermedio no queda ninguna fila (probado).
- `tsc`, `vitest` y e2e siguen verdes.

## Out of Scope (Deferred)
- Custom access token hook (rol en el JWT): rompe corte inmediato de bajas.
- cache-cliente y tablas-compartidas: sus propios specs.

## Open Questions
Resueltas: (1) tablas sin política → política explícita de "sin acceso directo" (hecho). (2) `es_superadmin()` consultará `mi_acceso()` (aprobado por el usuario; falta ejecutarlo).
Abierta: no hay ningún SUPERADMIN con sesión viva en la base para probar; la prueba usará claims simulados (`request.jwt.claims` con `session_id` falso/revocado → debe dar false).

## Resultado (2026-12-06)
Base (SQL en `tests/integration/acceso-rls.sql`, pasos 1–5):
1. Política «sin acceso directo» en `neumaticos`, `eventos_auditoria`, `secuencias_empresa`.
2. `es_superadmin()` exige sesión viva y cuenta vigente (vía `mi_acceso()`).
3. 59 políticas de `public` → `authenticated`; `es_superadmin()` envuelta en `(select …)` en todas.
4. `cupo_cuentas(null)` = empresa del usuario (para leerla a la vez que el acceso).
5. `usuarios_select`: la fila propia solo con acceso vigente.
Auditoría: todas las políticas usan `mi_empresa_id/mi_rol/mi_persona_id/es_superadmin` (vigencia) salvo `planes_publico_select`
(catálogo público de precios, a propósito). Las funciones `security definer` ejecutables revisan acceso o solo tocan la fila propia.

Código: `leerConPermiso(actor | Promise, acción, recurso, lectura)` en `identidad/application/acceso.ts`. Lo usan los
`contexto()` de engrase, neumáticos, preventivos, trabajos e intervenciones (la empresa se lee por RLS, `empresa(null)`), y
`listarEquipos/verEquipo`, `listarTrabajos/verTrabajo`, `listarPreventivos`, `opcionesIntervencion`, `listarCatalogo`, `verPersonal`.
Páginas que ahora piden acceso y datos a la vez: engrase (+[id]), neumáticos (+[id], equipo/[id]), personal, catálogos,
preventivos/[id], trabajos/[id]. Neumáticos: la empresa y su plan en un solo viaje (join).

Escrituras multi-tabla: no hay ninguna desde la app; todas van por RPC. Auth + base (crear cuenta, reemplazar persona) no
pueden ir en una transacción de Postgres y ya tienen orden seguro / compensación.

Pruebas: `tests/unit/acceso-paralelo.test.ts` (11), vitest 1180/1180, tsc y eslint limpios, build OK.
`node --env-file=.env tests/integration/acceso-rls-sesion.mjs`: PLANIFICADOR, TECNICO y SUPERADMIN ven sus datos con sesión
viva; con el mismo JWT tras cerrar sesión: 0 filas en 13 tablas, `es_superadmin()=false`, escritura rechazada.
E2E Firefox: 5/8 pasan; fallan cargos (el cargo creado cae en la página 2 por datos E2E acumulados), engrase (`getByLabel('Punto 1')`
choca con «Quitar punto 1») y preventivos (el selector toma «Mantify · formulario» del Modal): selectores, no la carga.

Medido (app compilada, Firefox, planificador, promedio de 3 tras calentar; hasta la primera fila):
equipos 564 ms · engrase 459 · neumáticos 644 · personal ≈550–670 · catálogos 509 · preventivos 845 · trabajos 633 · intervenciones 951.

Pendiente (dentro del presupuesto ≤ 3 viajes, no se tocó): listas de trabajos/preventivos/intervenciones esperan el rol para
decidir opciones o vistas; inicio/dashboard (zona horaria → datos); rutas de descarga `/api/*`.

E2E arreglados (2026-12-06): cargos (nombre «0 Cargo E2E <número decreciente>» → siempre en la página 1) y engrase
(`getByLabel("Punto N", { exact: true })`). Preventivos: arreglados la cifra del resumen y el goto tras «Listo»; queda
pendiente (decisión del usuario, se ve al entrar a ese módulo): sus 2 preventivos no salen en la página 1 porque la empresa
de prueba acumula 16 PROGRAMADO de corridas fallidas y la lista no tiene buscador.
