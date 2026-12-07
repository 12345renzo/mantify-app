# Tareas: 3 módulos de rendimiento en Registro de intervenciones (2026-12-06)

- [x] acceso-rls: `listarIntervenciones` lee el último año a la vez que revisa el permiso (`leerConPermiso`);
      la página pide acceso y lista en paralelo (antes: acceso → acceso → año, en serie).
- [x] cache-cliente: `GET /api/intervenciones` + `intervencionesCache.lista(consulta)`; la página hidrata la
      caché. Registrar, V°B°, eliminar e importar invalidan `["intervenciones"]`; en la lista ya no hay
      `router.refresh()` (el detalle y Trabajos siguen refrescando: `refrescar` por defecto).
- [x] tablas-compartidas: consulta en la URL con Zod (`consultaIntervencionesSchema`, `useConsultaUrl`),
      búsqueda automática (300 ms), pestañas, chips y tira como botones, vista Tabla con `TablaDatos`
      (celular: tarjetas), paginación de 10.
- [x] Igual que antes: Día/Mes/Todas, ◀ ▶, tira de 7 días, paradas abiertas, resumen del mes, PDF día,
      Excel, Por validar, Observados (sin paginar), botones de V°B° y Corregir.
- [x] Verificado: tsc, eslint, vitest 1223/1223, `next build`; GET sin sesión → 401.
- [ ] e2e en Firefox con las claves (intervenciones, intervenciones-f40, intervenciones-filtros) y medir.

Viajes en serie: página 1 (acceso ∥ año), cada filtro 1 (GET: sesión ∥ año).
Pendiente a futuro (shortcut en el código): paginar en la base si una empresa pasa de unos miles al año.
