# Plan: Registro de intervenciones — mejora 3

Spec: `SPEC-intervenciones-mejora3.md` (aprobada 2026-12-02, ver «Decisiones del usuario»).

## Orden y por qué

Primero la base (así el código nuevo ya escribe en las columnas nuevas), después la pieza común de formularios
(RHF), que se estrena en Equipos porque sus modales son chicos y ya están probados. Recién entonces el F-40, que es
el formulario grande. El PDF y la velocidad van al final, sobre el formulario y los datos ya estables.

| Fase | Qué | Depende de |
|---|---|---|
| A | Base: responsables fijos, borrar hallazgo / áreas / catálogo, regla de horómetro en SQL, logo de empresa | — |
| B | Formularios con react-hook-form: helper común + todos los modales de Equipos | — |
| C | F-40 en RHF + T1, T2, T3, T4, T5 | A, B |
| D | Resto de modales de intervenciones (importar), avisos, carga, móvil/Safari (T6, T8) | B, C |
| E | Logo (subida del superadmin) + PDF como el modelo (T9) | A |
| F | Velocidad: contar viajes, medir y bajar (T10) | C, D |

## Riesgos

- **Borrar columnas** (`hallazgo`, `area_parada_id`, `area_demora_id`, `areas_responsables`): 5 funciones SQL y
  ~12 SQL de pruebas las nombran. Se hace en una transacción (agregar columnas → copiar los 15 valores → recrear
  funciones → borrar), y se corren todos los `tests/integration/intervenciones*.sql` adaptados. Antes de correrlo
  se muestra el SQL.
- **F-40 a RHF** (≈1.400 líneas, filas dinámicas, fotos que se suben después de validar): se mantiene la regla
  «valida primero, sube después» y el mapeo de errores de `mensajes-f40.ts`; e2e `tests/e2e/intervenciones.spec.ts`
  debe pasar igual.
- **Tipos**: `database.types.ts` se parchea a mano (no regenerar entero).
- **Zod 4 + `@hookform/resolvers`**: se verifica la versión compatible al instalar.

## Puntos de control

Tras cada fase: `npx tsc --noEmit`, eslint, `npx vitest run`; tras A los SQL de integración; tras C y D el e2e de
intervenciones y prueba en Firefox (375 px y escritorio); tras F los milisegundos medidos con `next build && next start`.
