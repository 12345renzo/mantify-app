# Spec Delta: Plan Demo (prueba gratis de 7 días)

Status: implemented (2026-12-07; falta e2e del usuario)

Base: `SPEC.md`, reglas de membresía del 2026-11-25 y `REQUISITOS.md` (esta delta solo cambia lo de abajo).

## Objetivo

Que una empresa pruebe Mantify gratis 7 días con hasta 5 cuentas, y luego pase a Estándar o Pro sin
perder lo que cargó. La Demo solo se elige al **crear** la empresa; al renovar solo salen Estándar y Pro.

## Estado actual (verificado el 2026-12-07)

- `planes`: Estándar (18 cuentas, 380 USD) y Pro (50 cuentas, 450 USD). Sin columna de duración.
- Toda membresía dura 30 días, fijo en el código (`DIAS_MEMBRESIA = 30`, `regla-nueva-membresia.ts`).
- Una empresa nueva nace **INACTIVA** (sin membresía) hasta que el superadmin la «Renueva».
- «Renovar» se permite desde «por vencer» (≤ 7 días) y la nueva membresía empieza el día siguiente
  al fin de la actual. El tope de cuentas es el menor entre el plan actual y el elegido.
- No se puede pasar a un plan que no cubra las cuentas (`reactivar_empresa`, MT001).
- La página pública `/planes`, `/tarifas`, el alta y la renovación listan los planes activos de la tabla.
- El planificador no ve hoy ningún aviso de su membresía (solo el superadmin, en el panel).

## Comportamiento nuevo

### A. Plan Demo
- Fila nueva en `planes`: código `DEMO`, nombre «Demo», 5 cuentas, precio 0.
- Columna nueva `planes.dias` (duración de la membresía): Demo 7, Estándar 30, Pro 30. El cálculo del fin
  usa la duración del plan elegido en vez del 30 fijo.
- Sin días de gracia: el día 8 la empresa queda sin acceso.

### B. La Demo solo en el alta
- Al **crear** la empresa, el superadmin elige Demo, Estándar o Pro. Con Demo, la membresía de 7 días
  (monto 0) se crea en el mismo momento: la empresa entra ya, sin pasar por «Renovar».
- «Renovar» **nunca** ofrece ni acepta la Demo (renovar = ya tuvo la Demo o ya eligió un plan): solo
  Estándar y Pro, para subir o bajar según sus cuentas. Se revisa en la app y en la base (`reactivar_empresa`).
- Una empresa no puede volver a darse de alta para otra Demo: el RUC es único.

### C2. Cupo: solo cuentas activas
- `reactivar_empresa` cuenta solo las cuentas **activas** para ver si el plan las cubre (hoy cuenta también
  las inactivas), igual que la app (`cupo`, aviso «este plan permite N» en Renovar).

### C. De Demo a pago
- El superadmin usa «Renovar» y elige Estándar o Pro. No se borra nada: equipos, intervenciones,
  personal y cuentas siguen.
- Al pasar de Demo a pago, el plan pagado **empieza al día siguiente del fin de la Demo**, igual que los
  planes de pago (cambio decidido el 2026-12-07; antes era el mismo día). Si la Demo ya venció, empieza hoy.
- Al crear la empresa, el plan elegido (Demo, Estándar o Pro) corre desde hoy; con Estándar/Pro se registra
  su pago (`tests/integration/alta-con-plan.sql`).

### D. Avisos
- `/planes` (público) muestra la Demo como «Prueba gratis 7 días · 5 accesos».
- El planificador de una empresa en Demo ve un aviso en todos los módulos:
  «Tu prueba gratis termina en N días» (el último día: «termina hoy»), con el texto de cómo pasar a un plan
  de pago. Va junto a los avisos pendientes (`AvisosPendientes`), sin viajes extra en serie.

## Criterios de éxito

- Alta con Demo: la empresa entra al instante, con 7 días y tope de 5 cuentas; la 6.ª cuenta se rechaza.
- El día 8 nadie de esa empresa entra; sus datos siguen en la base.
- Renovar desde Demo a Estándar/Pro: funciona, empieza el mismo día, tope 18/50 al instante, nada se borra.
- La Demo sale en el alta y no sale ni se acepta (app y base) al renovar.
- Una empresa con 6 cuentas activas y 20 inactivas puede renovar a Estándar (cuentan solo las activas).
- Estándar y Pro siguen igual: 30 días, gracia de 1 día, regla de cuentas.
- `/planes` muestra la Demo; el planificador en Demo ve los días que le quedan.
- No cambia: validaciones y permisos actuales; `tsc`, `vitest`, e2e de empresas en Firefox pasan.

## Límites (deltas)

- Preguntar antes: el `alter table planes`, el `insert` del plan, el cambio de `reactivar_empresa` y la creación de la membresía Demo en el alta
  (se muestra el SQL y su impacto antes de ejecutar).
- Nunca: borrar datos de una empresa al vencer la Demo; permitir una segunda Demo.

## Fuera de alcance (diferido)

- Que la empresa se registre sola desde `/planes` (hoy el alta es solo del superadmin).
- Cobro en línea: el pase a pago sigue siendo «Renovar» del superadmin.

## Preguntas abiertas

Ninguna: decididas el 2026-12-07 (Demo solo en el alta, pago desde el mismo día, cupo solo con cuentas activas).
