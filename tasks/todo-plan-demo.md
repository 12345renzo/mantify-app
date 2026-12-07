# Tareas: plan Demo (SPEC-plan-demo.md)

- [x] D1 Base: `alter table planes add dias` (Estándar/Pro 30), insert DEMO (5, 0 USD, 7 días);
      `reactivar_empresa`: rechaza DEMO, cuenta solo ACTIVA, desde Demo empieza hoy y cierra la Demo;
      función de alta con Demo (empresa + membresía 7 días + pago 0) atómica; `mis_pendientes` + días de Demo.
  - Antes: mostrar SQL e impacto y esperar OK. Verify: `tests/integration/plan-demo.sql` (casos a–f).
- [x] D2 Dominio: `calcularFinMembresia(inicio, dias)`, inicio = hoy si viene de Demo, `planesParaRenovar` sin DEMO.
  - Verify: unit (Estándar/Pro sin cambios, Demo 7 días, Demo→pago mismo día, Renovar rechaza DEMO).
- [x] D3 Superadmin: alta con Demo (crea la membresía), Renovar sin Demo, textos con la duración del plan, aviso de cupo con activas.
  - Files: crear-empresa.ts, renovar-empresa.ts, modal-nueva-empresa.tsx, acciones-fila.tsx, repos.
- [x] D4 Público y planificador: Demo en `/planes` y `/tarifas`; aviso «Tu prueba gratis termina en N días».
  - Files: (publico)/planes/page.tsx, tarifas/page.tsx, avisos-pendientes.tsx, codigos-operaciones.ts, consultas.ts.
- [x] D5 Cierre: tsc, vitest, eslint, next build (2026-12-07 OK). Falta del usuario: e2e empresas (usuario); 375 px.
