# Plan: restablecer clave + códigos de operaciones + avisos
Spec: `SPEC-cuenta-codigos-operaciones.md` (approved 2026-12-07)

## Orden y dependencias
1. **Base** (nada depende de ella hacia atrás): columna `empresas.codigo_registro_intervencion`, función de guardado, validación en creación de intervención, respaldo.
2. **Códigos**: caso de uso + modal «Códigos de operaciones» + PDF/WhatsApp leen la columna + bloqueo al crear intervención.
3. **Restablecer clave**: independiente de 1–2; puede ir en paralelo.
4. **Avisos**: depende de 2 (flag de códigos) y usa el flag de clave/firma ya existente.

## Riesgos
- Tras desplegar, todas las empresas quedan en `EMPRESA SIN CODIGO` → nadie crea intervenciones hasta cargar el código (decidido).
- `alter table` en producción: mostrar SQL e impacto antes de ejecutar; columna nueva no rompe funciones existentes, pero revisar `pg_proc.prosrc` de la función que crea intervenciones y de `_tablas_respaldo`.
- Presupuesto de viajes: el flag de códigos debe salir en paralelo con lo que ya se carga en el layout.

## Checkpoints
Tras 1: SQL guardado en `tests/integration/`. Tras 2 y 3: `npx tsc --noEmit` + `npx vitest run`. Al final: e2e Firefox + medir con `next build && next start -p 3100`.
