# Graph Report - mantify-app  (2026-12-07)

## Corpus Check
- 410 files · ~269,100 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 4, .ico 1, .css 1)

## Summary
- 2850 nodes · 9813 edges · 138 communities (125 shown, 13 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 276 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `723f25f2`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- equipos/application/repositorios.ts
- Result
- ok
- columnas-equipos.tsx
- modales-neumatico.tsx
- Esqueleto
- Casos de uso de plataforma
- err
- Estados y permisos de trabajos
- Campo
- iconos.tsx
- Spec: Mantify — Corte 10: Dashboard, bandeja y exportaciones — V1
- Acciones de trabajos
- Mantify · Módulo "Registro de intervenciones"
- modales-catalogo.tsx
- Dependencias de desarrollo
- LectorTrabajos
- Variables de entorno
- intervenciones/[id]/page.tsx
- neumaticos/application/repositorios.ts
- DomainError
- equipos/domain/importacion.ts
- Spec: Mantify — Registro de intervenciones (renombre de Paradas + formato F-40)
- fechas.ts
- fotos.ts
- lista-intervenciones.tsx
- database.types.ts
- vista-personal.tsx
- Configuracion TypeScript
- identidad/application/consultas.ts
- react
- trabajos/application/casos-uso.ts
- pdf-f40.ts
- Cortes 07 a 11
- Roadmap y cortes Pro
- modales-trabajo.tsx
- lista-empresas.tsx
- preventivos/application/casos-uso.ts
- modales-preventivo.tsx
- trabajos/[id]/page.tsx
- Spec: tablas-compartidas — V1 (piloto Equipos)
- Flujo correctivo (docs)
- modales-equipo.tsx
- intervenciones/application/casos-uso.ts
- Membresia (docs)
- identidad/application/esquemas.ts
- catalogos.ts
- neumaticos/actions.ts
- Modal
- preventivos/[id]/page.tsx
- Estandares y base (docs)
- Catalogos y equipos (docs)
- Dependencias de produccion
- engrase/page.tsx
- Comportamiento actual → nuevo, por tarea
- Providers de la app
- Scripts npm
- Spec: Mantify — Corte 8: Engrase — V1
- Preventivos y paradas (docs)
- claveDe
- neumaticos/application/esquemas.ts
- react
- engrase/application/esquemas.ts
- lista-catalogo.tsx
- intervenciones.test.ts
- Sesion y paginas protegidas (2)
- AGENTS.md
- reportes.ts
- README
- Config MCP
- Tareas: Corte 9 — Neumáticos
- reportes/infrastructure/index.ts
- Spec: Mantify — Corte 9: Neumáticos — V1
- LectorIdentidad
- neumaticos/application/casos-uso.ts
- Plan de implementación: Corte 8 — Engrase
- obtener-dashboard.ts
- preventivos-repositorio.ts
- exportar.ts
- LectorNeumaticos
- Plan de implementación: Corte 10 — Dashboard, bandeja y exportaciones
- catalogos/application/repositorios.ts
- intervenciones/actions.ts
- intervenciones/application/esquemas.ts
- obtenerActor
- Módulo "Registro de intervenciones" — Mantify
- dashboard.tsx
- modal-importar.tsx
- reglas-persona-cuenta.ts
- intervenciones/domain/importacion.ts
- equipos/application/esquemas.ts
- vista-previa-pdf.ts
- acciones-fila.tsx
- boton
- Tareas: Registro de intervenciones
- intervenciones.spec.ts
- listarEmpresasPagina
- Tareas: Corte 10 — Dashboard, bandeja y exportaciones
- LectorIntervenciones
- neumaticos.spec.ts
- cuentas.spec.ts
- reportes.spec.ts
- trabajos.spec.ts
- Plan: Registro de intervenciones (renombre de Paradas + F-40)
- trabajos/application/esquemas.ts
- importar-equipos.ts
- intervenciones-f40.spec.ts
- catalogos/application/esquemas.ts
- engrase.spec.ts
- responderJson
- costos.ts
- engrase/application/repositorios.ts
- CLAUDE.md
- engrase/actions.ts
- Spec: acceso-rls — V1
- estado-engrase.ts
- Cómo
- 4. Interfaz
- engrase.test.ts
- @supabase/supabase-js
- LectorEngrase
- sharp
- Requerimientos de rendimiento: cómo aplicar los 3 módulos a una pantalla
- Tareas: Registro de intervenciones — mejora 3
- engrase-repositorio.ts
- Plan: cache-cliente (piloto Equipos)
- Plan: Personal y cuentas con acceso-rls + cache-cliente + tablas-compartidas
- Plan: tablas-compartidas (piloto Equipos)
- Plan: Registro de intervenciones — mejora 3
- Plan: Empresas con acceso-rls + cache-cliente + tablas-compartidas
- Tareas: cache-cliente (piloto Equipos)
- vitest
- LectorExcel
- Plan: Cargos con acceso-rls + cache-cliente + tablas-compartidas
- Tareas: Personal y cuentas (acceso-rls + cache-cliente + tablas-compartidas)
- preventivos.spec.ts
- capability-map.md

## God Nodes (most connected - your core abstractions)
1. `ok()` - 142 edges
2. `err()` - 140 edges
3. `DomainError` - 139 edges
4. `Result` - 128 edges
5. `obtenerActor` - 111 edges
6. `react` - 77 edges
7. `Modal()` - 65 edges
8. `hoyEn()` - 60 edges
9. `exigirPermiso()` - 58 edges
10. `next` - 57 edges

## Surprising Connections (you probably didn't know these)
- `14. Modelo de datos` --references--> `conFotos()`  [INFERRED]
  cortes/mejora1.md → src/app/(app)/trabajos/modales-trabajo.tsx
- `Cómo está hoy` --references--> `exigirSuperadminEnPagina()`  [INFERRED]
  tasks/plan-modulo-empresas.md → src/modules/acceso/infrastructure/sesion.ts
- `Riesgos` --references--> `listarCatalogo()`  [INFERRED]
  tasks/plan-modulo-cargos.md → src/modules/catalogos/application/casos-uso.ts
- `2026-12-06 · Cargos dentro de «Catálogos y cargos» (pedido del usuario)` --references--> `puedeVerCatalogo()`  [INFERRED]
  tasks/todo-modulo-cargos.md → src/modules/catalogos/domain/catalogos.ts
- `Boundaries` --references--> `leerConPermiso()`  [INFERRED]
  spec/SPEC-tablas-compartidas.md → src/modules/identidad/application/acceso.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Ciclo correctivo** — cortes_05_backlogs_ot_rm_firmas_flujo_correctivo, cortes_05_backlogs_ot_rm_firmas_maquina_estados, cortes_05_backlogs_ot_rm_firmas_firmas [EXTRACTED 1.00]
- **Flujo sin senal Pro** — cortes_12_sin_senal_pro_electricsql, cortes_12_sin_senal_pro_conflictos_version, cortes_12_sin_senal_pro_cola_offline [EXTRACTED 1.00]

## Communities (138 total, 13 thin omitted)

### Community 0 - "equipos/application/repositorios.ts"
Cohesion: 0.08
Nodes (19): ConsultaEquipos, DatosEquipo, EquipoDetalle, EquipoFila, EquipoParaLectura, EquiposRepositorio, FichaEquipo, LectorEquipos (+11 more)

### Community 1 - "Result"
Cohesion: 0.07
Nodes (11): 7. Estilo de código, 7. Estilo de código, CuentasRepositorio, ServicioAuth, crearServicioAuth(), errorAuth(), EmpresasRepositorio, DatosBacklog (+3 more)

### Community 2 - "ok"
Cohesion: 0.13
Nodes (27): Resultado (2026-12-06), listarCatalogo(), listarCatalogoPagina(), Elemento, unaFila(), armarFilas(), contexto(), invalido() (+19 more)

### Community 3 - "columnas-equipos.tsx"
Cohesion: 0.30
Nodes (12): c, COLUMNAS_EQUIPOS, Final(), horometro(), marcaModelo(), Movilizacion(), Operativo(), TarjetaEquipo() (+4 more)

### Community 4 - "modales-neumatico.tsx"
Cohesion: 0.14
Nodes (35): Mapa(), MapaPage(), metadata, CubiertaPage(), Dato(), Detalle(), metadata, ConModal() (+27 more)

### Community 5 - "Esqueleto"
Cohesion: 0.12
Nodes (31): BotonNuevaEmpresa(), BotonNuevaEmpresaCargando(), LogoEmpresa(), Vista(), Dato(), Detalle(), EmpresaPage(), metadata (+23 more)

### Community 6 - "Casos de uso de plataforma"
Cohesion: 0.13
Nodes (19): cambiarPrecioPlan(), crearEmpresa(), darDeBajaEmpresa(), editarEmpresa(), renovarEmpresa(), DatosEmpresa, EmpresaParaMembresia, MotivoBaja (+11 more)

### Community 7 - "err"
Cohesion: 0.14
Nodes (40): darBajaAction(), MENSAJES_CUENTA, reactivarAction(), cambiarActivoElemento(), guardarElemento(), crearEquipo(), empresaDeTrabajo(), exigirPermiso() (+32 more)

### Community 8 - "Estados y permisos de trabajos"
Cohesion: 0.08
Nodes (26): puedeValidar(), cerrarReporteSchema, crearBacklogSchema, datosBacklog, BacklogDetalle, BacklogFila, OpcionesTrabajo, VistaBandeja (+18 more)

### Community 9 - "Campo"
Cohesion: 0.11
Nodes (45): FormRenovar(), CampoLogo(), CamposEmpresa(), validarEmpresa(), NuevaEmpresaForm(), FormAviso(), FormEquipo(), FormLectura() (+37 more)

### Community 10 - "iconos.tsx"
Cohesion: 0.05
Nodes (84): AppShell(), MenuCargando(), MenuConRuta(), MenuModulos(), SENAL, ShellContexto, Ubicacion(), cambiarClaveAction() (+76 more)

### Community 11 - "Spec: Mantify — Corte 10: Dashboard, bandeja y exportaciones — V1"
Cohesion: 0.10
Nodes (20): 10. Criterios de éxito, 11. Diferencias con `cortes/10` (para que las apruebes), 12. Diferido (V2), 13. Decisiones aprobadas, 14. Construido (2026-11-26), 1. Objetivo, 2. Lo que ya existe (cortes 1 a 9), 3.1 Dashboard (Server Components, una tarjeta por indicador) (+12 more)

### Community 12 - "Acciones de trabajos"
Cohesion: 0.32
Nodes (18): abrirOtAction(), CAMPOS_BACKLOG, cerrarReporteAction(), crearBacklogAction(), editarBacklogAction(), errorTrabajo(), estadoRequisicionAction(), fotosDe() (+10 more)

### Community 13 - "Mantify · Módulo "Registro de intervenciones""
Cohesion: 0.05
Nodes (37): 10. Acciones sobre cada intervención, 11.1 📄 PDF día – *Reporte diario de mantenimiento*, 11.2 📊 Excel – *Exportar reporte de mantenimiento*, 11. Reportes y exportaciones, 12. Importación desde Excel, 13. Efectos sobre otros módulos, 14. Modelo de datos, 15. Catálogos (+29 more)

### Community 14 - "modales-catalogo.tsx"
Cohesion: 0.30
Nodes (13): cambiarActivoAction(), EstadoCatalogo, guardarElementoAction(), primerError(), valoresDe(), CampoFormulario(), FormActivo(), FormElemento() (+5 more)

### Community 15 - "Dependencias de desarrollo"
Cohesion: 0.10
Nodes (26): eslintConfig, devDependencies, eslint@^9, eslint-config-next@16.4.6, eslint-config-prettier@^10.1.8, @playwright/test@^1.65.1, prettier@^3.10.1, tailwindcss@4.3.3 (+18 more)

### Community 17 - "Variables de entorno"
Cohesion: 0.17
Nodes (14): @supabase/ssr@^0.12.7, @supabase/ssr, register(), config, PROTEGIDAS, proxy(), check(), getPublicEnv() (+6 more)

### Community 18 - "intervenciones/[id]/page.tsx"
Cohesion: 0.09
Nodes (29): ErrorPanel(), ModalEliminar(), ModalVb(), Dato(), Detalle(), ETAPA, EVENTO, FirmaConUrl() (+21 more)

### Community 19 - "neumaticos/application/repositorios.ts"
Cohesion: 0.10
Nodes (17): DesmontarEntrada, MedirEntrada, MontarEntrada, NeumaticoEntrada, RecaparEntrada, RotarEntrada, EquipoNeumaticos, EstadoNeumatico (+9 more)

### Community 20 - "DomainError"
Cohesion: 0.11
Nodes (20): Decisiones (aprobadas 2026-12-06), GET(), BASE, cambiarMovilizacion(), editarEquipo(), listarEquipos(), registrarLectura(), verEquipo() (+12 more)

### Community 21 - "equipos/domain/importacion.ts"
Cohesion: 0.12
Nodes (29): opcionesDe(), guardados(), importarEquipos(), ALIAS, Campo, Catalogos, claveEncabezado(), claveNombre() (+21 more)

### Community 22 - "Spec: Mantify — Registro de intervenciones (renombre de Paradas + formato F-40)"
Cohesion: 0.07
Nodes (29): 10. Criterios de aceptación, 11. Límites, 12. Permisos actuales de Paradas (revisados), 13. Diferencias con el documento original (a propósito), 14. Preguntas abiertas, 1. Objetivo, 2. Decisiones tomadas, 3.1 Borrar los datos actuales (+21 more)

### Community 23 - "fechas.ts"
Cohesion: 0.14
Nodes (20): 2. Lo que ya existe (cortes 1 a 7), calcularEstadoMembresia(), DIAS_AVISO_POR_VENCER, empresaActiva(), EstadoMembresia, ESTADOS_MEMBRESIA, FechasMembresia, calcularFinMembresia() (+12 more)

### Community 24 - "fotos.ts"
Cohesion: 0.26
Nodes (10): ascii(), MAX_FOTOS, MAX_LADO, medidasImagen(), tipoImagen(), u16(), u32(), u32le() (+2 more)

### Community 25 - "lista-intervenciones.tsx"
Cohesion: 0.11
Nodes (29): 4.1 Siempre se ve que algo está cargando, BotonesVb(), Cambiar, col, COLOR_MOTIVO(), ddmm(), leer(), ListaIntervenciones() (+21 more)

### Community 26 - "database.types.ts"
Cohesion: 0.17
Nodes (11): CompositeTypes, Constants, Database, DatabaseWithoutInternals, DefaultSchema, Enums, Json, Tables (+3 more)

### Community 27 - "vista-personal.tsx"
Cohesion: 0.13
Nodes (30): desactivarCuentaAction(), AccionesDeCuenta(), AccionesDePersona(), aParamsCuentas(), aParamsPersonas(), Cabecera(), colC, colP (+22 more)

### Community 28 - "Configuracion TypeScript"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 29 - "identidad/application/consultas.ts"
Cohesion: 0.18
Nodes (27): GET(), VistaCatalogo(), CuentasEmpresa(), TablaEmpresas(), Acciones(), Contenido(), Contenido(), metadata (+19 more)

### Community 30 - "react"
Cohesion: 0.15
Nodes (19): ModalClave(), Ficha(), ModalFicha(), VINCULO, MenuPerfil(), EstadoTrabajo, FormFirma(), elegir() (+11 more)

### Community 31 - "trabajos/application/casos-uso.ts"
Cohesion: 0.25
Nodes (19): abrirOrdenTrabajo(), cerrarReporte(), contexto(), crearBacklog(), crearRequisicion(), editarBacklog(), guardarMiFirma(), noEncontrado() (+11 more)

### Community 32 - "pdf-f40.ts"
Cohesion: 0.06
Nodes (49): fflate@0.8.3, fflate, BANDA, BLANCO, CabeceraDiario, fechaCorta(), FONDO_SECCION, hhmm() (+41 more)

### Community 33 - "Cortes 07 a 11"
Cohesion: 0.17
Nodes (12): UNIQUE (empresa_id, id_importacion) para importar sin duplicar, Ranking de fallas por paradas no planificadas, Reportes diario (PDF) y mensual (Excel), Umbral por vencer configurable (porcentaje, horas o dias), Indices unicos parciales garantizan una cubierta por posicion, Neumaticos: montaje, medicion, rotacion, recapado, Salud de cubierta: cambiar, alerta, medir, OK, Dashboard por rol con vistas de base (+4 more)

### Community 34 - "Roadmap y cortes Pro"
Cohesion: 0.17
Nodes (13): Cola offline y /api/sync con idempotencia, ElectricSQL en Railway, replicacion logica con Supabase, Revisar LICENSE de ElectricSQL antes de empezar, Formulas en domain, no en SQL, Verificacion de plan Pro en el servidor, Cobro manual por transferencia; sin cobro antes de cerrar el corte, Terminos, privacidad y comprobantes SUNAT, Ley 29733 de proteccion de datos personales (+5 more)

### Community 35 - "modales-trabajo.tsx"
Cohesion: 0.44
Nodes (12): FormProgramar(), FormValidar(), AvisoFirma(), Clave(), FormAbrirOt(), FormCerrar(), FormEstadoRq(), FormReabrir() (+4 more)

### Community 36 - "lista-empresas.tsx"
Cohesion: 0.14
Nodes (24): Medición (app compilada, Firefox, planificador; promedio de 3 tras calentar), Resultado (2026-12-06), col, columnas(), leer(), ListaEmpresas(), Nombre(), SIN_FILAS (+16 more)

### Community 37 - "preventivos/application/casos-uso.ts"
Cohesion: 0.12
Nodes (28): contexto(), ejecutarPreventivo(), generarBacklogDesdeObservacion(), MOTIVO_BASE, noEncontrado(), reprogramarPreventivo(), validarPreventivo(), verPreventivo() (+20 more)

### Community 38 - "modales-preventivo.tsx"
Cohesion: 0.11
Nodes (35): backlogObservacionAction(), CAMPOS_PROGRAMAR, ejecutarAction(), errorPreventivo(), EstadoImportacion, EstadoPreventivo, importarAction(), json() (+27 more)

### Community 39 - "trabajos/[id]/page.tsx"
Cohesion: 0.13
Nodes (33): Ficha(), AccionesRegistro(), Contenido(), IntervencionesPage(), metadata, Contenido(), Dato(), Detalle() (+25 more)

### Community 40 - "Spec: tablas-compartidas — V1 (piloto Equipos)"
Cohesion: 0.09
Nodes (21): Boundaries, Commands, Comportamiento, Decisiones del usuario (2026-12-06), Decisiones ya tomadas (capability map, 2026-12-06), Objective, Out of Scope (Deferred), Project Structure (+13 more)

### Community 41 - "Flujo correctivo (docs)"
Cohesion: 0.14
Nodes (14): Nadie valida su propio cierre, salvo planificador autorizado, Codigos secuenciales BKL-, OT-AAAA-, RM-AAAA- (siguiente_codigo), Firmas: sin firma no se cierra; reabrir las invalida, Flujo correctivo: backlog, OT, RM, validacion, Cierre con clave de idempotencia y bloqueo de fila, Maquina de estados transicionar(estado, evento, rol, esPropio), Requisicion (RQ) con prefijo de empresa, Actividad OBSERVADO genera backlog origen PREVENTIVO (+6 more)

### Community 42 - "modales-equipo.tsx"
Cohesion: 0.15
Nodes (23): CAMPO_LECTURA, CAMPOS, crearEquipoAction(), editarEquipoAction(), errorEquipo(), EstadoEquipo, lecturaAction(), MENSAJES_ARCHIVO (+15 more)

### Community 43 - "intervenciones/application/casos-uso.ts"
Cohesion: 0.22
Nodes (25): aplicarRevision(), cerrarIntervencion(), cerrarOtConReporte(), contexto(), darVbIntervencion(), editarIntervencion(), exportarF40(), importarIntervenciones() (+17 more)

### Community 44 - "Membresia (docs)"
Cohesion: 0.16
Nodes (12): Funcion empresa_activa() usada por RLS, Bloqueo de login 3 intentos / 30 s en memoria, Membresia 30 dias con 3 de gracia y estados AL_DIA..INACTIVA, Modulo plataforma (superadmin), Pagos manuales registrados por superadmin, Validacion de RUC de 11 digitos unico, Cupo de cuentas por plan: Estandar 10, Pro 25, Matriz de permisos puede(rol, accion, recurso) (+4 more)

### Community 45 - "identidad/application/esquemas.ts"
Cohesion: 0.10
Nodes (17): EstadoClave, asignarPersonaSchema, busqueda, cambiarClaveSchema, cambiarRolSchema, CLAVES_CUENTAS, CLAVES_PERSONAS, consultaCuentasSchema (+9 more)

### Community 46 - "catalogos.ts"
Cohesion: 0.13
Nodes (16): CATALOGOS, CATEGORIA, CODIGOS_CATALOGO, CODIGOS_PARADA, DefCatalogo, DESCRIPCION, GRUPOS_CATALOGO, layoutValido() (+8 more)

### Community 47 - "neumaticos/actions.ts"
Cohesion: 0.18
Nodes (26): GET(), campos(), desmontarAction(), ejecutar(), errorNeumatico(), EstadoNeumaticoForm, guardarNeumaticoAction(), medirAction() (+18 more)

### Community 48 - "Modal"
Cohesion: 0.16
Nodes (21): AccionesFila(), ModalNuevaEmpresa(), ModalEquipo(), ModalLectura(), ModalF40(), ModalExcel(), ModalPersona(), ModalEditarPersona() (+13 more)

### Community 49 - "preventivos/[id]/page.tsx"
Cohesion: 0.10
Nodes (34): Diseño, Dato(), FichaEquipo(), PermisosFicha, PestanasEquipo(), Tab, TablaLecturas(), EquipoPage() (+26 more)

### Community 50 - "Estandares y base (docs)"
Cohesion: 0.22
Nodes (11): Capas por modulo: domain, application, infrastructure, ui, CI: lint, tipos, pruebas, npm audit, Dependabot, DomainError con codigo y Result, Next.js App Router + Tailwind + Vitest + Playwright + Supabase CLI, Autenticacion Supabase Auth sin MFA, Autorizacion: RLS denegar por defecto y doble barrera, Calidad de codigo senior (TS estricto, ADR), Guardia defineAction / defineRoute (pipeline de 11 pasos) (+3 more)

### Community 51 - "Catalogos y equipos (docs)"
Cohesion: 0.19
Nodes (11): Catalogos editables por empresa con seeds, categorias_equipo con tipo_medidor y nombre_flota, Regla: catalogo en uso se desactiva, no se borra, Correccion a la baja solo planificador con motivo y auditoria, Equipos: estado_operativo y estado_movilizacion, Horometro solo sube (dominio + trigger), Importacion Excel de equipos con errores por fila, Engrase: estados calculados al leer (+3 more)

### Community 52 - "Dependencias de produccion"
Cohesion: 0.12
Nodes (16): dependencies, lucide-react@^1.75.0, next@16.4.6, react@19.3.0, react-dom@19.3.0, react-hook-form@^7.92.0, read-excel-file@9.3.14, server-only@^0.0.1 (+8 more)

### Community 53 - "engrase/page.tsx"
Cohesion: 0.18
Nodes (25): Detalle(), EngraseEquipoPage(), metadata, EJEMPLO, FormPlan(), FormRegistrar(), ModalAviso(), ModalPlan() (+17 more)

### Community 54 - "Comportamiento actual → nuevo, por tarea"
Cohesion: 0.12
Nodes (16): Comportamiento actual → nuevo, por tarea, Criterios de aceptación, Decisiones del usuario (2026-12-02) — mandan sobre lo de arriba, Fuera de alcance (después), Límites (solo los que cambian), Objetivo, Spec Delta: Registro de intervenciones — mejora 3 (formulario, PDF con logo, avisos y velocidad), T10. Velocidad (+8 more)

### Community 55 - "Providers de la app"
Cohesion: 0.19
Nodes (10): 2. cache-cliente: React Query para lecturas, la página ya viene hidratada, geistMono, geistSans, metadata, RootLayout(), ErrorHttp, leerJson(), cliente() (+2 more)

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
Cohesion: 0.21
Nodes (6): @playwright/test, claveDe(), entrar(), entrar(), entrar(), entrar()

### Community 60 - "neumaticos/application/esquemas.ts"
Cohesion: 0.13
Nodes (18): decimal(), desmontarSchema, id, medida, medirSchema, montarSchema, neumaticoSchema, posicionesSchema (+10 more)

### Community 61 - "react"
Cohesion: 0.09
Nodes (29): next, react, CatalogosPage(), metadata, Cargando(), metadata, metadata, metadata (+21 more)

### Community 62 - "engrase/application/esquemas.ts"
Cohesion: 0.13
Nodes (15): 2. Lo que ya existe (cortes 1 a 8), cadaDias, cadaHoras, MAX_PUNTOS, registroSchema, vacioANulo, horometro, parsearHorometro() (+7 more)

### Community 63 - "lista-catalogo.tsx"
Cohesion: 0.23
Nodes (16): col, columnasCatalogo(), Estado(), ESTADOS, ESTILO_GRUPO, estiloDe(), Icono, leerCatalogos() (+8 more)

### Community 64 - "intervenciones.test.ts"
Cohesion: 0.08
Nodes (33): 4.1 Lo que ya funciona y se mantiene, GET(), listarIntervenciones(), CerrarEntrada, IniciarEntrada, iniciarSchema, leerConsultaIntervenciones(), ReposIntervenciones (+25 more)

### Community 65 - "Sesion y paginas protegidas (2)"
Cohesion: 0.50
Nodes (3): csp, nextConfig, securityHeaders

### Community 67 - "reportes.ts"
Cohesion: 0.15
Nodes (21): COLUMNAS, COLUMNAS_DIARIO, demora(), fechaExcel(), filaDiario(), hojaFormulario(), hojasMensual(), hora() (+13 more)

### Community 71 - "Tareas: Corte 9 — Neumáticos"
Cohesion: 0.13
Nodes (14): Punto de control A, Punto de control B, Punto de control C, - [ ] T10. Cierre (S), Tareas: Corte 9 — Neumáticos, - [x] T1. Dominio y permisos (M), - [x] T2. Tablas, índices y RLS (M), - [x] T3. Stock de cubiertas (L, en dos pasos) (+6 more)

### Community 72 - "reportes/infrastructure/index.ts"
Cohesion: 0.07
Nodes (47): server-only, GET(), GET(), consultaPagina(), crearCatalogosRepositorio(), tabla(), crearEquiposRepositorio(), lectorExcel (+39 more)

### Community 73 - "Spec: Mantify — Corte 9: Neumáticos — V1"
Cohesion: 0.11
Nodes (17): 10. Límites, 11. Diferencias con el corte 9, 12. Diferido, 13. Decisiones aprobadas, 14. Construido (2026-11-25), 15. Antes de empezar, 1. Objetivo, 3.1 Datos (+9 more)

### Community 75 - "neumaticos/application/casos-uso.ts"
Cohesion: 0.15
Nodes (27): contexto(), definirPosiciones(), desmontarNeumatico(), evaluar(), guardarNeumatico(), guardarUmbrales(), invalido(), listarNeumaticos() (+19 more)

### Community 76 - "Plan de implementación: Corte 8 — Engrase"
Cohesion: 0.29
Nodes (6): Decisiones, Dependencias, Plan de implementación: Corte 9 — Neumáticos, Preguntas abiertas, Resumen, Riesgos

### Community 77 - "obtener-dashboard.ts"
Cohesion: 0.09
Nodes (45): EstadoEngrase, Salud, SALUDES, EstadoPreventivo, DIAS_ALERTA, enAlerta(), estaVencido(), horometroEnAlerta() (+37 more)

### Community 78 - "preventivos-repositorio.ts"
Cohesion: 0.06
Nodes (35): crearLectorIntervenciones(), BacklogObservacionEntrada, backlogObservacionSchema, DatosEjecucion, DatosProgramacion, ejecutarSchema, id, ProgramarEntrada (+27 more)

### Community 79 - "exportar.ts"
Cohesion: 0.16
Nodes (16): GET(), ESTADOS_MOVILIZACION, DEFINICION, esModuloExcel(), exportarExcelModulo(), fechaHora(), FilasDe, FuentesExcel (+8 more)

### Community 81 - "Plan de implementación: Corte 10 — Dashboard, bandeja y exportaciones"
Cohesion: 0.33
Nodes (5): Dependencias, Plan de implementación: Corte 10 — Dashboard, bandeja y exportaciones, Preguntas abiertas, Resumen, Riesgos

### Community 82 - "catalogos/application/repositorios.ts"
Cohesion: 0.18
Nodes (10): ConsultaCatalogo, CatalogosRepositorio, ListaCatalogo, OpcionCategoria, CodigoCatalogo, Valores, catalogosCache, INVALIDA_CATALOGO (+2 more)

### Community 83 - "intervenciones/actions.ts"
Cohesion: 0.08
Nodes (50): CAMPO_ERROR, cerrarAction(), cerrarOtAction(), editarAction(), eliminarAction(), errorIntervencion(), EstadoImportacion, EstadoIntervencion (+42 more)

### Community 84 - "intervenciones/application/esquemas.ts"
Cohesion: 0.05
Nodes (48): CAUSAS_RAIZ, CerrarOtEntrada, CLAVES_CONSULTA_INTERVENCIONES, ConOtros, consultaIntervencionesSchema, DatosF40, DatosInicio, decimalOpcional (+40 more)

### Community 85 - "obtenerActor"
Cohesion: 0.13
Nodes (19): zod, descargar(), GET(), GET(), GET(), GET(), GET(), GET() (+11 more)

### Community 86 - "Módulo "Registro de intervenciones" — Mantify"
Cohesion: 0.12
Nodes (16): 1. Flujo general, 2. Roles y permisos, 3.1 Tarjeta de intervención, 3. Pantalla principal (lista de intervenciones), 4.1 Modal "🛑 Iniciar parada" (ancho 38rem), 4.2 Modal "📝 Registro de intervención · Reporte de mantenimiento" (ancho 46rem), 4.3 Validaciones al guardar (en este orden), 4.4 Qué pasa al guardar (+8 more)

### Community 87 - "dashboard.tsx"
Cohesion: 0.21
Nodes (12): Dashboard, ItemBandejaVista, Bandeja(), Bloque(), BloqueFlota(), Cifra, COLUMNAS, DashboardGestion() (+4 more)

### Community 88 - "modal-importar.tsx"
Cohesion: 0.21
Nodes (16): EstadoImportacion, importarAction(), Cifra(), FormImportar(), ModalImportar(), Nuevas(), Paso(), Cifra() (+8 more)

### Community 89 - "reglas-persona-cuenta.ts"
Cohesion: 0.10
Nodes (18): Boundaries, Code Style, Commands, Diseño, Objective, Open Questions, Out of Scope (Deferred), Project Structure (+10 more)

### Community 90 - "intervenciones/domain/importacion.ts"
Cohesion: 0.20
Nodes (14): HOROMETRO_MAX, ALIAS, Campo, clave(), COLUMNAS_PLANTILLA, ErrorFila, fechaHora(), horometro() (+6 more)

### Community 91 - "equipos/application/esquemas.ts"
Cohesion: 0.14
Nodes (14): campos, CLAVES_CONSULTA_EQUIPOS, consultaEquiposSchema, CrearEquipoEntrada, EditarEquipoEntrada, LecturaEntrada, MovilizacionEntrada, ORDENES_EQUIPO (+6 more)

### Community 92 - "vista-previa-pdf.ts"
Cohesion: 0.13
Nodes (20): MENSAJES, bajar(), pdfVistaPrevia(), precargarLogoPdf(), VistaPreviaEntrada, vistaPreviaSchema, IntervencionDetalle, OpcionesIntervencion (+12 more)

### Community 93 - "acciones-fila.tsx"
Cohesion: 0.11
Nodes (36): GET(), FormBaja(), FormEditar(), crearEmpresaAction(), darDeBajaAction(), editarEmpresaAction(), EstadoFormulario, guardarLogo() (+28 more)

### Community 94 - "boton"
Cohesion: 0.12
Nodes (21): @tanstack/react-query, MENSAJE, MESES, CuentaFila, AccionCuenta, AccionesCuenta(), BotonDesactivarCuenta(), Dato() (+13 more)

### Community 95 - "Tareas: Registro de intervenciones"
Cohesion: 0.20
Nodes (9): Al cerrar, F0 — Renombre y limpieza (sin cambiar reglas), F1 — Catálogos de prueba, F2 — Permisos y visibilidad, F3 — Formato F-40 y V°B°, F4 — PDF con imágenes, F5 — Cierre de OT y Engrase, F6 — Reportes, importación, WhatsApp (+1 more)

### Community 96 - "intervenciones.spec.ts"
Cohesion: 0.29
Nodes (3): entrar(), ir(), motivo()

### Community 97 - "listarEmpresasPagina"
Cohesion: 0.21
Nodes (8): LectorPlataforma, leerComoSuperadmin(), listarEmpresas(), listarEmpresasPagina(), obtenerEmpresa(), Medido (next start, Firefox), Notas, Tareas: Empresas (acceso-rls + cache-cliente + tablas-compartidas)

### Community 98 - "Tareas: Corte 10 — Dashboard, bandeja y exportaciones"
Cohesion: 0.22
Nodes (8): Punto de control B, Tareas: Corte 10 — Dashboard, bandeja y exportaciones, - [x] T1. Dominio puro (M), - [x] T2. Funciones de lectura en la base (M), - [x] T4. Excel por módulo, PDF de la OT y `/reportes` (L, en dos pasos), - [x] T5. JSON de la empresa para el planificador (M), - [x] T6. Respaldo por empresa para el superadmin (M), - [x] T7. Cierre (S)

### Community 99 - "LectorIntervenciones"
Cohesion: 0.14
Nodes (4): previsualizar(), CatalogosF40, LectorIntervenciones, IntervencionRanking

### Community 100 - "neumaticos.spec.ts"
Cohesion: 0.32
Nodes (4): entrar(), ir(), irAFila(), irAlMapa()

### Community 101 - "cuentas.spec.ts"
Cohesion: 0.29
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

### Community 105 - "trabajos/application/esquemas.ts"
Cohesion: 0.12
Nodes (16): AbrirOtEntrada, abrirOtSchema, CerrarReporteEntrada, CrearBacklogEntrada, EditarBacklogEntrada, editarBacklogSchema, EstadoRequisicionEntrada, estadoRequisicionSchema (+8 more)

### Community 106 - "importar-equipos.ts"
Cohesion: 0.12
Nodes (25): GET(), Archivo, fijo(), MOTIVO_BASE, ORDEN_HOJA, plantillaImportacion(), rango(), COLUMNAS_PLANTILLA (+17 more)

### Community 108 - "catalogos/application/esquemas.ts"
Cohesion: 0.17
Nodes (14): 3. tablas-compartidas: búsqueda, filtros, orden y página en la base, CambiarActivoEntrada, cambiarActivoSchema, catalogoSchema, CLAVES_CONSULTA_CATALOGO, consultaCatalogoSchema, ElementoEntrada, idOpcional (+6 more)

### Community 109 - "engrase.spec.ts"
Cohesion: 0.47
Nodes (4): abrirEquipo(), entrar(), fila(), ir()

### Community 110 - "responderJson"
Cohesion: 0.17
Nodes (12): Medición (app compilada, Firefox, planificador; promedio de 3–4 tras calentar), Pruebas, Resultado (2026-12-06), GET(), GET(), responderJson(), opcionesEquipo(), leerConsultaCatalogo() (+4 more)

### Community 111 - "costos.ts"
Cohesion: 0.67
Nodes (3): costoPorHora(), PuntoDesgaste, redondear()

### Community 112 - "engrase/application/repositorios.ts"
Cohesion: 0.16
Nodes (11): AvisoEntrada, PlanEntrada, RegistroEntrada, EmpresaEngrase, EngraseRepositorio, EquipoEngrase, FilaEngrase, ListadoEngrase (+3 more)

### Community 114 - "engrase/actions.ts"
Cohesion: 0.27
Nodes (13): configurarAvisoAction(), errorEngrase(), EstadoEngraseForm, guardarPlanAction(), MENSAJES, primerError(), registrarAction(), terminar() (+5 more)

### Community 115 - "Spec: acceso-rls — V1"
Cohesion: 0.15
Nodes (12): Alcance (V1), Boundaries, Code Style, Commands, Hallazgos (verificados 2026-12-06), Objective, Open Questions, Out of Scope (Deferred) (+4 more)

### Community 116 - "estado-engrase.ts"
Cohesion: 0.22
Nodes (10): calcularEstado(), ESTADOS_ENGRASE, Frecuencia, margen(), RANGO_AVISO, redondear(), Situacion, TIPOS_AVISO (+2 more)

### Community 117 - "Cómo"
Cohesion: 0.18
Nodes (10): Base (un solo viaje), Cómo, Decisiones del usuario, Dominio (`importacion.ts`), Interfaz (`modal-importar.tsx`), Lectura (`excel-lector.ts`), Plan: Importar equipos con categorías y ubicaciones nuevas, Plantilla (`plantillaImportacion` + `crearXlsx`) (+2 more)

### Community 118 - "4. Interfaz"
Cohesion: 0.20
Nodes (9): 1. Base de datos: relaciones solo por id (regla general), 2. Cambios en la base, 4.2 Formularios con react-hook-form (`useFormulario`), 4.3 Aviso al salir de un formulario a medio llenar, 4.4 Responsivo en todos los módulos, 4.5 Compatible con Safari (iPhone y Mac), 4. Interfaz, 5. Antes de terminar un cambio (+1 more)

### Community 119 - "engrase.test.ts"
Cohesion: 0.20
Nodes (7): AHORA, D10, H250, PCT20, PLANTILLAS, repos(), ULT

### Community 120 - "@supabase/supabase-js"
Cohesion: 0.22
Nodes (6): @supabase/supabase-js@^2.119.0, @supabase/supabase-js, T2. Horómetro de parada y de salida, CUENTAS, revisar(), TABLAS

### Community 121 - "LectorEngrase"
Cohesion: 0.22
Nodes (3): LectorEngrase, Plantilla, Punto

### Community 122 - "sharp"
Cohesion: 0.29
Nodes (7): sharp@^0.35.6, sharp, 3. Rendimiento: máximo 1 s, De dónde sale la lentitud, Reglas, esWebp(), webpAJpeg()

### Community 123 - "Requerimientos de rendimiento: cómo aplicar los 3 módulos a una pantalla"
Cohesion: 0.25
Nodes (7): 0. Antes de empezar, 1. acceso-rls: el permiso y los datos van a la vez, 4. Pruebas y medición, 5. Trampas conocidas, 6. Qué NO hacer, 7. Estado por módulo (2026-12-07), Requerimientos de rendimiento: cómo aplicar los 3 módulos a una pantalla

### Community 124 - "Tareas: Registro de intervenciones — mejora 3"
Cohesion: 0.25
Nodes (7): Fase A — Base, Fase B — react-hook-form, Fase C — Formulario F-40, Fase D — Avisos, carga, móvil, Fase E — Logo y PDF, Fase F — Velocidad, Tareas: Registro de intervenciones — mejora 3

### Community 125 - "engrase-repositorio.ts"
Cohesion: 0.48
Nodes (3): crearEngraseRepositorio(), crearLectorEngrase(), reposEngrase()

### Community 126 - "Plan: cache-cliente (piloto Equipos)"
Cohesion: 0.33
Nodes (5): Fase 1 — Base compartida (sin cambiar pantallas), Fase 2 — Lectura de Equipos por React Query, Fase 3 — Escritura con invalidación, Fase 4 — Verificación y cierre, Plan: cache-cliente (piloto Equipos)

### Community 127 - "Plan: Personal y cuentas con acceso-rls + cache-cliente + tablas-compartidas"
Cohesion: 0.33
Nodes (5): Checkpoints, Cómo está hoy, Plan: Personal y cuentas con acceso-rls + cache-cliente + tablas-compartidas, Qué cambia, Riesgos

### Community 128 - "Plan: tablas-compartidas (piloto Equipos)"
Cohesion: 0.33
Nodes (5): Checkpoints, Dependencias, Orden y por qué, Plan: tablas-compartidas (piloto Equipos), Riesgos

### Community 129 - "Plan: Registro de intervenciones — mejora 3"
Cohesion: 0.40
Nodes (4): Orden y por qué, Plan: Registro de intervenciones — mejora 3, Puntos de control, Riesgos

### Community 130 - "Plan: Empresas con acceso-rls + cache-cliente + tablas-compartidas"
Cohesion: 0.40
Nodes (4): Checkpoints, Cómo está hoy, Plan: Empresas con acceso-rls + cache-cliente + tablas-compartidas, Riesgos

### Community 131 - "Tareas: cache-cliente (piloto Equipos)"
Cohesion: 0.40
Nodes (4): Fase 2 — Lectura, Fase 3 — Escritura, Fase 4 — Cierre, Tareas: cache-cliente (piloto Equipos)

### Community 134 - "Plan: Cargos con acceso-rls + cache-cliente + tablas-compartidas"
Cohesion: 0.50
Nodes (3): Checkpoints, Plan: Cargos con acceso-rls + cache-cliente + tablas-compartidas, Riesgos

### Community 135 - "Tareas: Personal y cuentas (acceso-rls + cache-cliente + tablas-compartidas)"
Cohesion: 0.50
Nodes (3): Cambios respecto al plan, Medido (next start, Firefox), Tareas: Personal y cuentas (acceso-rls + cache-cliente + tablas-compartidas)

## Knowledge Gaps
- **34 isolated node(s):** `UNIQUE (empresa_id, id_importacion) para importar sin duplicar`, `Reportes diario (PDF) y mensual (Excel)`, `Umbral por vencer configurable (porcentaje, horas o dias)`, `Indices unicos parciales garantizan una cubierta por posicion`, `Exportaciones PDF, Excel, JSON` (+29 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 834 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Result` connect `Result` to `equipos/application/repositorios.ts`, `ok`, `LectorExcel`, `Casos de uso de plataforma`, `err`, `Estados y permisos de trabajos`, `Acciones de trabajos`, `neumaticos/application/repositorios.ts`, `DomainError`, `fotos.ts`, `identidad/application/consultas.ts`, `trabajos/application/casos-uso.ts`, `preventivos/application/casos-uso.ts`, `modales-preventivo.tsx`, `intervenciones/application/casos-uso.ts`, `neumaticos/actions.ts`, `reportes/infrastructure/index.ts`, `neumaticos/application/casos-uso.ts`, `obtener-dashboard.ts`, `preventivos-repositorio.ts`, `exportar.ts`, `catalogos/application/repositorios.ts`, `intervenciones/actions.ts`, `intervenciones/application/esquemas.ts`, `obtenerActor`, `acciones-fila.tsx`, `importar-equipos.ts`, `responderJson`, `engrase/application/repositorios.ts`, `engrase/actions.ts`, `estado-engrase.ts`?**
  _High betweenness centrality (0.066) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `DomainError` (e.g. with `7. Estilo de código` and `7. Estilo de código`) actually correct?**
  _`DomainError` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `UNIQUE (empresa_id, id_importacion) para importar sin duplicar`, `Reportes diario (PDF) y mensual (Excel)`, `Umbral por vencer configurable (porcentaje, horas o dias)` to the rest of the system?**
  _34 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `equipos/application/repositorios.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08377896613190731 - nodes in this community are weakly interconnected._
- **Why does `ok()` connect `ok` to `equipos/application/repositorios.ts`, `Result`, `Casos de uso de plataforma`, `err`, `Estados y permisos de trabajos`, `DomainError`, `equipos/domain/importacion.ts`, `fotos.ts`, `identidad/application/consultas.ts`, `trabajos/application/casos-uso.ts`, `preventivos/application/casos-uso.ts`, `modales-preventivo.tsx`, `trabajos/[id]/page.tsx`, `Spec: tablas-compartidas — V1 (piloto Equipos)`, `intervenciones/application/casos-uso.ts`, `catalogos.ts`, `neumaticos/application/esquemas.ts`, `intervenciones.test.ts`, `reportes/infrastructure/index.ts`, `neumaticos/application/casos-uso.ts`, `obtener-dashboard.ts`, `preventivos-repositorio.ts`, `exportar.ts`, `intervenciones/application/esquemas.ts`, `obtenerActor`, `acciones-fila.tsx`, `listarEmpresasPagina`, `importar-equipos.ts`, `responderJson`, `estado-engrase.ts`, `engrase.test.ts`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `Result` (e.g. with `7. Estilo de código` and `7. Estilo de código`) actually correct?**
  _`Result` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `Result` be split into smaller, more focused modules?**
  _Cohesion score 0.07198228128460686 - nodes in this community are weakly interconnected._