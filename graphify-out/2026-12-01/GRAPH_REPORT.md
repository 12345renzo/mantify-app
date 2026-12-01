# Graph Report - mantify-app  (2026-11-30)

## Corpus Check
- 318 files · ~213,416 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 4, .ico 1, .css 1)

## Summary
- 2257 nodes · 7877 edges · 106 communities (99 shown, 7 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 140 edges (avg confidence: 0.85)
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
- react
- puede
- Spec: Mantify — Corte 10: Dashboard, bandeja y exportaciones — V1
- Acciones de trabajos
- Mantify · Módulo "Registro de intervenciones"
- Catalogos
- Dependencias de desarrollo
- trabajos-repositorio.ts
- Variables de entorno
- Esqueleto
- neumaticos/application/repositorios.ts
- equipos/application/casos-uso.ts
- trabajos/application/casos-uso.ts
- Spec: Mantify — Registro de intervenciones (renombre de Paradas + formato F-40)
- intervenciones.test.ts
- fotos.ts
- formulario-f40.tsx
- equipos-repositorio.ts
- intervenciones/application/repositorios.ts
- Configuracion TypeScript
- react
- engrase.test.ts
- err
- pdf-documento.ts
- Cortes 07 a 11
- Roadmap y cortes Pro
- modales-trabajo.tsx
- neumaticos/[id]/page.tsx
- preventivos.test.ts
- preventivos/actions.ts
- fechas.ts
- engrase/application/esquemas.ts
- Flujo correctivo (docs)
- equipos/actions.ts
- intervenciones/application/casos-uso.ts
- Membresia (docs)
- personal/actions.ts
- fechas.ts
- neumaticos/actions.ts
- Modal
- trabajos/[id]/page.tsx
- Estandares y base (docs)
- Catalogos y equipos (docs)
- Dependencias de produccion
- engrase/page.tsx
- obtenerActor
- Providers de la app
- Scripts npm
- Spec: Mantify — Corte 8: Engrase — V1
- Preventivos y paradas (docs)
- claveDe
- neumaticos/application/esquemas.ts
- estado-engrase.ts
- engrase/application/casos-uso.ts
- engrase/actions.ts
- intervenciones/page.tsx
- Sesion y paginas protegidas (2)
- AGENTS.md
- reportes.ts
- README
- Config MCP
- Tareas: Corte 9 — Neumáticos
- reportes/infrastructure/index.ts
- Spec: Mantify — Corte 9: Neumáticos — V1
- reposIdentidad
- neumaticos/application/casos-uso.ts
- Plan de implementación: Corte 8 — Engrase
- obtener-dashboard.ts
- preventivos-repositorio.ts
- LectorEngrase
- LectorNeumaticos
- Plan de implementación: Corte 10 — Dashboard, bandeja y exportaciones
- importar-equipos.ts
- intervenciones/actions.ts
- intervenciones/application/esquemas.ts
- reposIntervenciones
- Módulo "Registro de intervenciones" — Mantify
- dashboard.tsx
- equipos/actions.ts
- login-form.tsx
- intervenciones/domain/importacion.ts
- modales-engrase.tsx
- intervenciones/domain/duracion.ts
- plataforma/application/esquemas.ts
- modales-edicion.tsx
- Tareas: Registro de intervenciones
- intervenciones.spec.ts
- lector-plataforma.ts
- Tareas: Corte 10 — Dashboard, bandeja y exportaciones
- LectorIntervenciones
- neumaticos.spec.ts
- cuentas.spec.ts
- reportes.spec.ts
- trabajos.spec.ts
- Plan: Registro de intervenciones (renombre de Paradas + F-40)
- LectorDashboard

## God Nodes (most connected - your core abstractions)
1. `err()` - 131 edges
2. `DomainError` - 130 edges
3. `ok()` - 130 edges
4. `Result` - 123 edges
5. `obtenerActor` - 90 edges
6. `exigirPermiso()` - 67 edges
7. `hoyEn()` - 62 edges
8. `react` - 62 edges
9. `Modal()` - 61 edges
10. `next` - 57 edges

## Surprising Connections (you probably didn't know these)
- `3.1 Dashboard (Server Components, una tarjeta por indicador)` --references--> `puede()`  [INFERRED]
  SPEC-corte10-dashboard-exportaciones.md → src/modules/identidad/domain/permisos.ts
- `F2 — Permisos y visibilidad` --references--> `puede()`  [INFERRED]
  tasks/todo-intervenciones.md → src/modules/identidad/domain/permisos.ts
- `14. Construido (2026-11-26)` --references--> `armarBandeja()`  [INFERRED]
  SPEC-corte10-dashboard-exportaciones.md → src/modules/reportes/domain/bandeja.ts
- `14. Modelo de datos` --references--> `conFotos()`  [INFERRED]
  cortes/mejora1.md → src/app/(app)/trabajos/modales-trabajo.tsx
- `2. Lo que ya existe (cortes 1 a 9)` --references--> `hoyEn()`  [INFERRED]
  SPEC-corte10-dashboard-exportaciones.md → src/shared/kernel/fechas.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Ciclo correctivo** — cortes_05_backlogs_ot_rm_firmas_flujo_correctivo, cortes_05_backlogs_ot_rm_firmas_maquina_estados, cortes_05_backlogs_ot_rm_firmas_firmas [EXTRACTED 1.00]
- **Flujo sin senal Pro** — cortes_12_sin_senal_pro_electricsql, cortes_12_sin_senal_pro_conflictos_version, cortes_12_sin_senal_pro_cola_offline [EXTRACTED 1.00]

## Communities (106 total, 7 thin omitted)

### Community 0 - "planes/page.tsx"
Cohesion: 0.10
Nodes (33): TrabajoPage(), LoginPage(), metadata, PUNTOS, FUNCIONES, GARANTIAS, metadata, PlanesPage() (+25 more)

### Community 1 - "Result"
Cohesion: 0.09
Nodes (10): 7. Estilo de código, 7. Estilo de código, CuentasRepositorio, PersonasRepositorio, ServicioAuth, RolEmpresa, DatosBacklog, TrabajosRepositorio (+2 more)

### Community 2 - "exportar.ts"
Cohesion: 0.16
Nodes (19): GET(), DEFINICION, esModuloExcel(), exportarExcelModulo(), fechaHora(), FilasDe, FuentesExcel, hojasModulo() (+11 more)

### Community 3 - "equipos/[id]/page.tsx"
Cohesion: 0.16
Nodes (22): CatalogosPage(), Contenido(), metadata, Dato(), EquipoPage(), Ficha(), metadata, opcionesEquipo() (+14 more)

### Community 4 - "modales-neumatico.tsx"
Cohesion: 0.22
Nodes (24): EstadoNeumaticoForm, Mapa(), MapaPage(), metadata, Accion, ConModal(), Entrada(), FechaYHorometro() (+16 more)

### Community 5 - "panel/page.tsx"
Cohesion: 0.11
Nodes (32): BotonNuevaEmpresa(), BotonNuevaEmpresaCargando(), Dato(), Detalle(), EmpresaPage(), metadata, Campo(), ModalNuevaEmpresa() (+24 more)

### Community 6 - "Casos de uso de plataforma"
Cohesion: 0.10
Nodes (21): cambiarPrecioPlan(), crearEmpresa(), darDeBajaEmpresa(), editarEmpresa(), renovarEmpresa(), DatosEmpresa, EmpresaParaMembresia, EmpresasRepositorio (+13 more)

### Community 7 - "err"
Cohesion: 0.14
Nodes (34): cambiarActivoElemento(), guardarElemento(), listarCatalogo(), empresaDeTrabajo(), exigirPermiso(), cambiarClave(), cambiarRolCuenta(), MiPerfil (+26 more)

### Community 8 - "Estados y permisos de trabajos"
Cohesion: 0.08
Nodes (16): puedeValidar(), crearBacklogSchema, validarSchema, LectorTrabajos, ContextoTransicion, EventoBacklog, EVENTOS, rolPermitido() (+8 more)

### Community 9 - "react"
Cohesion: 0.10
Nodes (31): react, cambiarClaveAction(), EstadoClave, CAMPOS, FormularioClave(), ModalClave(), ErrorPanel(), MenuPerfil() (+23 more)

### Community 10 - "puede"
Cohesion: 0.11
Nodes (29): AppShell(), MenuCargando(), MenuConRuta(), MenuModulos(), SENAL, ShellContexto, Ubicacion(), AvisoClave() (+21 more)

### Community 11 - "Spec: Mantify — Corte 10: Dashboard, bandeja y exportaciones — V1"
Cohesion: 0.10
Nodes (20): 10. Criterios de éxito, 11. Diferencias con `cortes/10` (para que las apruebes), 12. Diferido (V2), 13. Decisiones aprobadas, 14. Construido (2026-11-26), 1. Objetivo, 2. Lo que ya existe (cortes 1 a 9), 3.1 Dashboard (Server Components, una tarjeta por indicador) (+12 more)

### Community 12 - "Acciones de trabajos"
Cohesion: 0.28
Nodes (19): abrirOtAction(), CAMPOS_BACKLOG, cerrarReporteAction(), crearBacklogAction(), editarBacklogAction(), errorTrabajo(), estadoRequisicionAction(), fotosDe() (+11 more)

### Community 13 - "Mantify · Módulo "Registro de intervenciones""
Cohesion: 0.05
Nodes (37): 10. Acciones sobre cada intervención, 11.1 📄 PDF día – *Reporte diario de mantenimiento*, 11.2 📊 Excel – *Exportar reporte de mantenimiento*, 11. Reportes y exportaciones, 12. Importación desde Excel, 13. Efectos sobre otros módulos, 14. Modelo de datos, 15. Catálogos (+29 more)

### Community 14 - "Catalogos"
Cohesion: 0.12
Nodes (23): cambiarActivoAction(), EstadoCatalogo, guardarElementoAction(), primerError(), valoresDe(), CambiarActivoEntrada, cambiarActivoSchema, catalogoSchema (+15 more)

### Community 15 - "Dependencias de desarrollo"
Cohesion: 0.10
Nodes (26): eslintConfig, devDependencies, eslint@^9, eslint-config-next@16.4.6, eslint-config-prettier@^10.1.8, prettier@^3.10.1, tailwindcss@4.3.3, @tailwindcss/turbopack@4.3.3 (+18 more)

### Community 16 - "trabajos-repositorio.ts"
Cohesion: 0.13
Nodes (21): crearIntervencionesRepositorio(), jsonF40(), crearLectorNeumaticos(), crearNeumaticosRepositorio(), crearPreventivosRepositorio(), datosBacklog, BacklogDetalle, BacklogFila (+13 more)

### Community 17 - "Variables de entorno"
Cohesion: 0.12
Nodes (18): @supabase/ssr@^0.12.7, @supabase/ssr, @supabase/supabase-js, register(), errorAuth(), config, PROTEGIDAS, proxy() (+10 more)

### Community 18 - "Esqueleto"
Cohesion: 0.12
Nodes (27): Encabezado(), Esqueleto(), Contenido(), InicioPage(), metadata, Dato(), Detalle(), ETAPA (+19 more)

### Community 19 - "neumaticos/application/repositorios.ts"
Cohesion: 0.09
Nodes (20): DesmontarEntrada, MedirEntrada, MontarEntrada, NeumaticoEntrada, RecaparEntrada, RotarEntrada, EquipoNeumaticos, EstadoNeumatico (+12 more)

### Community 20 - "equipos/application/casos-uso.ts"
Cohesion: 0.13
Nodes (16): cambiarMovilizacion(), crearEquipo(), editarEquipo(), listarEquipos(), registrarLectura(), verEquipo(), DatosEquipo, EquipoDetalle (+8 more)

### Community 21 - "trabajos/application/casos-uso.ts"
Cohesion: 0.08
Nodes (27): BacklogObservacionEntrada, id, ProgramarEntrada, ReprogramarEntrada, ValidarPreventivoEntrada, TURNOS, AbrirOtEntrada, abrirOtSchema (+19 more)

### Community 22 - "Spec: Mantify — Registro de intervenciones (renombre de Paradas + formato F-40)"
Cohesion: 0.07
Nodes (29): 10. Criterios de aceptación, 11. Límites, 12. Permisos actuales de Paradas (revisados), 13. Diferencias con el documento original (a propósito), 14. Preguntas abiertas, 1. Objetivo, 2. Decisiones tomadas, 3.1 Borrar los datos actuales (+21 more)

### Community 23 - "intervenciones.test.ts"
Cohesion: 0.09
Nodes (23): 4.1 Lo que ya funciona y se mantiene, enviar(), CerrarEntrada, cerrarOtSchema, cerrarSchema, IniciarEntrada, iniciarSchema, registrarSchema (+15 more)

### Community 24 - "fotos.ts"
Cohesion: 0.15
Nodes (16): EstadoTrabajo, elegir(), ModalFirma(), PanelFirma(), prepararFirma(), TIPOS, ascii(), MAX_BYTES_IMAGEN (+8 more)

### Community 25 - "formulario-f40.tsx"
Cohesion: 0.09
Nodes (27): EstadoIntervencion, alEnviar(), BacklogOt, conFotosF40(), ETAPA, FormF40(), FormVb(), json() (+19 more)

### Community 26 - "equipos-repositorio.ts"
Cohesion: 0.08
Nodes (19): LectorEquipos, ResultadoFilaImportada, EstadoMovilizacion, OrigenLectura, crearEquiposRepositorio(), crearLectorEquipos(), FilaEquipo, nombres() (+11 more)

### Community 27 - "intervenciones/application/repositorios.ts"
Cohesion: 0.11
Nodes (19): CerrarOtEntrada, DatosF40, DatosInicio, RegistrarEntrada, TipoParada, AnalisisFalla, EstadoFinal, EstadoIntervencion (+11 more)

### Community 28 - "Configuracion TypeScript"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 29 - "react"
Cohesion: 0.09
Nodes (39): CuentasEmpresa(), desactivarCuentaAction(), ModalPersona(), Contenido(), etiquetaRol(), metadata, PersonalPage(), CuentaFila (+31 more)

### Community 30 - "engrase.test.ts"
Cohesion: 0.18
Nodes (8): RegistroEntrada, AHORA, D10, H250, PCT20, PLANTILLAS, repos(), ULT

### Community 31 - "err"
Cohesion: 0.09
Nodes (64): crearCatalogosRepositorio(), unaFila(), contexto(), invalido(), registrarEngrase(), verEngrase(), validarHorometroEngrase(), crearPersonasRepositorio() (+56 more)

### Community 32 - "pdf-documento.ts"
Cohesion: 0.09
Nodes (29): fflate@0.8.3, fflate, ETAPA, hora(), horas(), nf, pdfF40(), TIPOS (+21 more)

### Community 33 - "Cortes 07 a 11"
Cohesion: 0.17
Nodes (12): UNIQUE (empresa_id, id_importacion) para importar sin duplicar, Ranking de fallas por paradas no planificadas, Reportes diario (PDF) y mensual (Excel), Umbral por vencer configurable (porcentaje, horas o dias), Indices unicos parciales garantizan una cubierta por posicion, Neumaticos: montaje, medicion, rotacion, recapado, Salud de cubierta: cambiar, alerta, medir, OK, Dashboard por rol con vistas de base (+4 more)

### Community 34 - "Roadmap y cortes Pro"
Cohesion: 0.17
Nodes (13): Cola offline y /api/sync con idempotencia, ElectricSQL en Railway, replicacion logica con Supabase, Revisar LICENSE de ElectricSQL antes de empezar, Formulas en domain, no en SQL, Verificacion de plan Pro en el servidor, Cobro manual por transferencia; sin cobro antes de cerrar el corte, Terminos, privacidad y comprobantes SUNAT, Ley 29733 de proteccion de datos personales (+5 more)

### Community 35 - "modales-trabajo.tsx"
Cohesion: 0.25
Nodes (26): FormAviso(), FormEliminar(), FormBacklog(), FormIniciar(), FormEjecutar(), FormProgramar(), FormReprogramar(), FormValidar() (+18 more)

### Community 36 - "neumaticos/[id]/page.tsx"
Cohesion: 0.16
Nodes (23): CubiertaPage(), Dato(), Detalle(), metadata, Lista(), metadata, NeumaticosPage(), uno() (+15 more)

### Community 37 - "preventivos.test.ts"
Cohesion: 0.13
Nodes (16): programarPreventivo(), EjecutarEntrada, ejecutarSchema, programarSchema, ReposPreventivos, duracionHoras(), HORA, minutos() (+8 more)

### Community 38 - "preventivos/actions.ts"
Cohesion: 0.14
Nodes (26): backlogObservacionAction(), CAMPOS_PROGRAMAR, ejecutarAction(), errorPreventivo(), EstadoImportacion, EstadoPreventivo, json(), MENSAJES (+18 more)

### Community 39 - "fechas.ts"
Cohesion: 0.27
Nodes (9): ALIAS, Campo, clave(), ErrorFila, fecha(), leerCsv(), LIMITES_CSV, Preparacion (+1 more)

### Community 40 - "engrase/application/esquemas.ts"
Cohesion: 0.13
Nodes (15): avisoSchema, cadaDias, cadaHoras, MAX_PUNTOS, planSchema, registroSchema, vacioANulo, RANGO_AVISO (+7 more)

### Community 41 - "Flujo correctivo (docs)"
Cohesion: 0.14
Nodes (14): Nadie valida su propio cierre, salvo planificador autorizado, Codigos secuenciales BKL-, OT-AAAA-, RM-AAAA- (siguiente_codigo), Firmas: sin firma no se cierra; reabrir las invalida, Flujo correctivo: backlog, OT, RM, validacion, Cierre con clave de idempotencia y bloqueo de fila, Maquina de estados transicionar(estado, evento, rol, esPropio), Requisicion (RQ) con prefijo de empresa, Actividad OBSERVADO genera backlog origen PREVENTIVO (+6 more)

### Community 42 - "equipos/actions.ts"
Cohesion: 0.09
Nodes (28): campos, CrearEquipoEntrada, crearEquipoSchema, EditarEquipoEntrada, editarEquipoSchema, idOpcional, LecturaEntrada, lecturaSchema (+20 more)

### Community 43 - "intervenciones/application/casos-uso.ts"
Cohesion: 0.24
Nodes (26): aplicarRevision(), backlogDesdeHallazgo(), cerrarIntervencion(), cerrarOtConReporte(), contexto(), darVbIntervencion(), editarIntervencion(), exportarF40() (+18 more)

### Community 44 - "Membresia (docs)"
Cohesion: 0.16
Nodes (12): Funcion empresa_activa() usada por RLS, Bloqueo de login 3 intentos / 30 s en memoria, Membresia 30 dias con 3 de gracia y estados AL_DIA..INACTIVA, Modulo plataforma (superadmin), Pagos manuales registrados por superadmin, Validacion de RUC de 11 digitos unico, Cupo de cuentas por plan: Estandar 10, Pro 25, Matriz de permisos puede(rol, accion, recurso) (+4 more)

### Community 45 - "personal/actions.ts"
Cohesion: 0.17
Nodes (18): zod, asignarPersonaAction(), CAMPOS_PERSONA, crearCuentaAction(), crearPersonaAction(), editarPersonaAction(), leerPersona(), MENSAJES_CUENTA (+10 more)

### Community 46 - "fechas.ts"
Cohesion: 0.14
Nodes (27): 2. Lo que ya existe (cortes 1 a 7), AccionesFila(), FormBaja(), FormEditar(), FormRenovar(), Pie(), EstadoFormulario, calcularEstadoMembresia() (+19 more)

### Community 47 - "neumaticos/actions.ts"
Cohesion: 0.26
Nodes (20): campos(), desmontarAction(), ejecutar(), errorNeumatico(), guardarNeumaticoAction(), medirAction(), MENSAJES, montarAction() (+12 more)

### Community 48 - "Modal"
Cohesion: 0.09
Nodes (46): BotonActivo(), CampoFormulario(), FormActivo(), FormElemento(), ModalElemento(), OpcionCategoria, ModalAviso(), EstadoImportacion (+38 more)

### Community 49 - "trabajos/[id]/page.tsx"
Cohesion: 0.09
Nodes (36): next, Dato(), Detalle(), horas(), metadata, nf, PreventivoPage(), Seccion() (+28 more)

### Community 50 - "Estandares y base (docs)"
Cohesion: 0.22
Nodes (11): Capas por modulo: domain, application, infrastructure, ui, CI: lint, tipos, pruebas, npm audit, Dependabot, DomainError con codigo y Result, Next.js App Router + Tailwind + Vitest + Playwright + Supabase CLI, Autenticacion Supabase Auth sin MFA, Autorizacion: RLS denegar por defecto y doble barrera, Calidad de codigo senior (TS estricto, ADR), Guardia defineAction / defineRoute (pipeline de 11 pasos) (+3 more)

### Community 51 - "Catalogos y equipos (docs)"
Cohesion: 0.19
Nodes (11): Catalogos editables por empresa con seeds, categorias_equipo con tipo_medidor y nombre_flota, Regla: catalogo en uso se desactiva, no se borra, Correccion a la baja solo planificador con motivo y auditoria, Equipos: estado_operativo y estado_movilizacion, Horometro solo sube (dominio + trigger), Importacion Excel de equipos con errores por fila, Engrase: estados calculados al leer (+3 more)

### Community 52 - "Dependencias de produccion"
Cohesion: 0.20
Nodes (10): dependencies, lucide-react@^1.75.0, next@16.4.6, react@19.3.0, react-dom@19.3.0, server-only@^0.0.1, @supabase/supabase-js@^2.119.0, zod@^4.6.7 (+2 more)

### Community 53 - "engrase/page.tsx"
Cohesion: 0.27
Nodes (14): Detalle(), EngraseEquipoPage(), metadata, ModalPlan(), ModalRegistrar(), EngrasePage(), esEstado(), Lista() (+6 more)

### Community 54 - "obtenerActor"
Cohesion: 0.21
Nodes (20): CAMPOS_EMPRESA, crearEmpresaAction(), darDeBajaAction(), editarEmpresaAction(), primerError(), renovarEmpresaAction(), valoresDe(), importarAction() (+12 more)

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
Cohesion: 0.13
Nodes (10): @playwright/test@^1.65.1, @playwright/test, claveDe(), abrirEquipo(), entrar(), fila(), ir(), entrar() (+2 more)

### Community 60 - "neumaticos/application/esquemas.ts"
Cohesion: 0.12
Nodes (19): decimal(), desmontarSchema, DESTINOS, id, medida, medirSchema, montarSchema, neumaticoSchema (+11 more)

### Community 61 - "estado-engrase.ts"
Cohesion: 0.31
Nodes (8): armarFilas(), calcularEstado(), ESTADOS_ENGRASE, margen(), puntosEfectivos(), redondear(), UltimoCompleto, Umbral

### Community 62 - "engrase/application/casos-uso.ts"
Cohesion: 0.18
Nodes (14): AvisoEntrada, PlanEntrada, EmpresaEngrase, EngraseRepositorio, EquipoEngrase, FilaEngrase, ListadoEngrase, Medidor (+6 more)

### Community 63 - "engrase/actions.ts"
Cohesion: 0.35
Nodes (11): configurarAvisoAction(), errorEngrase(), EstadoEngraseForm, guardarPlanAction(), MENSAJES, primerError(), registrarAction(), terminar() (+3 more)

### Community 64 - "intervenciones/page.tsx"
Cohesion: 0.14
Nodes (23): COLOR_MOTIVO(), Contenido(), ddmm(), esMes(), finDeMes(), IntervencionesPage(), MESES, metadata (+15 more)

### Community 65 - "Sesion y paginas protegidas (2)"
Cohesion: 0.50
Nodes (3): csp, nextConfig, securityHeaders

### Community 67 - "reportes.ts"
Cohesion: 0.24
Nodes (11): COLUMNAS_DIARIO, filaDiario(), hojaFormulario(), hojasMensual(), hora(), nf, pdfDiario(), TIPO (+3 more)

### Community 71 - "Tareas: Corte 9 — Neumáticos"
Cohesion: 0.13
Nodes (14): Punto de control A, Punto de control B, Punto de control C, - [ ] T10. Cierre (S), Tareas: Corte 9 — Neumáticos, - [x] T1. Dominio y permisos (M), - [x] T2. Tablas, índices y RLS (M), - [x] T3. Stock de cubiertas (L, en dos pasos) (+6 more)

### Community 72 - "reportes/infrastructure/index.ts"
Cohesion: 0.23
Nodes (12): server-only, listarEngrase(), crearEngraseRepositorio(), crearLectorEngrase(), reposEngrase(), reposPreventivos(), crearLectorPreventivos(), reposReportes() (+4 more)

### Community 73 - "Spec: Mantify — Corte 9: Neumáticos — V1"
Cohesion: 0.11
Nodes (18): 10. Límites, 11. Diferencias con el corte 9, 12. Diferido, 13. Decisiones aprobadas, 14. Construido (2026-11-25), 15. Antes de empezar, 1. Objetivo, 2. Lo que ya existe (cortes 1 a 8) (+10 more)

### Community 74 - "reposIdentidad"
Cohesion: 0.19
Nodes (10): GET(), entrada, POST(), LectorIdentidad, Personal, nombreCompleto(), crearServicioAuth(), reposIdentidad() (+2 more)

### Community 75 - "neumaticos/application/casos-uso.ts"
Cohesion: 0.14
Nodes (24): desmontarNeumatico(), evaluar(), invalido(), medirNeumaticos(), montarNeumatico(), operar(), rotarNeumaticos(), umbralesDe() (+16 more)

### Community 76 - "Plan de implementación: Corte 8 — Engrase"
Cohesion: 0.29
Nodes (6): Decisiones, Dependencias, Plan de implementación: Corte 9 — Neumáticos, Preguntas abiertas, Resumen, Riesgos

### Community 77 - "obtener-dashboard.ts"
Cohesion: 0.12
Nodes (33): EstadoEngrase, Base, DatosDashboard, flotaDe(), FuentesDashboard, mesDe(), obtenerDashboard(), TOP_FALLAS (+25 more)

### Community 78 - "preventivos-repositorio.ts"
Cohesion: 0.08
Nodes (25): DatosEjecucion, DatosProgramacion, LectorPreventivos, OpcionesPreventivo, PreventivoDetalle, PreventivoFila, PreventivosRepositorio, ResultadoImportacion (+17 more)

### Community 79 - "LectorEngrase"
Cohesion: 0.22
Nodes (3): LectorEngrase, Plantilla, Punto

### Community 81 - "Plan de implementación: Corte 10 — Dashboard, bandeja y exportaciones"
Cohesion: 0.25
Nodes (6): Decisiones, Dependencias, Plan de implementación: Corte 10 — Dashboard, bandeja y exportaciones, Preguntas abiertas, Resumen, Riesgos

### Community 82 - "importar-equipos.ts"
Cohesion: 0.10
Nodes (17): vitest, CatalogosRepositorio, Elemento, CodigoCatalogo, Valores, importarEquipos(), MOTIVO_BASE, LectorExcel (+9 more)

### Community 83 - "intervenciones/actions.ts"
Cohesion: 0.22
Nodes (22): backlogHallazgoAction(), CAMPOS_F40, cerrarAction(), cerrarOtAction(), editarAction(), eliminarAction(), errorIntervencion(), EstadoImportacion (+14 more)

### Community 84 - "intervenciones/application/esquemas.ts"
Cohesion: 0.09
Nodes (21): BacklogHallazgoEntrada, backlogHallazgoSchema, decimalOpcional, EditarEntrada, editarSchema, f40, fechaHora, fechaUrl (+13 more)

### Community 85 - "reposIntervenciones"
Cohesion: 0.23
Nodes (13): descargar(), ESTADO, GET(), GET(), GET(), GET(), Archivo, exportarDiario() (+5 more)

### Community 86 - "Módulo "Registro de intervenciones" — Mantify"
Cohesion: 0.12
Nodes (16): 1. Flujo general, 2. Roles y permisos, 3.1 Tarjeta de intervención, 3. Pantalla principal (lista de intervenciones), 4.1 Modal "🛑 Iniciar parada" (ancho 38rem), 4.2 Modal "📝 Registro de intervención · Reporte de mantenimiento" (ancho 46rem), 4.3 Validaciones al guardar (en este orden), 4.4 Qué pasa al guardar (+8 more)

### Community 87 - "dashboard.tsx"
Cohesion: 0.18
Nodes (15): Panel(), Dashboard, ItemBandejaVista, Bandeja(), Bloque(), BloqueFlota(), Cifra, COLUMNAS (+7 more)

### Community 88 - "equipos/actions.ts"
Cohesion: 0.27
Nodes (14): CAMPOS, crearEquipoAction(), editarEquipoAction(), errorEquipo(), EstadoEquipo, importarAction(), lecturaAction(), MENSAJES_ARCHIVO (+6 more)

### Community 89 - "login-form.tsx"
Cohesion: 0.22
Nodes (12): cerrarSesion(), iniciarSesion(), ResultadoLogin, BotonIngresar(), ERRORES_URL, LoginForm(), enviar(), loginSchema (+4 more)

### Community 90 - "intervenciones/domain/importacion.ts"
Cohesion: 0.22
Nodes (13): HOROMETRO_MAX, ALIAS, Campo, clave(), ErrorFila, fechaHora(), horometro(), idDeContenido() (+5 more)

### Community 91 - "modales-engrase.tsx"
Cohesion: 0.32
Nodes (10): EJEMPLO, FormPlan(), FormRegistrar(), SelectorGrasa(), SinGrasas(), TipoAviso, formatoFrecuencia(), nf (+2 more)

### Community 92 - "intervenciones/domain/duracion.ts"
Cohesion: 0.24
Nodes (8): aMs(), esFechaHora(), FechaHora, FilaRanking, Advertencia, MAX_FOTOS_INTERVENCION, seCruzan(), TramoIntervencion

### Community 93 - "plataforma/application/esquemas.ts"
Cohesion: 0.18
Nodes (9): CambiarPrecioEntrada, CrearEmpresaEntrada, crearEmpresaSchema, DarDeBajaEntrada, darDeBajaSchema, EditarEmpresaEntrada, editarEmpresaSchema, RenovarEmpresaEntrada (+1 more)

### Community 94 - "modales-edicion.tsx"
Cohesion: 0.36
Nodes (9): cambiarRolAction(), EstadoIdentidad, FormPersona(), FormRol(), ModalEditarPersona(), ModalRolCuenta(), Pie(), useModal() (+1 more)

### Community 95 - "Tareas: Registro de intervenciones"
Cohesion: 0.20
Nodes (9): Al cerrar, F0 — Renombre y limpieza (sin cambiar reglas), F1 — Catálogos de prueba, F2 — Permisos y visibilidad, F3 — Formato F-40 y V°B°, F4 — PDF con imágenes, F5 — Cierre de OT y Engrase, F6 — Reportes, importación, WhatsApp (+1 more)

### Community 96 - "intervenciones.spec.ts"
Cohesion: 0.25
Nodes (5): read-excel-file@9.3.14, read-excel-file, entrar(), ir(), motivo()

### Community 97 - "lector-plataforma.ts"
Cohesion: 0.28
Nodes (7): DetalleEmpresa, EmpresaResumen, ESTADOS_MEMBRESIA, aPlan(), crearLectorPlataforma(), FilaPlan, leerPlanesActivos()

### Community 98 - "Tareas: Corte 10 — Dashboard, bandeja y exportaciones"
Cohesion: 0.22
Nodes (8): Punto de control B, Tareas: Corte 10 — Dashboard, bandeja y exportaciones, - [x] T1. Dominio puro (M), - [x] T2. Funciones de lectura en la base (M), - [x] T4. Excel por módulo, PDF de la OT y `/reportes` (L, en dos pasos), - [x] T5. JSON de la empresa para el planificador (M), - [x] T6. Respaldo por empresa para el superadmin (M), - [x] T7. Cierre (S)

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
Cohesion: 0.47
Nodes (4): entrar(), firmaDesdePerfil(), registrarFirma(), png()

### Community 104 - "Plan: Registro de intervenciones (renombre de Paradas + F-40)"
Cohesion: 0.40
Nodes (4): Orden y dependencias, Plan: Registro de intervenciones (renombre de Paradas + F-40), Puntos de control con el usuario (prueba en Firefox), Riesgos

## Knowledge Gaps
- **34 isolated node(s):** `UNIQUE (empresa_id, id_importacion) para importar sin duplicar`, `Reportes diario (PDF) y mensual (Excel)`, `Umbral por vencer configurable (porcentaje, horas o dias)`, `Indices unicos parciales garantizan una cubierta por posicion`, `Exportaciones PDF, Excel, JSON` (+29 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 627 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Result` connect `Result` to `exportar.ts`, `panel/page.tsx`, `Casos de uso de plataforma`, `err`, `Estados y permisos de trabajos`, `Acciones de trabajos`, `trabajos-repositorio.ts`, `Variables de entorno`, `neumaticos/application/repositorios.ts`, `equipos/application/casos-uso.ts`, `intervenciones/application/repositorios.ts`, `engrase.test.ts`, `err`, `preventivos/actions.ts`, `intervenciones/application/casos-uso.ts`, `neumaticos/actions.ts`, `estado-engrase.ts`, `engrase/application/casos-uso.ts`, `engrase/actions.ts`, `reportes/infrastructure/index.ts`, `neumaticos/application/casos-uso.ts`, `obtener-dashboard.ts`, `preventivos-repositorio.ts`, `importar-equipos.ts`, `intervenciones/actions.ts`, `reposIntervenciones`?**
  _High betweenness centrality (0.110) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `DomainError` (e.g. with `7. Estilo de código` and `7. Estilo de código`) actually correct?**
  _`DomainError` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `UNIQUE (empresa_id, id_importacion) para importar sin duplicar`, `Reportes diario (PDF) y mensual (Excel)`, `Umbral por vencer configurable (porcentaje, horas o dias)` to the rest of the system?**
  _34 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `planes/page.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09581646423751687 - nodes in this community are weakly interconnected._
- **Why does `next` connect `trabajos/[id]/page.tsx` to `planes/page.tsx`, `exportar.ts`, `equipos/[id]/page.tsx`, `modales-neumatico.tsx`, `panel/page.tsx`, `react`, `puede`, `Acciones de trabajos`, `Catalogos`, `Dependencias de desarrollo`, `Variables de entorno`, `Esqueleto`, `formulario-f40.tsx`, `react`, `neumaticos/[id]/page.tsx`, `preventivos/actions.ts`, `personal/actions.ts`, `neumaticos/actions.ts`, `Modal`, `Dependencias de produccion`, `engrase/page.tsx`, `obtenerActor`, `Providers de la app`, `engrase/actions.ts`, `intervenciones/page.tsx`, `Sesion y paginas protegidas (2)`, `reportes/infrastructure/index.ts`, `reposIdentidad`, `intervenciones/actions.ts`, `reposIntervenciones`, `dashboard.tsx`, `equipos/actions.ts`, `login-form.tsx`?**
  _High betweenness centrality (0.066) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Result` (e.g. with `7. Estilo de código` and `7. Estilo de código`) actually correct?**
  _`Result` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `Result` be split into smaller, more focused modules?**
  _Cohesion score 0.09047619047619047 - nodes in this community are weakly interconnected._