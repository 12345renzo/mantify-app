# Spec Delta: Registro de intervenciones — mejora 3 (formulario, PDF con logo, avisos y velocidad)

Status: approved (2026-12-02), con las decisiones de abajo

Spec original: `SPEC-intervenciones.md` (módulo construido, sin commit). Esta delta solo describe lo que
cambia; todo lo demás (permisos, RLS, V°B°, reglas de motivo, Engrase, WhatsApp, Excel) se hereda tal cual.
Se aplican también `REQUISITOS.md` (antes `RENDIMIENTO.md`) y los patrones ya hechos en Equipos el 2026-12-02 (avisos, errores
bajo el campo, `sinReinicio`, `Esqueleto cargando`, filtros en el navegador, arreglo de `<select>` en Safari).

## Objetivo

Que el formulario F-40 sea más rápido de llenar y de corregir (en PC y en móvil), que el PDF salga con el
logo y el nombre de la empresa como el modelo `cortes/pdf/intervencion.pdf`, y que todo el módulo responda
en ≤ 1 s sin quitar ninguna validación ni permiso. Usuarios: técnico, supervisor, planificador y gerente.

## Comportamiento actual → nuevo, por tarea

### T1. Título del modal
- Hoy: título según el modo ("Registrar intervención"…) y descripción "Formato SGIF-FOR-MTTO-40 · Versión 00 · N° …".
- Nuevo: título **«Registro de intervención»** en los modos de registrar y editar, **sin descripción**.
  El N° del reporte (si ya existe) se sigue viendo dentro del formulario (sección 1–2), no en el título.

### T2. Horómetro de parada y de salida
- Hoy: solo se exige `horómetro salida ≥ horómetro parada` (en el dominio y al revisar).
- Nuevo, validado **en el navegador al escribir** (error debajo del campo 6 sin esperar a guardar) **y** en el
  servidor (Zod + dominio) **y** en la función SQL (para que no se salte desde fuera):
  - `horómetro de parada < horómetro de salida` → si no, error bajo el campo 6:
    «Debe ser mayor que el horómetro de parada (X)».
  - `salida − parada ≤ 24` → si no: «La diferencia con la parada no puede pasar de 24 (va: N)».
  - Solo al registrar o editar; las 90 filas que ya existen no se tocan (hoy 16 tienen salida ≤ parada y 2 pasan de 24).
- Sin librería nueva (no `react-hook-form`): el proyecto valida con Zod en el servidor y revisa en vivo con
  el `revisar()` que ya usa el F-40. Ver pregunta abierta 1.

### T3. Responsable de la parada (12) y de la demora (13)
- Hoy: dos selectores del catálogo `areas_responsables` (`area_parada_id`, `area_demora_id`).
- Nuevo: listas **fijas** con «Otros…» que abre un campo con su propia etiqueta (igual que «Otro motivo»):
  - 12. Responsable de la parada: Proveedor, Mantenimiento, Operador, Producción, Otros → «Otro responsable de la parada».
  - 13. Responsable de la demora: Camabaja, Logística, Mantenimiento, Proveedor, Producción, Contabilidad,
    Factor climático, Otros → «Otro responsable de la demora».
  - Con «Otros» el texto es obligatorio (3–80 caracteres).
- Datos: columnas nuevas `responsable_parada` / `responsable_parada_otro` y `responsable_demora` /
  `responsable_demora_otro` (texto con CHECK de los valores). Las 15 filas con área se pasan al valor de la lista
  que coincide por nombre, o a «Otros» con el nombre del área. `area_parada_id` / `area_demora_id` y el catálogo
  `areas_responsables` **se conservan** sin uso nuevo (ver pregunta abierta 3).
- PDF, Excel mensual e importación usan los campos nuevos (el PDF marca la X en la casilla, como el modelo).

### T4. Secciones 15 y 16
- Hoy: una sección «15–16» con tareas, observaciones y «Hallazgo».
- Nuevo: **15. Tareas realizadas** (sección propia) y **16. Observaciones generales** (sección propia, solo
  el campo de observaciones). El campo **Hallazgo se quita del formulario**.
- Si «Observaciones» tiene texto, aparece un checkbox **«Generar backlog»**. Es maqueta: se ve y se marca,
  pero **no se envía ni guarda nada**.
- Las 7 filas con hallazgo lo conservan (ver pregunta abierta 2).

### T5. Anexos (19)
- Hoy: siempre se muestra la subida de fotos.
- Nuevo: checkbox **«Tiene evidencia fotográfica»**. Desmarcado: no se muestra la subida ni se envía ninguna foto.
  Marcado: la subida de siempre. Al editar, sale marcado si ya hay fotos. Desmarcarlo con fotos ya guardadas
  pide confirmación y las quita al guardar. Las fotos ya eran opcionales: no cambia ninguna regla.

### T6. Móvil y Safari
- Modal F-40 usable a 375 px: una columna, casillas (motivo, sistema, tipo de parada) en rejilla que no
  desborda, tablas de tareas y materiales sin scroll horizontal de página, botones del pie siempre visibles.
- `<select>` que abren y no seleccionan en Safari móvil: el arreglo del `Modal` (2026-12-02) ya aplica a este
  modal; además se aplica `sinReinicio` para que un error no vacíe los selectores (el F-40 ya usa `alEnviar`, se unifica).

### T7. (No vino en el pedido; la numeración salta de 6 a 8.) Ver pregunta abierta 5.

### T8. Avisos, errores y carga
- Aviso (toast) en cada operación que sale bien: registrar, editar, cerrar, V°B° aprobado / observado, eliminar,
  crear backlog, importar Excel. Texto con el código: «Intervención RP-000123 registrada correctamente.»
- Errores que son de un campo, **debajo de ese campo** (ya hay mapeo en `mensajes-f40.ts`; se completa para que
  ninguno de campo quede al pie). Al guardar con errores, la vista baja al primer campo con error.
- Indicador de carga (círculo + texto) al entrar al módulo y al abrir el detalle, además del esqueleto.

### T9. PDF con logo y nombre de la empresa
- Base: columna nueva `empresas.logo_archivo_id` (o ruta en Storage, privada) con su política; el planificador
  sube o cambia el logo desde la ficha de la empresa («Cuenta → Empresa») y el superadmin desde `/empresas/[id]`.
  PNG/JPG/WebP, máx. 1 MB, se comprime.
- PDF: encabezado como el modelo — **logo a la izquierda**, al centro
  «SISTEMA DE GESTIÓN {NOMBRE DE LA EMPRESA} - REPORTE DE MANTENIMIENTO», a la derecha código del formato,
  vigencia y versión. Sin logo, la celda queda con el nombre de la empresa (como hoy).
- El resto del PDF sigue el diseño del modelo (bloques con cabecera azul oscuro, casillas con X, tabla de 12
  tareas y 10 materiales, firmas, página 2 de anexos con 2 fotos por fila y pie «formato | N° | código | estado | página»).
  Los datos salen del reporte que ya existe.

### T10. Velocidad
- Meta, medida con la app compilada en Firefox: lista, filtros (día/mes/búsqueda/estado/página), abrir el
  detalle, abrir el modal y cada acción ≤ 1 s; si alguna no llega por la latencia a Supabase (≈ 0,37 s por
  viaje), se informa con el número medido.
- Cómo: contar los viajes en serie de cada pantalla y acción y bajarlos (lectura en paralelo con `mi_acceso`
  como en Equipos, filtros en el navegador sobre lo ya cargado, datos del modal listos al abrir,
  `<Suspense>` para lo secundario).
- **Sin quitar** ninguna validación, regla de visibilidad por rol, RLS ni trigger.

## Criterios de aceptación

1. El modal se titula «Registro de intervención» y no tiene descripción.
2. Con parada 100 y salida 100, 90 o 125 no se puede guardar; el error sale bajo el campo 6 al escribir. 100 → 110 guarda.
   La misma regla falla si se llama a la función SQL directamente.
3. 12 y 13 son listas fijas con «Otros» + campo etiquetado; «Otros» vacío da error bajo su campo. El PDF marca la X correcta.
4. 15 y 16 son secciones separadas; no hay campo Hallazgo; con texto en 16 aparece «Generar backlog» y guardar no cambia nada por marcarlo.
5. Sin marcar «Tiene evidencia fotográfica» no aparece la subida y el reporte se guarda sin fotos.
6. A 375 px el modal no desborda; los `<select>` del F-40 eligen bien con la secuencia de eventos de Safari.
7. Cada operación muestra su aviso; los errores de campo salen debajo del campo; hay «Cargando…» al entrar y al abrir el detalle.
8. El PDF de una empresa con logo muestra logo + «SISTEMA DE GESTIÓN {EMPRESA} - REPORTE DE MANTENIMIENTO»; sin logo, no se rompe.
9. Tiempos medidos ≤ 1 s (o el número y la causa si no).
10. `npx tsc --noEmit`, `npx vitest run`, los SQL de `tests/integration/intervenciones*.sql` y los e2e de intervenciones pasan;
    nada de la spec original deja de funcionar.

## Límites (solo los que cambian)

- Siempre: validar T2 en navegador, servidor y SQL; cambios de base por SQL directo como el resto del proyecto
  (sin migraciones), avisando antes de correrlos; borrar los datos de prueba que se creen.
- Preguntar antes: borrar `hallazgo`, `area_parada_id`, `area_demora_id` o el catálogo `areas_responsables`;
  agregar dependencias (p. ej. `react-hook-form`).
- Nunca: dar funcionalidad al checkbox «Generar backlog» en esta versión; quitar validaciones para ganar velocidad.

## Fuera de alcance (después)

- «Generar backlog» funcional desde observaciones (hoy maqueta).
- Logo en otros PDF (reporte diario, OT) y en la interfaz de la app.
- Otros módulos (los patrones de T6/T8/T10 se llevan después).

## Decisiones del usuario (2026-12-02) — mandan sobre lo de arriba

1. **react-hook-form en todos los modales de Equipos y de Registro de intervenciones** (nueva dependencia
   aprobada: `react-hook-form` + `@hookform/resolvers`). El navegador valida con **los mismos esquemas Zod** del
   servidor (`zodResolver`); el servidor sigue validando igual (no se quita nada). Los errores del servidor
   (código repetido, horómetro, permisos de campo) entran con `setError` debajo de su campo. Esto reemplaza a
   `sinReinicio`/`alEnviar` (RHF no reinicia el formulario). Tareas, materiales y fotos del F-40 con `useFieldArray`.
2. **T2:** salida − parada **≥ 1** (nunca iguales) y **≤ 24**, y **solo si el equipo mide en HORAS**. En km solo
   se exige salida ≥ parada + 1.
3. **T3:** se borran de la base el catálogo `areas_responsables` y las columnas `area_parada_id` / `area_demora_id`
   (antes se pasan los 15 valores a las columnas nuevas). Se recrean las funciones que las usan:
   `_intervencion_guardar_f40`, `intervencion_detalle`, `intervenciones_reporte`, `importar_intervenciones`,
   `_tablas_respaldo`; sale también de la pantalla Catálogos.
4. **T4:** se borra la columna `hallazgo` de la base, con el botón «Crear backlog desde el hallazgo», su columna en
   el Excel mensual y en la importación. El checkbox «Generar backlog» de observaciones es solo maqueta.
5. **T7 no existe** (salto de numeración).
6. **T9:** el logo lo sube **solo el superadmin**, desde `/empresas/[id]`. El planificador no ve esa opción.
