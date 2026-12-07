# Tareas: Importar equipos con categorías y ubicaciones nuevas

- [x] I1: `crearXlsx` con `bloqueo` (sheetProtection + columnas sin bloqueo) y `listas` (dataValidation)
- [x] I2: Plantilla de 4 hojas (Instrucciones, Categorías, Ubicaciones, Equipos) con bloqueos y desplegables
- [x] I3: `lectorExcel.leerHojas` (todas las hojas por nombre; `leer` sigue igual para Intervenciones)
- [x] I4: Dominio: `formatoNombre`, nuevas de las hojas 2 y 3, filas con id (guardada) o nombre (nueva); límites
- [x] I5: `importar_flota` aplicada y probada con rollback (tests/integration/importar-flota.sql); tipos a mano
  - [x] `drop function importar_equipos(jsonb)` (OK del usuario, 2026-12-06)
- [x] I6: Caso de uso + modal: resumen con nuevas y columna Hoja; invalida equipos y catálogos
- [ ] I7: e2e `tests/e2e/equipos-importar.spec.ts` escrito; falta correrlo con las claves E2E (y medir)

Verificado: tsc, eslint, vitest 1218/1218, `next build`.
