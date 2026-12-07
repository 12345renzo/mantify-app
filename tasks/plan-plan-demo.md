# Plan: plan Demo
Source spec: SPEC-plan-demo.md (approved 2026-12-07)

## Orden
1. **Base** (todo lo demás depende de esto): `planes.dias`, fila DEMO, `reactivar_empresa` (rechaza DEMO,
   cuenta solo activas, Demo→pago empieza hoy y cierra la Demo), alta con Demo atómica (empresa + membresía
   de 7 días, monto 0) en una función `security definer`.
2. **Dominio**: fin de membresía según `dias` del plan; regla «Demo solo en el alta»; inicio = hoy si la
   membresía vigente es Demo.
3. **Superadmin**: alta lista Demo; Renovar no la lista; textos «30 días» → duración del plan.
4. **Público y planificador**: `/planes` y `/tarifas` con la Demo; aviso «Tu prueba termina en N días»
   dentro de `AvisosPendientes` (dato desde `mis_pendientes`, sin viaje extra).
5. **Cierre**: tsc, vitest, pruebas SQL, e2e de empresas en Firefox (lo corre el usuario con sus claves).

## Riesgos
- `reactivar_empresa` y `registrar_pago_manual` se reescriben: se muestra el SQL antes y se guarda en
  `tests/integration/plan-demo.sql`.
- `mis_pendientes` cambia su tipo de retorno → `drop` + `create` (sin dependencias: solo la llama la app).
- El cálculo de inicio de la membresía se toca: pruebas unitarias de Estándar/Pro deben seguir iguales.
