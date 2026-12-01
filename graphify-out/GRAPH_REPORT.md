# Graph Report - mantify-app  (2026-12-01)

## Corpus Check
- 329 files · ~220,611 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 4, .ico 1, .css 1)

## Summary
- 2308 nodes · 8020 edges · 114 communities (105 shown, 9 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 145 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b3cbdd89`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- planes/page.tsx
- Result
- exportar.ts
- equipos/[id]/page.tsx
- modales-neumatico.tsx
- panel/page.tsx
- Casos de uso de plataforma
- err
- Estados y permisos de trabajos
- estilos.ts
- puede
- Spec: Mantify — Corte 10: Dashboard, bandeja y exportaciones — V1
- Acciones de trabajos
- Mantify · Módulo "Registro de intervenciones"
- Catalogos
- Dependencias de desarrollo
- trabajos-repositorio.ts
- Variables de entorno
- intervenciones/[id]/page.tsx
- neumaticos/application/repositorios.ts
- err
- equipos/domain/importacion.ts
- Spec: Mantify — Registro de intervenciones (renombre de Paradas + formato F-40)
- fechas.ts
- fotos.ts
- formulario-f40.tsx
- database.types.ts
- intervenciones-repositorio.ts
- Configuracion TypeScript
- personal/page.tsx
- react
- trabajos/application/casos-uso.ts
- pdf-documento.ts
- Cortes 07 a 11
- Roadmap y cortes Pro
- modales-trabajo.tsx
- Esqueleto
- preventivos/application/casos-uso.ts
- preventivos/actions.ts
- trabajos/page.tsx
- iconos.tsx
- Flujo correctivo (docs)
- equipos/actions.ts
- intervenciones/application/casos-uso.ts
- Membresia (docs)
- modales-preventivo.tsx
- empresas/[id]/page.tsx
- neumaticos/actions.ts
- Modal
- preventivos/[id]/page.tsx
- Estandares y base (docs)
- Catalogos y equipos (docs)
- Dependencias de produccion
- engrase/page.tsx
- tarifas/page.tsx
- Providers de la app
- Scripts npm
- Spec: Mantify — Corte 8: Engrase — V1
- Preventivos y paradas (docs)
- claveDe
- neumaticos/application/esquemas.ts
- permisos.ts
- engrase/application/casos-uso.ts
- inicio/page.tsx
- intervenciones/page.tsx
- Sesion y paginas protegidas (2)
- AGENTS.md
- reportes.ts
- README
- Config MCP
- Tareas: Corte 9 — Neumáticos
- reportes/infrastructure/index.ts
- Spec: Mantify — Corte 9: Neumáticos — V1
- identidad/application/consultas.ts
- neumaticos/application/casos-uso.ts
- Plan de implementación: Corte 8 — Engrase
- indicadores.ts
- preventivos-repositorio.ts
- tarjeta
- LectorNeumaticos
- Plan de implementación: Corte 10 — Dashboard, bandeja y exportaciones
- catalogos/application/casos-uso.ts
- intervenciones/actions.ts
- intervenciones/application/esquemas.ts
- obtenerActor
- Módulo "Registro de intervenciones" — Mantify
- dashboard.tsx
- modal-importar.tsx
- login-form.tsx
- intervenciones/domain/importacion.ts
- login/page.tsx
- vista-previa-pdf.ts
- plataforma/application/esquemas.ts
- boton-desactivar-cuenta.tsx
- Tareas: Registro de intervenciones
- intervenciones.spec.ts
- plataforma/application/consultas.ts
- Tareas: Corte 10 — Dashboard, bandeja y exportaciones
- LectorIntervenciones
- neumaticos.spec.ts
- cuentas.spec.ts
- reportes.spec.ts
- trabajos.spec.ts
- Plan: Registro de intervenciones (renombre de Paradas + F-40)
- obtener-dashboard.ts
- xlsx.ts
- intervenciones-f40.spec.ts
- orden-bandeja.ts
- engrase.spec.ts
- IconoCandado
- costos.ts
- @playwright/test
- CLAUDE.md

## God Nodes (most connected - your core abstractions)
1. `DomainError` - 133 edges
2. `err()` - 133 edges
3. `ok()` - 131 edges
4. `Result` - 123 edges
5. `obtenerActor` - 90 edges
6. `exigirPermiso()` - 67 edges
7. `react` - 64 edges
8. `Modal()` - 62 edges
9. `hoyEn()` - 59 edges
10. `next` - 58 edges

## Surprising Connections (you probably didn't know these)
- `14. Modelo de datos` --references--> `conFotos()`  [INFERRED]
  cortes/mejora1.md → src/app/(app)/trabajos/modales-trabajo.tsx
- `3.1 Dashboard (Server Components, una tarjeta por indicador)` --references--> `puede()`  [INFERRED]
  SPEC-corte10-dashboard-exportaciones.md → src/modules/identidad/domain/permisos.ts
- `F2 — Permisos y visibilidad` --references--> `puede()`  [INFERRED]
  tasks/todo-intervenciones.md → src/modules/identidad/domain/permisos.ts
- `3.2 Reglas de dominio (puras)` --references--> `saludCubierta()`  [INFERRED]
  SPEC-corte9-neumaticos.md → src/modules/neumaticos/domain/salud.ts
- `2. Lo que ya existe (cortes 1 a 9)` --references--> `hoyEn()`  [INFERRED]
  SPEC-corte10-dashboard-exportaciones.md → src/shared/kernel/fechas.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Ciclo correctivo** — cortes_05_backlogs_ot_rm_firmas_flujo_correctivo, cortes_05_backlogs_ot_rm_firmas_maquina_estados, cortes_05_backlogs_ot_rm_firmas_firmas [EXTRACTED 1.00]
- **Flujo sin senal Pro** — cortes_12_sin_senal_pro_electricsql, cortes_12_sin_senal_pro_conflictos_version, cortes_12_sin_senal_pro_cola_offline [EXTRACTED 1.00]

## Communities (114 total, 9 thin omitted)

### Community 0 - "planes/page.tsx"
Cohesion: 0.19
Nodes (15): FUNCIONES, GARANTIAS, metadata, PlanesPage(), TarjetasCargando(), TarjetasPlanes(), CambiarTema(), leerTema() (+7 more)

### Community 1 - "Result"
Cohesion: 0.10
Nodes (7): 7. Estilo de código, CuentasRepositorio, PersonasRepositorio, ServicioAuth, RolEmpresa, Result, Decisiones

### Community 2 - "exportar.ts"
Cohesion: 0.18
Nodes (14): EquipoFila, DEFINICION, exportarExcelModulo(), exportarOrdenPdf(), exportarRespaldo(), fechaHora(), FilasDe, hojasModulo() (+6 more)

### Community 3 - "equipos/[id]/page.tsx"
Cohesion: 0.18
Nodes (22): CatalogosPage(), Contenido(), metadata, Dato(), Ficha(), metadata, BotonMovilizacion(), opcionesEquipo() (+14 more)

### Community 4 - "modales-neumatico.tsx"
Cohesion: 0.13
Nodes (41): Mapa(), metadata, Dato(), Detalle(), metadata, Accion, ConModal(), Entrada() (+33 more)

### Community 5 - "panel/page.tsx"
Cohesion: 0.21
Nodes (19): BotonNuevaEmpresa(), BotonNuevaEmpresaCargando(), EmpresasPage(), metadata, TablaEmpresas(), ESTADOS_RESUMEN, LEYENDA, metadata (+11 more)

### Community 6 - "Casos de uso de plataforma"
Cohesion: 0.18
Nodes (20): cambiarPrecioPlan(), crearEmpresa(), darDeBajaEmpresa(), editarEmpresa(), renovarEmpresa(), DatosEmpresa, EmpresaParaMembresia, EmpresasRepositorio (+12 more)

### Community 7 - "err"
Cohesion: 0.11
Nodes (42): 7. Estilo de código, CAMPOS_PERSONA, MENSAJES_CUENTA, cambiarActivoElemento(), guardarElemento(), listarCatalogo(), empresaDeTrabajo(), exigirPermiso() (+34 more)

### Community 8 - "Estados y permisos de trabajos"
Cohesion: 0.11
Nodes (19): puedeValidar(), fuenteOrden(), verTrabajo(), crearBacklogSchema, validarSchema, ContextoTransicion, ESTADOS_BACKLOG, EventoBacklog (+11 more)

### Community 9 - "estilos.ts"
Cohesion: 0.14
Nodes (22): cambiarRolAction(), EstadoIdentidad, FormularioPersona(), ModalPersona(), FormPersona(), FormRol(), ModalEditarPersona(), ModalRolCuenta() (+14 more)

### Community 10 - "puede"
Cohesion: 0.19
Nodes (19): AppShell(), MenuCargando(), MenuConRuta(), MenuModulos(), SENAL, ShellContexto, Ubicacion(), AvisoClave() (+11 more)

### Community 11 - "Spec: Mantify — Corte 10: Dashboard, bandeja y exportaciones — V1"
Cohesion: 0.10
Nodes (19): 10. Criterios de éxito, 11. Diferencias con `cortes/10` (para que las apruebes), 12. Diferido (V2), 13. Decisiones aprobadas, 1. Objetivo, 2. Lo que ya existe (cortes 1 a 9), 3.1 Dashboard (Server Components, una tarjeta por indicador), 3.2 Bandeja de pendientes (+11 more)

### Community 12 - "Acciones de trabajos"
Cohesion: 0.28
Nodes (19): GET(), abrirOtAction(), CAMPOS_BACKLOG, cerrarReporteAction(), crearBacklogAction(), editarBacklogAction(), errorTrabajo(), estadoRequisicionAction() (+11 more)

### Community 13 - "Mantify · Módulo "Registro de intervenciones""
Cohesion: 0.05
Nodes (37): 10. Acciones sobre cada intervención, 11.1 📄 PDF día – *Reporte diario de mantenimiento*, 11.2 📊 Excel – *Exportar reporte de mantenimiento*, 11. Reportes y exportaciones, 12. Importación desde Excel, 13. Efectos sobre otros módulos, 14. Modelo de datos, 15. Catálogos (+29 more)

### Community 14 - "Catalogos"
Cohesion: 0.11
Nodes (27): cambiarActivoAction(), EstadoCatalogo, guardarElementoAction(), primerError(), valoresDe(), CampoFormulario(), FormElemento(), CambiarActivoEntrada (+19 more)

### Community 15 - "Dependencias de desarrollo"
Cohesion: 0.10
Nodes (26): eslintConfig, devDependencies, eslint@^9, eslint-config-next@16.4.6, eslint-config-prettier@^10.1.8, prettier@^3.10.1, tailwindcss@4.3.3, @tailwindcss/turbopack@4.3.3 (+18 more)

### Community 16 - "trabajos-repositorio.ts"
Cohesion: 0.08
Nodes (13): datosBacklog, DatosBacklog, BacklogDetalle, BacklogFila, EstadoRequisicion, LectorTrabajos, OpcionesTrabajo, TrabajosRepositorio (+5 more)

### Community 17 - "Variables de entorno"
Cohesion: 0.17
Nodes (14): @supabase/ssr@^0.12.7, @supabase/ssr, register(), config, PROTEGIDAS, proxy(), check(), getPublicEnv() (+6 more)

### Community 18 - "intervenciones/[id]/page.tsx"
Cohesion: 0.14
Nodes (20): Dato(), Detalle(), ETAPA, EVENTO, FirmaConUrl(), FormularioF40(), Foto, Fotos() (+12 more)

### Community 19 - "neumaticos/application/repositorios.ts"
Cohesion: 0.09
Nodes (18): DesmontarEntrada, MedirEntrada, MontarEntrada, NeumaticoEntrada, RecaparEntrada, RotarEntrada, EquipoNeumaticos, EventoNeumatico (+10 more)

### Community 20 - "err"
Cohesion: 0.07
Nodes (41): vitest, BASE, crearCatalogosRepositorio(), cambiarMovilizacion(), crearEquipo(), editarEquipo(), listarEquipos(), registrarLectura() (+33 more)

### Community 21 - "equipos/domain/importacion.ts"
Cohesion: 0.09
Nodes (26): DatosEquipo, importarEquipos(), MOTIVO_BASE, EquiposRepositorio, LectorExcel, CODIGO_VALIDO, normalizarCodigo(), ALIAS (+18 more)

### Community 22 - "Spec: Mantify — Registro de intervenciones (renombre de Paradas + formato F-40)"
Cohesion: 0.06
Nodes (30): 10. Criterios de aceptación, 11. Límites, 12. Permisos actuales de Paradas (revisados), 13. Diferencias con el documento original (a propósito), 14. Preguntas abiertas, 1. Objetivo, 2. Decisiones tomadas, 3.1 Borrar los datos actuales (+22 more)

### Community 23 - "fechas.ts"
Cohesion: 0.18
Nodes (13): 2. Lo que ya existe (cortes 1 a 7), mesUrl, IntervencionRanking, esPlanificado(), generaEngrase(), PLANIFICADOS, calcularInicioNuevaMembresia(), fecha() (+5 more)

### Community 24 - "fotos.ts"
Cohesion: 0.19
Nodes (13): EstadoBacklog, ascii(), MAX_BYTES_IMAGEN, MAX_FOTOS, MAX_LADO, medidasImagen(), MIN_FIRMA, tipoImagen() (+5 more)

### Community 25 - "formulario-f40.tsx"
Cohesion: 0.13
Nodes (15): Antes de terminar un cambio, De dónde sale la lentitud, Reglas, Rendimiento: leer antes de escribir código, BacklogOt, conFotosF40(), ETAPA, Modo (+7 more)

### Community 26 - "database.types.ts"
Cohesion: 0.17
Nodes (11): CompositeTypes, Constants, Database, DatabaseWithoutInternals, DefaultSchema, Enums, Json, Tables (+3 more)

### Community 27 - "intervenciones-repositorio.ts"
Cohesion: 0.15
Nodes (16): TipoParada, EstadoFinal, EstadoIntervencion, EstadoVb, ResultadoImportacion, aIntervencion(), crearLectorIntervenciones(), Detalle (+8 more)

### Community 28 - "Configuracion TypeScript"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 29 - "personal/page.tsx"
Cohesion: 0.18
Nodes (28): CuentasEmpresa(), mensajeError(), asignarPersonaAction(), crearCuentaAction(), crearPersonaAction(), darBajaAction(), desactivarCuentaAction(), editarPersonaAction() (+20 more)

### Community 30 - "react"
Cohesion: 0.15
Nodes (20): react, cambiarClaveAction(), CAMPOS, FormularioClave(), ModalClave(), Ficha(), ModalFicha(), VINCULO (+12 more)

### Community 31 - "trabajos/application/casos-uso.ts"
Cohesion: 0.12
Nodes (31): abrirOrdenTrabajo(), cerrarReporte(), contexto(), crearBacklog(), crearRequisicion(), editarBacklog(), guardarMiFirma(), noEncontrado() (+23 more)

### Community 32 - "pdf-documento.ts"
Cohesion: 0.12
Nodes (19): ETAPA, hora(), horas(), nf, pdfF40(), TIPOS, A4, DocumentoPdf (+11 more)

### Community 33 - "Cortes 07 a 11"
Cohesion: 0.17
Nodes (12): UNIQUE (empresa_id, id_importacion) para importar sin duplicar, Ranking de fallas por paradas no planificadas, Reportes diario (PDF) y mensual (Excel), Umbral por vencer configurable (porcentaje, horas o dias), Indices unicos parciales garantizan una cubierta por posicion, Neumaticos: montaje, medicion, rotacion, recapado, Salud de cubierta: cambiar, alerta, medir, OK, Dashboard por rol con vistas de base (+4 more)

### Community 34 - "Roadmap y cortes Pro"
Cohesion: 0.17
Nodes (13): Cola offline y /api/sync con idempotencia, ElectricSQL en Railway, replicacion logica con Supabase, Revisar LICENSE de ElectricSQL antes de empezar, Formulas en domain, no en SQL, Verificacion de plan Pro en el servidor, Cobro manual por transferencia; sin cobro antes de cerrar el corte, Terminos, privacidad y comprobantes SUNAT, Ley 29733 de proteccion de datos personales (+5 more)

### Community 35 - "modales-trabajo.tsx"
Cohesion: 0.17
Nodes (36): EJEMPLO, FormAviso(), FormPlan(), FormRegistrar(), SelectorGrasa(), SinGrasas(), FormLectura(), FormEliminar() (+28 more)

### Community 36 - "Esqueleto"
Cohesion: 0.33
Nodes (10): EmpresaPage(), Esqueleto(), EngraseEquipoPage(), EquipoPage(), IntervencionPage(), MapaPage(), CubiertaPage(), TarifasPage() (+2 more)

### Community 37 - "preventivos/application/casos-uso.ts"
Cohesion: 0.10
Nodes (32): contexto(), ejecutarPreventivo(), generarBacklogDesdeObservacion(), importarPreventivos(), MOTIVO_BASE, noEncontrado(), reprogramarPreventivo(), validarPreventivo() (+24 more)

### Community 38 - "preventivos/actions.ts"
Cohesion: 0.17
Nodes (20): CAMPOS_PROGRAMAR, ejecutarAction(), errorPreventivo(), EstadoImportacion, EstadoPreventivo, json(), MENSAJES, MENSAJES_ARCHIVO (+12 more)

### Community 39 - "trabajos/page.tsx"
Cohesion: 0.16
Nodes (18): Bandeja(), esVista(), metadata, TrabajosPage(), uno(), VISTAS, sanearBusqueda(), listarTrabajos() (+10 more)

### Community 40 - "iconos.tsx"
Cohesion: 0.12
Nodes (17): ErrorPanel(), GrupoNav, ItemNav, ROLES_EMPRESA, SOLO_SUPERADMIN, IconoBloqueado, IconoCatalogo, IconoEscudoAlerta (+9 more)

### Community 41 - "Flujo correctivo (docs)"
Cohesion: 0.14
Nodes (14): Nadie valida su propio cierre, salvo planificador autorizado, Codigos secuenciales BKL-, OT-AAAA-, RM-AAAA- (siguiente_codigo), Firmas: sin firma no se cierra; reabrir las invalida, Flujo correctivo: backlog, OT, RM, validacion, Cierre con clave de idempotencia y bloqueo de fila, Maquina de estados transicionar(estado, evento, rol, esPropio), Requisicion (RQ) con prefijo de empresa, Actividad OBSERVADO genera backlog origen PREVENTIVO (+6 more)

### Community 42 - "equipos/actions.ts"
Cohesion: 0.08
Nodes (38): CAMPOS, crearEquipoAction(), editarEquipoAction(), errorEquipo(), EstadoEquipo, EstadoImportacion, lecturaAction(), MENSAJES_ARCHIVO (+30 more)

### Community 43 - "intervenciones/application/casos-uso.ts"
Cohesion: 0.12
Nodes (37): sharp@^0.35.6, sharp, aplicarRevision(), backlogDesdeHallazgo(), cerrarIntervencion(), cerrarOtConReporte(), contexto(), darVbIntervencion() (+29 more)

### Community 44 - "Membresia (docs)"
Cohesion: 0.16
Nodes (12): Funcion empresa_activa() usada por RLS, Bloqueo de login 3 intentos / 30 s en memoria, Membresia 30 dias con 3 de gracia y estados AL_DIA..INACTIVA, Modulo plataforma (superadmin), Pagos manuales registrados por superadmin, Validacion de RUC de 11 digitos unico, Cupo de cuentas por plan: Estandar 10, Pro 25, Matriz de permisos puede(rol, accion, recurso) (+4 more)

### Community 45 - "modales-preventivo.tsx"
Cohesion: 0.18
Nodes (15): backlogObservacionAction(), importarAction(), Cifra(), COLUMNAS, FormBacklogObservacion(), FormImportar(), ModalBacklogObservacion(), ModalImportar() (+7 more)

### Community 46 - "empresas/[id]/page.tsx"
Cohesion: 0.17
Nodes (20): AccionesFila(), FormBaja(), FormEditar(), FormRenovar(), Pie(), EstadoFormulario, Dato(), Detalle() (+12 more)

### Community 47 - "neumaticos/actions.ts"
Cohesion: 0.23
Nodes (22): campos(), desmontarAction(), ejecutar(), errorNeumatico(), EstadoNeumaticoForm, guardarNeumaticoAction(), medirAction(), MENSAJES (+14 more)

### Community 48 - "Modal"
Cohesion: 0.17
Nodes (27): BotonActivo(), FormActivo(), ModalElemento(), OpcionCategoria, ModalAviso(), ModalLectura(), ModalEliminar(), ModalF40() (+19 more)

### Community 49 - "preventivos/[id]/page.tsx"
Cohesion: 0.11
Nodes (32): Dato(), Detalle(), horas(), metadata, nf, PreventivoPage(), Seccion(), ModalEjecutar() (+24 more)

### Community 50 - "Estandares y base (docs)"
Cohesion: 0.22
Nodes (11): Capas por modulo: domain, application, infrastructure, ui, CI: lint, tipos, pruebas, npm audit, Dependabot, DomainError con codigo y Result, Next.js App Router + Tailwind + Vitest + Playwright + Supabase CLI, Autenticacion Supabase Auth sin MFA, Autorizacion: RLS denegar por defecto y doble barrera, Calidad de codigo senior (TS estricto, ADR), Guardia defineAction / defineRoute (pipeline de 11 pasos) (+3 more)

### Community 51 - "Catalogos y equipos (docs)"
Cohesion: 0.19
Nodes (11): Catalogos editables por empresa con seeds, categorias_equipo con tipo_medidor y nombre_flota, Regla: catalogo en uso se desactiva, no se borra, Correccion a la baja solo planificador con motivo y auditoria, Equipos: estado_operativo y estado_movilizacion, Horometro solo sube (dominio + trigger), Importacion Excel de equipos con errores por fila, Engrase: estados calculados al leer (+3 more)

### Community 52 - "Dependencias de produccion"
Cohesion: 0.13
Nodes (15): dependencies, fflate@0.8.3, lucide-react@^1.75.0, next@16.4.6, react@19.3.0, react-dom@19.3.0, read-excel-file@9.3.14, server-only@^0.0.1 (+7 more)

### Community 53 - "engrase/page.tsx"
Cohesion: 0.18
Nodes (22): Encabezado(), Detalle(), metadata, ModalPlan(), ModalRegistrar(), EngrasePage(), esEstado(), Lista() (+14 more)

### Community 54 - "tarifas/page.tsx"
Cohesion: 0.36
Nodes (6): cambiarPrecioAction(), EstadoPrecio, metadata, Planes(), PrecioForm(), cambiarPrecioSchema

### Community 55 - "Providers de la app"
Cohesion: 0.24
Nodes (7): @tanstack/react-query@^5.108.0, @tanstack/react-query, geistMono, geistSans, metadata, RootLayout(), QueryProvider()

### Community 56 - "Scripts npm"
Cohesion: 0.20
Nodes (10): scripts, build, dev, format, format:check, lint, start, test (+2 more)

### Community 57 - "Spec: Mantify — Corte 8: Engrase — V1"
Cohesion: 0.11
Nodes (18): 10. Límites, 11. Diferencias con el corte 8, 12. Diferido, 13. Decisiones, 14. Construido (2026-11-25), 15. Antes de empezar, 16. Sugerencias para cortes anteriores (fuera de este corte), 1. Objetivo (+10 more)

### Community 58 - "Preventivos y paradas (docs)"
Cohesion: 0.25
Nodes (8): motivos_parada: MCI no planificado, PM1-PM4 planificados, Duracion con cruce de medianoche suma 24 h, Fechas del servidor deciden vencimiento, no el cliente, Preventivos PM1-PM4 con alerta a 7 dias, Vencido no es estado guardado: se evalua al leer, Paradas con revision al cerrar (revisarCierre), Proyeccion de desgaste (Pro, implementada aqui), Indicadores Pro: disponibilidad, MTTR, MTBF, Pareto

### Community 59 - "claveDe"
Cohesion: 0.33
Nodes (3): claveDe(), entrar(), entrar()

### Community 60 - "neumaticos/application/esquemas.ts"
Cohesion: 0.12
Nodes (19): decimal(), desmontarSchema, DESTINOS, id, medida, medirSchema, montarSchema, neumaticoSchema (+11 more)

### Community 61 - "permisos.ts"
Cohesion: 0.18
Nodes (12): Accion, ESCRIBIR, LEER, MATRIZ, Recurso, Rol, ROLES, TODO (+4 more)

### Community 62 - "engrase/application/casos-uso.ts"
Cohesion: 0.05
Nodes (67): configurarAvisoAction(), errorEngrase(), EstadoEngraseForm, guardarPlanAction(), MENSAJES, primerError(), registrarAction(), terminar() (+59 more)

### Community 63 - "inicio/page.tsx"
Cohesion: 0.27
Nodes (10): Contenido(), InicioPage(), metadata, Modulos(), NAVEGACION, veItem(), inicioDe(), IconoFlecha (+2 more)

### Community 64 - "intervenciones/page.tsx"
Cohesion: 0.10
Nodes (35): AccionesRegistro(), COLOR_MOTIVO(), Contenido(), ddmm(), esMes(), finDeMes(), IntervencionesPage(), MESES (+27 more)

### Community 65 - "Sesion y paginas protegidas (2)"
Cohesion: 0.50
Nodes (3): csp, nextConfig, securityHeaders

### Community 67 - "reportes.ts"
Cohesion: 0.16
Nodes (19): exportarDiario(), COLUMNAS_DIARIO, filaDiario(), hojaFormulario(), hojasMensual(), hora(), nf, pdfDiario() (+11 more)

### Community 71 - "Tareas: Corte 9 — Neumáticos"
Cohesion: 0.13
Nodes (14): Punto de control A, Punto de control B, Punto de control C, - [ ] T10. Cierre (S), Tareas: Corte 9 — Neumáticos, - [x] T1. Dominio y permisos (M), - [x] T2. Tablas, índices y RLS (M), - [x] T3. Stock de cubiertas (L, en dos pasos) (+6 more)

### Community 72 - "reportes/infrastructure/index.ts"
Cohesion: 0.14
Nodes (17): server-only, crearEngraseRepositorio(), crearLectorEngrase(), reposEngrase(), lectorExcel, EstadoNeumatico, Medidor, crearLectorNeumaticos() (+9 more)

### Community 73 - "Spec: Mantify — Corte 9: Neumáticos — V1"
Cohesion: 0.11
Nodes (18): 10. Límites, 11. Diferencias con el corte 9, 12. Diferido, 13. Decisiones aprobadas, 14. Construido (2026-11-25), 15. Antes de empezar, 1. Objetivo, 2. Lo que ya existe (cortes 1 a 8) (+10 more)

### Community 74 - "identidad/application/consultas.ts"
Cohesion: 0.18
Nodes (9): LectorIdentidad, MiPerfil, PersonaFila, Personal, verMiFicha(), Cupo, MotivoSinAcceso, nombreCompleto() (+1 more)

### Community 75 - "neumaticos/application/casos-uso.ts"
Cohesion: 0.18
Nodes (22): contexto(), definirPosiciones(), evaluar(), guardarNeumatico(), guardarUmbrales(), listarNeumaticos(), recaparNeumatico(), umbralesDe() (+14 more)

### Community 76 - "Plan de implementación: Corte 8 — Engrase"
Cohesion: 0.29
Nodes (6): Decisiones, Dependencias, Plan de implementación: Corte 9 — Neumáticos, Preguntas abiertas, Resumen, Riesgos

### Community 77 - "indicadores.ts"
Cohesion: 0.29
Nodes (14): SALUDES, mesDe(), obtenerDashboard(), backlogsPorCriticidad(), enMes(), horasDeTrabajo(), mesDe(), redondear() (+6 more)

### Community 78 - "preventivos-repositorio.ts"
Cohesion: 0.09
Nodes (22): DatosEjecucion, DatosProgramacion, LectorPreventivos, PreventivoDetalle, PreventivoFila, PreventivosRepositorio, ResultadoImportacion, Resultado (+14 more)

### Community 79 - "tarjeta"
Cohesion: 0.22
Nodes (9): Contenido(), metadata, NOMBRE, ReportesPage(), MAX_FILAS, ModuloExcel, MODULOS_EXCEL, cabeceraSeccion (+1 more)

### Community 81 - "Plan de implementación: Corte 10 — Dashboard, bandeja y exportaciones"
Cohesion: 0.33
Nodes (5): Dependencias, Plan de implementación: Corte 10 — Dashboard, bandeja y exportaciones, Preguntas abiertas, Resumen, Riesgos

### Community 82 - "catalogos/application/casos-uso.ts"
Cohesion: 0.20
Nodes (9): CatalogosRepositorio, Elemento, CodigoCatalogo, Valores, unaFila(), errorEn(), fakes(), form() (+1 more)

### Community 83 - "intervenciones/actions.ts"
Cohesion: 0.17
Nodes (28): backlogHallazgoAction(), cerrarAction(), cerrarOtAction(), editarAction(), eliminarAction(), errorIntervencion(), EstadoImportacion, EstadoIntervencion (+20 more)

### Community 84 - "intervenciones/application/esquemas.ts"
Cohesion: 0.05
Nodes (37): BacklogHallazgoEntrada, backlogHallazgoSchema, CAUSAS_RAIZ, CerrarOtEntrada, cerrarOtSchema, DatosF40, DatosInicio, decimalOpcional (+29 more)

### Community 85 - "obtenerActor"
Cohesion: 0.21
Nodes (18): next, zod, descargar(), ESTADO, GET(), GET(), GET(), GET() (+10 more)

### Community 86 - "Módulo "Registro de intervenciones" — Mantify"
Cohesion: 0.12
Nodes (16): 1. Flujo general, 2. Roles y permisos, 3.1 Tarjeta de intervención, 3. Pantalla principal (lista de intervenciones), 4.1 Modal "🛑 Iniciar parada" (ancho 38rem), 4.2 Modal "📝 Registro de intervención · Reporte de mantenimiento" (ancho 46rem), 4.3 Validaciones al guardar (en este orden), 4.4 Qué pasa al guardar (+8 more)

### Community 87 - "dashboard.tsx"
Cohesion: 0.20
Nodes (14): Panel(), Dashboard, Bandeja(), Bloque(), BloqueFlota(), Cifra, COLUMNAS, DashboardGestion() (+6 more)

### Community 88 - "modal-importar.tsx"
Cohesion: 0.53
Nodes (5): importarAction(), Cifra(), COLUMNAS, FormImportar(), ModalImportar()

### Community 89 - "login-form.tsx"
Cohesion: 0.22
Nodes (12): cerrarSesion(), iniciarSesion(), ResultadoLogin, BotonIngresar(), ERRORES_URL, LoginForm(), enviar(), loginSchema (+4 more)

### Community 90 - "intervenciones/domain/importacion.ts"
Cohesion: 0.16
Nodes (17): HOROMETRO_MAX, aMs(), esFechaHora(), FechaHora, ALIAS, Campo, clave(), ErrorFila (+9 more)

### Community 91 - "login/page.tsx"
Cohesion: 0.29
Nodes (8): LoginPage(), metadata, PUNTOS, IconoCalendario, IconoEquipo, IconoLlave, IconoReloj, Logo()

### Community 92 - "vista-previa-pdf.ts"
Cohesion: 0.18
Nodes (15): MENSAJES, bajar(), pdfVistaPrevia(), precargarFirmaPdf(), VistaPreviaEntrada, vistaPreviaSchema, IntervencionDetalle, OpcionesIntervencion (+7 more)

### Community 93 - "plataforma/application/esquemas.ts"
Cohesion: 0.18
Nodes (17): CAMPOS_EMPRESA, crearEmpresaAction(), darDeBajaAction(), editarEmpresaAction(), primerError(), renovarEmpresaAction(), valoresDe(), CambiarPrecioEntrada (+9 more)

### Community 94 - "boton-desactivar-cuenta.tsx"
Cohesion: 0.27
Nodes (8): BotonDesactivarCuenta(), Dato(), Estado, Formulario(), BotonPersona(), Dato(), Estado, Formulario()

### Community 95 - "Tareas: Registro de intervenciones"
Cohesion: 0.20
Nodes (9): Al cerrar, F0 — Renombre y limpieza (sin cambiar reglas), F1 — Catálogos de prueba, F2 — Permisos y visibilidad, F3 — Formato F-40 y V°B°, F4 — PDF con imágenes, F5 — Cierre de OT y Engrase, F6 — Reportes, importación, WhatsApp (+1 more)

### Community 96 - "intervenciones.spec.ts"
Cohesion: 0.29
Nodes (3): entrar(), ir(), motivo()

### Community 97 - "plataforma/application/consultas.ts"
Cohesion: 0.14
Nodes (13): DetalleEmpresa, EmpresaResumen, LectorPlataforma, PagoRegistrado, Plan, DIAS_AVISO_POR_VENCER, empresaActiva(), ESTADOS_MEMBRESIA (+5 more)

### Community 98 - "Tareas: Corte 10 — Dashboard, bandeja y exportaciones"
Cohesion: 0.14
Nodes (13): 14. Construido (2026-11-26), armarBandeja(), atraso(), Punto de control A, Punto de control B, Tareas: Corte 10 — Dashboard, bandeja y exportaciones, - [x] T1. Dominio puro (M), - [x] T2. Funciones de lectura en la base (M) (+5 more)

### Community 100 - "neumaticos.spec.ts"
Cohesion: 0.32
Nodes (4): entrar(), ir(), irAFila(), irAlMapa()

### Community 101 - "cuentas.spec.ts"
Cohesion: 0.33
Nodes (3): fila(), irAFila(), SELLO

### Community 102 - "reportes.spec.ts"
Cohesion: 0.47
Nodes (4): cifra(), contador(), entrar(), numero()

### Community 103 - "trabajos.spec.ts"
Cohesion: 0.31
Nodes (5): entrar(), firmaDesdePerfil(), registrarFirma(), jpg(), png()

### Community 104 - "Plan: Registro de intervenciones (renombre de Paradas + F-40)"
Cohesion: 0.40
Nodes (4): Orden y dependencias, Plan: Registro de intervenciones (renombre de Paradas + F-40), Puntos de control con el usuario (prueba en Firefox), Riesgos

### Community 105 - "obtener-dashboard.ts"
Cohesion: 0.17
Nodes (12): Salud, Base, DatosDashboard, flotaDe(), FuentesDashboard, LectorDashboard, TOP_FALLAS, EntradaBandeja (+4 more)

### Community 106 - "xlsx.ts"
Cohesion: 0.43
Nodes (7): Celda, columna(), crearXlsx(), Hoja, hojaXml(), neutralizar(), xml()

### Community 108 - "orden-bandeja.ts"
Cohesion: 0.33
Nodes (6): ItemBandeja, ordenarBandeja(), PESO, peso(), TipoBandeja, TIPOS_BANDEJA

### Community 109 - "engrase.spec.ts"
Cohesion: 0.47
Nodes (4): abrirEquipo(), entrar(), fila(), ir()

### Community 110 - "IconoCandado"
Cohesion: 0.70
Nodes (4): Copiable(), Credenciales(), IconoCandado, IconoCheck

### Community 111 - "costos.ts"
Cohesion: 0.67
Nodes (3): costoPorHora(), PuntoDesgaste, redondear()

## Knowledge Gaps
- **34 isolated node(s):** `UNIQUE (empresa_id, id_importacion) para importar sin duplicar`, `Reportes diario (PDF) y mensual (Excel)`, `Umbral por vencer configurable (porcentaje, horas o dias)`, `Indices unicos parciales garantizan una cubierta por posicion`, `Exportaciones PDF, Excel, JSON` (+29 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 641 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Result` connect `Result` to `exportar.ts`, `Casos de uso de plataforma`, `err`, `Estados y permisos de trabajos`, `Acciones de trabajos`, `trabajos-repositorio.ts`, `neumaticos/application/repositorios.ts`, `err`, `equipos/domain/importacion.ts`, `fotos.ts`, `trabajos/application/casos-uso.ts`, `preventivos/application/casos-uso.ts`, `preventivos/actions.ts`, `equipos/actions.ts`, `intervenciones/application/casos-uso.ts`, `neumaticos/actions.ts`, `engrase/application/casos-uso.ts`, `reportes/infrastructure/index.ts`, `identidad/application/consultas.ts`, `neumaticos/application/casos-uso.ts`, `preventivos-repositorio.ts`, `catalogos/application/casos-uso.ts`, `intervenciones/actions.ts`, `intervenciones/application/esquemas.ts`, `obtenerActor`, `plataforma/application/consultas.ts`, `obtener-dashboard.ts`?**
  _High betweenness centrality (0.080) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `DomainError` (e.g. with `7. Estilo de código` and `7. Estilo de código`) actually correct?**
  _`DomainError` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `UNIQUE (empresa_id, id_importacion) para importar sin duplicar`, `Reportes diario (PDF) y mensual (Excel)`, `Umbral por vencer configurable (porcentaje, horas o dias)` to the rest of the system?**
  _34 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Result` be split into smaller, more focused modules?**
  _Cohesion score 0.10098522167487685 - nodes in this community are weakly interconnected._
- **Why does `DomainError` connect `err` to `Result`, `exportar.ts`, `Casos de uso de plataforma`, `Estados y permisos de trabajos`, `Acciones de trabajos`, `trabajos-repositorio.ts`, `err`, `equipos/domain/importacion.ts`, `fotos.ts`, `intervenciones-repositorio.ts`, `trabajos/application/casos-uso.ts`, `preventivos/application/casos-uso.ts`, `preventivos/actions.ts`, `equipos/actions.ts`, `intervenciones/application/casos-uso.ts`, `neumaticos/actions.ts`, `engrase/application/casos-uso.ts`, `reportes/infrastructure/index.ts`, `identidad/application/consultas.ts`, `neumaticos/application/casos-uso.ts`, `indicadores.ts`, `catalogos/application/casos-uso.ts`, `intervenciones/actions.ts`, `obtener-dashboard.ts`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Result` (e.g. with `7. Estilo de código` and `7. Estilo de código`) actually correct?**
  _`Result` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `modales-neumatico.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13429951690821257 - nodes in this community are weakly interconnected._