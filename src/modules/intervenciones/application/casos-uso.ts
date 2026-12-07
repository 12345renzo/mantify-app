import {
  LIMITES_IMPORTACION,
  pareceXlsx,
} from "@/modules/equipos/domain/importacion";
import {
  empresaDeTrabajo,
  exigirPermiso,
  leerConPermiso,
  type ActorEntrada,
} from "@/modules/identidad/application/acceso";
import { tieneCodigo } from "@/modules/identidad/domain/codigos-operaciones";
import { revisarImagenes } from "@/modules/trabajos/application/casos-uso";
import type { Actor } from "@/shared/kernel/actor";
import { DomainError } from "@/shared/kernel/errors";
import {
  diasEntre,
  hoyEn,
  sumarDias,
  type FechaISO,
} from "@/shared/kernel/fechas";
import { POR_PAGINA_TABLA, paginasDe } from "@/shared/kernel/pagina";
import { err, ok, type Result } from "@/shared/kernel/result";
import { webpAJpeg } from "@/shared/exportar/imagenes-pdf";
import { crearXlsx } from "@/shared/exportar/xlsx";
import {
  ahoraEn,
  duracionHoras,
  fechaDe,
  type FechaHora,
} from "../domain/duracion";
import {
  COLUMNAS_PLANTILLA,
  prepararImportacion,
  type ErrorFila,
} from "../domain/importacion";
import {
  RESPONSABLES_DEMORA,
  RESPONSABLES_PARADA,
} from "../domain/responsables";
import {
  horasRealesValidas,
  puedeCorregir,
  puedeImportar,
  puedeValidar,
} from "../domain/acceso";
import {
  diaPorDefecto,
  filtrar,
  finDeMes,
  resumen,
  tiraSemana,
  vistasDe,
} from "../domain/listado";
import { rankingFallas, type FilaRanking } from "../domain/ranking-fallas";
import {
  MAX_FOTOS_INTERVENCION,
  revisarIntervencion,
  type TramoIntervencion,
} from "../domain/revision-intervencion";
import { pdfF40 } from "./pdf-f40";
import { rutaLogo } from "@/shared/kernel/logo-empresa";
import { pdfDiario } from "./pdf-diario";
import { hojasMensual } from "./reportes";
import type {
  ConsultaIntervenciones,
  CerrarEntrada,
  CerrarOtEntrada,
  EditarEntrada,
  RegistrarEntrada,
  VbEntrada,
  IniciarEntrada,
} from "./esquemas";
import type {
  FiltroReporte,
  OpcionesIntervencion,
  Intervencion,
  IntervencionDetalle,
  ReposIntervenciones,
} from "./repositorios";

export const MAX_DIAS_REPORTE = 366;

const noEncontrada = () =>
  err(new DomainError("NOT_FOUND", "intervencion no existe"));

// Acceso, empresa (por RLS, sin esperar su id) y lo que pida `cargar`, todo a la vez.
async function contexto<T = undefined>(
  actor: ActorEntrada,
  accion: "leer" | "crear" | "editar",
  repos: Pick<ReposIntervenciones, "trabajos">,
  soloPlanificacion = false,
  // Sale antes de conocer el acceso: solo lecturas que RLS limita a la empresa del usuario.
  cargar?: () => Promise<T>,
  // La página puede pedirla antes, a la vez que la sesión (RLS solo deja ver la propia).
  empresaPrecargada?: ReturnType<
    ReposIntervenciones["trabajos"]["lector"]["empresa"]
  >,
) {
  const r = await leerConPermiso(
    actor,
    accion,
    "intervenciones",
    Promise.all([
      empresaPrecargada ?? repos.trabajos.lector.empresa(null),
      cargar?.(),
    ]),
  );
  if (!r.ok) return r;
  if (soloPlanificacion && !puedeImportar(r.value.actor.rol)) {
    return err(new DomainError("FORBIDDEN", "solo el planificador"));
  }
  const [empresa, extra] = r.value.datos;
  return ok({
    actor: r.value.actor,
    empresaId: r.value.empresaId,
    empresa,
    extra: extra as T,
  });
}

// Sin el código del registro de intervenciones la empresa no crea registros (antes de subir fotos).
// La base lo revisa igual en cada insert (trigger intervenciones_exigir_codigo).
function exigirCodigo(empresa: { codigoRegistroIntervencion: string }): Result<void> {
  return tieneCodigo(empresa.codigoRegistroIntervencion)
    ? ok(undefined)
    : err(new DomainError("SIN_CODIGO", "registro_intervencion"));
}

// Rango de fechas válido y acotado (la base vuelve a limitarlo).
function rango(f: FiltroReporte): Result<FiltroReporte> {
  const dias = diasEntre(f.desde, f.hasta);
  return dias < 0 || dias > MAX_DIAS_REPORTE
    ? err(new DomainError("VALIDATION", "rango_no_valido"))
    : ok(f);
}

export async function reporteIntervenciones(
  actor: Actor | null,
  filtro: FiltroReporte,
  repos: Pick<ReposIntervenciones, "lector">,
): Promise<Result<Intervencion[]>> {
  const permiso = exigirPermiso(actor, "leer", "intervenciones");
  if (!permiso.ok) return permiso;
  const empresa = empresaDeTrabajo(permiso.value, null);
  if (!empresa.ok) return empresa;
  const r = rango(filtro);
  if (!r.ok) return r;
  return ok(await repos.lector.reporte(r.value));
}

// Una intervención de la lista con lo que el usuario puede hacer con ella (mismas reglas que la base).
export type FilaLista = Intervencion & { valida: boolean; corrige: boolean };

export type ListaIntervenciones =
  | {
      vista: "registro";
      // Día y mes que se sirvieron (sin valor en la URL = hoy).
      fecha: FechaISO;
      mes: string;
      filas: FilaLista[];
      total: number;
      pagina: number;
      horas: number;
      abiertas: FilaLista[];
      tira: { dia: FechaISO; n: number }[];
      resumen: ReturnType<typeof resumen> & { mes: string };
    }
  | { vista: "validar"; filas: FilaLista[]; mias: number }
  | { vista: "observados"; filas: FilaLista[] };

// La lista de la pantalla (Registro, Por validar u Observados) en un solo viaje: el permiso va a la vez
// que el último año (RLS: solo lo que el usuario puede ver), y aquí se filtra, se pagina y se resume.
// shortcut: trae el año entero (≈ 100 filas hoy); si una empresa pasa de unos miles al año, paginar en la base.
export async function listarIntervenciones(
  actor: ActorEntrada,
  c: ConsultaIntervenciones,
  repos: Pick<ReposIntervenciones, "lector">,
  hoy: FechaISO = hoyEn("America/Lima"),
): Promise<Result<ListaIntervenciones>> {
  const haceUnAnio = sumarDias(hoy, -365);
  const r = await leerConPermiso(
    actor,
    "leer",
    "intervenciones",
    repos.lector.reporte({ desde: haceUnAnio, hasta: hoy, abiertas: true }),
  );
  if (!r.ok) return r;
  const { actor: yo, datos: anio } = r.value;
  const marcar = (p: Intervencion): FilaLista => ({
    ...p,
    valida: puedeValidar(yo, p),
    corrige: puedeCorregir(yo, p),
  });

  const vista = vistasDe(yo.rol).includes(c.vista) ? c.vista : "registro";
  if (vista === "validar") {
    const filas = anio.filter((p) => p.vbEstado === "PENDIENTE").map(marcar);
    return ok({ vista, filas, mias: filas.filter((p) => p.valida).length });
  }
  if (vista === "observados") {
    return ok({
      vista,
      filas: anio.filter((p) => p.vbEstado === "OBSERVADO").map(marcar),
    });
  }

  const fecha = c.fecha && c.fecha <= hoy ? c.fecha : diaPorDefecto(anio, hoy);
  const mes = c.mes && c.mes <= hoy.slice(0, 7) ? c.mes : fecha.slice(0, 7);
  const [desde, hasta] =
    c.modo === "dia"
      ? [fecha, fecha]
      : c.modo === "mes"
        ? [`${mes}-01` as FechaISO, finDeMes(mes)]
        : [haceUnAnio, hoy];
  // Un mes de hace más de un año se consulta aparte.
  let base = anio;
  if (desde < haceUnAnio) {
    const f = rango({ desde, hasta });
    if (!f.ok) return f;
    base = await repos.lector.reporte(f.value);
  }
  const filtro = { motivo: c.motivo, q: c.q };
  const enRango = filtrar(
    base.filter(
      (p) =>
        p.estado === "CERRADA" &&
        fechaDe(p.inicio) >= desde &&
        fechaDe(p.inicio) <= hasta,
    ),
    filtro,
  );
  // Mes y Todas: de la más reciente a la más antigua; el día, en orden de parada.
  if (c.modo !== "dia") enRango.reverse();
  const pagina = Math.min(c.pagina, paginasDe(enRango.length));
  const mesResumen = c.modo === "mes" ? mes : fecha.slice(0, 7);
  return ok({
    vista,
    fecha,
    mes,
    filas: enRango
      .slice((pagina - 1) * POR_PAGINA_TABLA, pagina * POR_PAGINA_TABLA)
      .map(marcar),
    total: enRango.length,
    pagina,
    horas:
      Math.round(
        enRango.reduce((x, p) => x + (p.duracionHoras ?? 0), 0) * 100,
      ) / 100,
    abiertas: filtrar(
      anio.filter((p) => p.estado === "ABIERTA"),
      filtro,
    ).map(marcar),
    tira: tiraSemana(anio, hoy),
    resumen: {
      mes: mesResumen,
      ...resumen(base.filter((p) => fechaDe(p.inicio).startsWith(mesResumen))),
    },
  });
}

export async function rankingIntervenciones(
  actor: Actor | null,
  periodo: { desde: FechaISO; hasta: FechaISO },
  repos: Pick<ReposIntervenciones, "lector">,
): Promise<Result<FilaRanking[]>> {
  // Toda la empresa (solo equipo y horas), aunque el técnico o el supervisor vean solo lo suyo.
  const permiso = exigirPermiso(actor, "leer", "intervenciones");
  if (!permiso.ok) return permiso;
  const r = rango(periodo);
  if (!r.ok) return r;
  return ok(rankingFallas(await repos.lector.ranking(periodo), periodo));
}

export async function opcionesIntervencion(
  actor: ActorEntrada,
  repos: Pick<ReposIntervenciones, "lector">,
): Promise<Result<OpcionesIntervencion>> {
  const r = await leerConPermiso(
    actor,
    "crear",
    "intervenciones",
    repos.lector.opciones(),
  );
  return r.ok ? ok(r.value.datos) : r;
}

export type VistaIntervencion = {
  intervencion: IntervencionDetalle;
  cierra: boolean;
  // Corrige una cerrada (vuelve a V°B° pendiente).
  edita: boolean;
  valida: boolean;
  elimina: boolean;
  ahora: FechaHora;
  hoy: FechaISO;
};

export async function verIntervencion(
  actor: Actor | null,
  id: string,
  repos: ReposIntervenciones,
  ahora: Date = new Date(),
  // La página puede pedirla antes, a la vez que la sesión (RLS ya filtra por usuario).
  precargada?: Promise<IntervencionDetalle | null>,
  empresaPrecargada?: ReturnType<
    ReposIntervenciones["trabajos"]["lector"]["empresa"]
  >,
): Promise<Result<VistaIntervencion | null>> {
  const c = await contexto(
    actor,
    "leer",
    repos,
    false,
    () => precargada ?? repos.lector.obtener(id),
    empresaPrecargada,
  );
  if (!c.ok) return c;
  const p = c.value.extra;
  if (!p) return ok(null);
  const escribe = exigirPermiso(c.value.actor, "editar", "intervenciones").ok;
  return ok({
    intervencion: p,
    cierra:
      escribe && p.estado === "ABIERTA" && puedeCorregir(c.value.actor, p),
    edita: escribe && p.estado === "CERRADA" && puedeCorregir(c.value.actor, p),
    valida: puedeValidar(c.value.actor, p),
    elimina: exigirPermiso(c.value.actor, "dar_baja", "intervenciones").ok,
    ahora: ahoraEn(c.value.empresa.zonaHoraria, ahora),
    hoy: hoyEn(c.value.empresa.zonaHoraria, ahora),
  });
}

// Otras paradas del equipo que podrían cruzarse: las abiertas y las del último mes.
async function otrasDelEquipo(
  repos: Pick<ReposIntervenciones, "lector">,
  equipoId: string,
  desde: FechaHora,
  hoy: FechaISO,
) {
  const lista = await repos.lector.reporte({
    desde: sumarDias(fechaDe(desde), -31),
    hasta: hoy,
    abiertas: true,
    equipoId,
  });
  return lista.map((o) => ({
    id: o.id,
    equipoId: o.equipoId,
    motivo: o.motivoCodigo,
    inicio: o.inicio,
    fin: o.fin,
  }));
}

// Lo que bloquea se devuelve como error; el cruce sin confirmar, como "cruce" (la pantalla pide confirmarlo).
function aplicarRevision(
  avisos: ReturnType<typeof revisarIntervencion>,
  confirmarCruce: boolean,
): Result<void> {
  const bloquea = avisos.find((a) => a.bloquea);
  if (bloquea) {
    return err(new DomainError("VALIDATION", bloquea.codigo.toLowerCase()));
  }
  if (avisos.some((a) => a.codigo === "CRUCE") && !confirmarCruce) {
    return err(new DomainError("VALIDATION", "cruce"));
  }
  return ok(undefined);
}

async function subirFotos(
  repos: ReposIntervenciones,
  empresaId: string,
  fotos: Uint8Array[],
): Promise<Result<string[]>> {
  const tipos = revisarImagenes(fotos);
  if (!tipos.ok) return tipos;
  // shortcut: si la base rechaza después de subir, las fotos quedan huérfanas (igual que en backlogs).
  // En paralelo: una subida por foto, todas a la vez.
  const subidas = await Promise.all(
    fotos.map((bytes, i) =>
      repos.trabajos.trabajos.subirImagen(
        empresaId,
        "intervenciones",
        bytes,
        tipos.value[i],
      ),
    ),
  );
  const fallo = subidas.find((r) => !r.ok);
  if (fallo && !fallo.ok) return fallo;
  return ok(subidas.map((r) => (r.ok ? r.value : "")));
}

// Inicio: el equipo queda en mantenimiento.
export async function iniciarIntervencion(
  actor: Actor | null,
  entrada: IniciarEntrada,
  fotos: Uint8Array[],
  repos: ReposIntervenciones,
  ahora: Date = new Date(),
): Promise<Result<{ id: string }>> {
  const c = await contexto(actor, "crear", repos, false, () =>
    repos.lector.motivo(entrada.motivoId),
  );
  if (!c.ok) return c;
  const codigo = exigirCodigo(c.value.empresa);
  if (!codigo.ok) return codigo;
  const zona = c.value.empresa.zonaHoraria;
  if (entrada.inicio > ahoraEn(zona, ahora)) {
    return err(new DomainError("VALIDATION", "fecha_futura"));
  }
  if (fotos.length > MAX_FOTOS_INTERVENCION) {
    return err(new DomainError("VALIDATION", "fotos_maximo"));
  }
  const motivo = c.value.extra;
  if (!motivo) return err(new DomainError("VALIDATION", "motivo_no_valido"));
  const otras = await otrasDelEquipo(
    repos,
    entrada.equipoId,
    entrada.inicio,
    hoyEn(zona, ahora),
  );
  const revision = aplicarRevision(
    revisarIntervencion(
      {
        equipoId: entrada.equipoId,
        motivo: motivo.codigo,
        inicio: entrada.inicio,
        fin: null,
        horometroInicio: entrada.horometroInicio,
        horometroFin: null,
      },
      otras,
    ),
    entrada.confirmarCruce,
  );
  if (!revision.ok) return revision;
  const rutas = await subirFotos(repos, c.value.empresaId, fotos);
  if (!rutas.ok) return rutas;
  const { clave, confirmarCruce, ...datos } = entrada;
  return repos.intervenciones.iniciar(
    datos,
    rutas.value,
    confirmarCruce,
    clave,
  );
}

// Cierre: salida posterior, horómetro que no baja, sin duplicados; el cruce se confirma.
export async function cerrarIntervencion(
  actor: Actor | null,
  entrada: CerrarEntrada,
  fotos: Uint8Array[],
  repos: ReposIntervenciones,
  ahora: Date = new Date(),
): Promise<Result<void>> {
  const c = await contexto(actor, "editar", repos, false, () =>
    repos.lector.obtener(entrada.intervencionId, false),
  );
  if (!c.ok) return c;
  const zona = c.value.empresa.zonaHoraria;
  const p = c.value.extra;
  if (!p) return noEncontrada();
  if (!puedeCorregir(c.value.actor, p)) {
    return err(new DomainError("FORBIDDEN", "no autorizado"));
  }
  if (p.estado !== "ABIERTA") {
    return err(new DomainError("CONFLICT", "estado_cambio"));
  }
  if (entrada.fin > ahoraEn(zona, ahora)) {
    return err(new DomainError("VALIDATION", "fecha_futura"));
  }
  if (p.fotos.length + fotos.length > MAX_FOTOS_INTERVENCION) {
    return err(new DomainError("VALIDATION", "fotos_maximo"));
  }
  // Cruce y duplicado los revisa la base al guardar (_intervencion_cruce → «cruce», índice
  // intervenciones_duplicado), con los mismos mensajes: consultarlos antes era un viaje más en fila.
  const otras: TramoIntervencion[] = [];
  const revision = aplicarRevision(
    revisarIntervencion(
      {
        id: p.id,
        equipoId: p.equipoId,
        motivo: p.motivoCodigo,
        inicio: p.inicio,
        fin: entrada.fin,
        horometroInicio: p.horometroInicio,
        horometroFin: entrada.horometroFin,
      },
      otras,
    ),
    entrada.confirmarCruce,
  );
  if (!revision.ok) return revision;
  if (
    !horasRealesValidas(
      entrada.horasReales,
      duracionHoras(p.inicio, entrada.fin),
    )
  ) {
    return err(new DomainError("VALIDATION", "horas_reales"));
  }
  const rutas = await subirFotos(repos, c.value.empresaId, fotos);
  if (!rutas.ok) return rutas;
  const { intervencionId, clave, confirmarCruce, ...datos } = entrada;
  return repos.intervenciones.cerrar(
    intervencionId,
    datos,
    rutas.value,
    confirmarCruce,
    clave,
  );
}

// Trabajo ya terminado: se registra con el F-40 completo de una vez.
export async function registrarIntervencion(
  actor: Actor | null,
  entrada: RegistrarEntrada,
  fotos: Uint8Array[],
  repos: ReposIntervenciones,
  ahora: Date = new Date(),
): Promise<Result<{ id: string; codigo: string }>> {
  const c = await contexto(actor, "crear", repos, false, () =>
    repos.lector.motivo(entrada.motivoId),
  );
  if (!c.ok) return c;
  const codigo = exigirCodigo(c.value.empresa);
  if (!codigo.ok) return codigo;
  const zona = c.value.empresa.zonaHoraria;
  if (entrada.fin > ahoraEn(zona, ahora)) {
    return err(new DomainError("VALIDATION", "fecha_futura"));
  }
  if (fotos.length > MAX_FOTOS_INTERVENCION) {
    return err(new DomainError("VALIDATION", "fotos_maximo"));
  }
  const motivo = c.value.extra;
  if (!motivo) return err(new DomainError("VALIDATION", "motivo_no_valido"));
  // Cruce y duplicado los revisa la base al guardar (_intervencion_cruce → «cruce», índice
  // intervenciones_duplicado), con los mismos mensajes: consultarlos antes era un viaje más en fila.
  const otras: TramoIntervencion[] = [];
  const revision = aplicarRevision(
    revisarIntervencion(
      {
        equipoId: entrada.equipoId,
        motivo: motivo.codigo,
        inicio: entrada.inicio,
        fin: entrada.fin,
        horometroInicio: entrada.horometroInicio,
        horometroFin: entrada.horometroFin,
      },
      otras,
    ),
    entrada.confirmarCruce,
  );
  if (!revision.ok) return revision;
  if (
    !horasRealesValidas(
      entrada.horasReales,
      duracionHoras(entrada.inicio, entrada.fin),
    )
  ) {
    return err(new DomainError("VALIDATION", "horas_reales"));
  }
  const rutas = await subirFotos(repos, c.value.empresaId, fotos);
  if (!rutas.ok) return rutas;
  const { clave, confirmarCruce, ...datos } = entrada;
  return repos.intervenciones.registrar(
    datos,
    rutas.value,
    confirmarCruce,
    clave,
  );
}

// Corregir una cerrada: el V°B° vuelve a pendiente y la firma del supervisor deja de valer.
export async function editarIntervencion(
  actor: Actor | null,
  entrada: EditarEntrada,
  fotos: Uint8Array[],
  repos: ReposIntervenciones,
  ahora: Date = new Date(),
): Promise<Result<void>> {
  const c = await contexto(actor, "editar", repos, false, () =>
    Promise.all([
      repos.lector.obtener(entrada.intervencionId, false),
      repos.lector.motivo(entrada.motivoId),
    ]),
  );
  if (!c.ok) return c;
  const zona = c.value.empresa.zonaHoraria;
  const [p, motivoNuevo] = c.value.extra;
  if (!p) return noEncontrada();
  if (!puedeCorregir(c.value.actor, p)) {
    return err(new DomainError("FORBIDDEN", "no autorizado"));
  }
  if (p.estado !== "CERRADA")
    return err(new DomainError("CONFLICT", "estado_cambio"));
  if (entrada.fin > ahoraEn(zona, ahora)) {
    return err(new DomainError("VALIDATION", "fecha_futura"));
  }
  const quedan = p.fotos.filter(
    (f) => !entrada.quitarFotos.includes(f.id),
  ).length;
  if (quedan + fotos.length > MAX_FOTOS_INTERVENCION) {
    return err(new DomainError("VALIDATION", "fotos_maximo"));
  }
  const motivo = motivoNuevo?.codigo ?? p.motivoCodigo;
  // Cruce y duplicado los revisa la base al guardar (_intervencion_cruce → «cruce», índice
  // intervenciones_duplicado), con los mismos mensajes: consultarlos antes era un viaje más en fila.
  const otras: TramoIntervencion[] = [];
  const revision = aplicarRevision(
    revisarIntervencion(
      {
        id: p.id,
        equipoId: p.equipoId,
        motivo,
        inicio: p.inicio,
        fin: entrada.fin,
        horometroInicio: p.horometroInicio,
        horometroFin: entrada.horometroFin,
      },
      otras,
    ),
    entrada.confirmarCruce,
  );
  if (!revision.ok) return revision;
  if (
    !horasRealesValidas(
      entrada.horasReales,
      duracionHoras(p.inicio, entrada.fin),
    )
  ) {
    return err(new DomainError("VALIDATION", "horas_reales"));
  }
  const rutas = await subirFotos(repos, c.value.empresaId, fotos);
  if (!rutas.ok) return rutas;
  const {
    intervencionId,
    version,
    quitarFotos,
    clave,
    confirmarCruce,
    ...datos
  } = entrada;
  return repos.intervenciones.editar(
    intervencionId,
    datos,
    rutas.value,
    quitarFotos,
    version,
    confirmarCruce,
    clave,
  );
}

// V°B° del supervisor asignado (o el planificador): aprueba con su firma u observa con nota.
export async function darVbIntervencion(
  actor: Actor | null,
  entrada: VbEntrada,
  repos: ReposIntervenciones,
): Promise<Result<void>> {
  const c = await contexto(actor, "leer", repos, false, () =>
    repos.lector.obtener(entrada.intervencionId, false),
  );
  if (!c.ok) return c;
  const p = c.value.extra;
  if (!p) return noEncontrada();
  if (!puedeValidar(c.value.actor, p)) {
    return err(
      p.vbEstado !== "PENDIENTE"
        ? new DomainError("CONFLICT", "vb_no_pendiente")
        : new DomainError("FORBIDDEN", "no autorizado"),
    );
  }
  return repos.intervenciones.darVb(
    p.id,
    entrada.aprobar,
    entrada.nota,
    entrada.clave,
  );
}

// Solo el planificador; queda en la auditoría.
export async function eliminarIntervencion(
  actor: Actor | null,
  id: string,
  repos: ReposIntervenciones,
): Promise<Result<void>> {
  const permiso = exigirPermiso(actor, "dar_baja", "intervenciones");
  if (!permiso.ok) return permiso;
  return repos.intervenciones.eliminar(id);
}

export type ResumenImportacion = {
  creadas: number;
  // Ya importadas antes (mismo ID de importación): no se duplican.
  repetidas: number;
  conCruce: number;
  errores: ErrorFila[];
};

const MOTIVO_BASE = {
  EQUIPO: "No hay un equipo con ese código. Impórtalo primero en Equipos.",
  MOTIVO: "No hay un motivo de parada activo con ese código o nombre.",
  DUPLICADO: "Ya hay una parada del mismo equipo, motivo y hora.",
  DATOS: "Algún dato no es válido para guardar.",
} as const;

// Paradas cerradas de un Excel (historial). El ID de importación evita duplicar al subir el mismo archivo.
export async function importarIntervenciones(
  actor: Actor | null,
  bytes: Uint8Array,
  repos: ReposIntervenciones,
): Promise<Result<ResumenImportacion>> {
  const c = await contexto(actor, "crear", repos, true);
  if (!c.ok) return c;
  const codigo = exigirCodigo(c.value.empresa);
  if (!codigo.ok) return codigo;
  if (bytes.length > LIMITES_IMPORTACION.bytes) {
    return err(new DomainError("VALIDATION", "ARCHIVO_GRANDE"));
  }
  if (!pareceXlsx(bytes)) return err(new DomainError("VALIDATION", "NO_XLSX"));
  const filas = await repos.excel.leer(bytes);
  if (!filas.ok) return filas;
  const prep = prepararImportacion(filas.value, LIMITES_IMPORTACION.filas);
  if (!prep.ok) return err(new DomainError("VALIDATION", prep.error));
  const resumen: ResumenImportacion = {
    creadas: 0,
    repetidas: 0,
    conCruce: 0,
    errores: [...prep.errores],
  };
  if (prep.validas.length) {
    const r = await repos.intervenciones.importar(prep.validas);
    if (!r.ok) return r;
    for (const x of r.value) {
      if ("error" in x) {
        resumen.errores.push({ fila: x.fila, motivo: MOTIVO_BASE[x.error] });
      } else if (x.accion === "OMITIDO") resumen.repetidas++;
      else {
        resumen.creadas++;
        if (x.cruce) resumen.conCruce++;
      }
    }
  }
  resumen.errores.sort((a, b) => a.fila - b.fila);
  return ok(resumen);
}

export type Archivo = { nombre: string; tipo: string; bytes: Uint8Array };

// Formato para importar: hoja «Intervenciones» primero (es la que se lee), luego los equipos, motivos,
// personal y áreas de la empresa para copiar sus valores tal cual, y las instrucciones.
export async function plantillaImportacion(
  actor: Actor | null,
  repos: Pick<ReposIntervenciones, "trabajos" | "lector">,
): Promise<Result<Archivo>> {
  const c = await contexto(actor, "crear", repos, true, () =>
    repos.lector.opciones(),
  );
  if (!c.ok) return c;
  const o = c.value.extra;
  const demora = Object.values(RESPONSABLES_DEMORA);
  const parada = Object.values(RESPONSABLES_PARADA);
  return ok({
    nombre: "plantilla-intervenciones.xlsx",
    tipo: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    bytes: crearXlsx([
      { nombre: "Intervenciones", filas: [COLUMNAS_PLANTILLA.map(([c]) => c)] },
      {
        nombre: "Equipos",
        filas: [
          ["EQUIPO", "CATEGORIA", "HOROMETRO_ACTUAL"],
          ...o.equipos.map((e) => [e.codigo, e.categoria, e.horometro]),
        ],
      },
      {
        nombre: "Motivos",
        filas: [
          ["MOTIVO", "NOMBRE"],
          ...o.motivos.map((m) => [m.codigo, m.nombre]),
        ],
      },
      {
        nombre: "Personal",
        filas: [["RESPONSABLE"], ...o.personas.map((p) => [p.nombre])],
      },
      {
        nombre: "Áreas",
        filas: [
          ["AREA_DEMORA", "AREA_PARADA"],
          ...demora.map((d, i) => [d, parada[i] ?? null]),
        ],
      },
      {
        nombre: "Instrucciones",
        filas: [
          ["Columna", "Qué poner"],
          ...COLUMNAS_PLANTILLA,
          [],
          [
            "Cómo",
            "Llena la hoja «Intervenciones» (una fila por intervención ya cerrada, sin cambiar la primera fila) y súbela en Registro de intervenciones → Importar Excel.",
          ],
          [
            "Límite",
            `Hasta ${LIMITES_IMPORTACION.filas} filas y 2 MB por archivo.`,
          ],
          [
            "Nuevos",
            "Si falta un equipo o motivo, créalo antes en Equipos o Catálogos.",
          ],
        ],
      },
    ]),
  });
}

// PDF del día: las mismas filas que la tabla del reporte diario. El tope de filas lo pone la base (5000),
// así la generación (síncrona, sin red) siempre termina en poco tiempo.
// Reporte diario en PDF (formato de cortes/pdf/reporteDIA.pdf). `perfil` (empresa y nombre de quien lo
// emite) se pide en paralelo con el reporte: un solo viaje más en paralelo, no en fila.
export async function exportarDiario(
  actor: Actor | null,
  fecha: FechaISO,
  repos: Pick<ReposIntervenciones, "lector">,
  perfil: Promise<{ empresa: string | null; nombre: string | null }>,
): Promise<Result<Archivo>> {
  const [r, p] = await Promise.all([
    reporteIntervenciones(actor, { desde: fecha, hasta: fecha }, repos),
    perfil,
  ]);
  if (!r.ok) return r;
  return ok({
    nombre: `reporte-diario-${fecha}.pdf`,
    tipo: "application/pdf",
    bytes: pdfDiario(
      { empresa: p.empresa ?? "", emitidoPor: p.nombre },
      fecha,
      r.value,
    ),
  });
}

export async function exportarMensual(
  actor: Actor | null,
  mes: string,
  repos: Pick<ReposIntervenciones, "lector">,
): Promise<Result<Archivo>> {
  const [anio, m] = mes.split("-").map(Number);
  const ultimo = new Date(Date.UTC(anio, m, 0)).getUTCDate();
  const r = await reporteIntervenciones(
    actor,
    { desde: `${mes}-01`, hasta: `${mes}-${String(ultimo).padStart(2, "0")}` },
    repos,
  );
  if (!r.ok) return r;
  return ok({
    nombre: `intervenciones-${mes}.xlsx`,
    tipo: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    bytes: crearXlsx(hojasMensual(mes, r.value)),
  });
}

// PDF del formato F-40 de una intervención cerrada, con las firmas y las fotos.
export async function exportarF40(
  actor: Actor | null,
  id: string,
  repos: Pick<ReposIntervenciones, "lector">,
): Promise<Result<Archivo>> {
  const permiso = exigirPermiso(actor, "leer", "intervenciones");
  if (!permiso.ok) return permiso;
  // La base solo la devuelve si este usuario la puede ver.
  const p = await repos.lector.obtener(id, false);
  if (!p) return noEncontrada();
  if (p.estado !== "CERRADA")
    return err(new DomainError("VALIDATION", "abierta"));
  // Todo a la vez: nombre de la empresa, casillas, firmas, fotos y el logo (si no hay, no está en el mapa).
  const empresaId = permiso.value.empresaId!;
  const logo = rutaLogo(empresaId);
  const [empresa, catalogos, archivos] = await Promise.all([
    repos.lector.empresaPdf(empresaId),
    repos.lector.catalogosPdf(empresaId),
    repos.lector
      .archivos([
        ...p.firmas.map((f) => f.ruta),
        ...p.fotos.map((f) => f.ruta),
        logo,
      ])
      .then(webpAJpeg),
  ]);
  return ok({
    nombre: `${p.codigo}-${empresa.codigo}.pdf`,
    tipo: "application/pdf",
    bytes: pdfF40(
      p,
      { empresa: empresa.nombre, codigo: empresa.codigo, logo: archivos.get(logo) ?? null },
      archivos,
      catalogos,
    ),
  });
}

// Cierre de un backlog/OT con el reporte completo (F-40 + análisis de falla + pendientes).
// La base revisa además que la OT esté abierta y que el técnico sea su responsable (cerrar_reporte).
export async function cerrarOtConReporte(
  actor: Actor | null,
  entrada: CerrarOtEntrada,
  fotos: Uint8Array[],
  repos: ReposIntervenciones,
  ahora: Date = new Date(),
): Promise<Result<{ id: string }>> {
  const c = await contexto(actor, "editar", repos, false, () =>
    repos.lector.motivo(entrada.motivoId),
  );
  if (!c.ok) return c;
  const codigo = exigirCodigo(c.value.empresa);
  if (!codigo.ok) return codigo;
  if (entrada.fin > ahoraEn(c.value.empresa.zonaHoraria, ahora)) {
    return err(new DomainError("VALIDATION", "fecha_futura"));
  }
  if (
    !horasRealesValidas(
      entrada.horasReales,
      duracionHoras(entrada.inicio, entrada.fin),
    )
  ) {
    return err(new DomainError("VALIDATION", "horas_reales"));
  }
  if (fotos.length > MAX_FOTOS_INTERVENCION) {
    return err(new DomainError("VALIDATION", "fotos_maximo"));
  }
  const motivo = c.value.extra;
  if (!motivo) return err(new DomainError("VALIDATION", "motivo_no_valido"));
  if (
    (motivo.codigo === "MCI" || motivo.codigo === "MCP") &&
    (!entrada.sintoma ||
      entrada.causas.length + (entrada.causaOtra ? 1 : 0) === 0)
  ) {
    return err(new DomainError("VALIDATION", "analisis_obligatorio"));
  }
  const rutas = await subirFotos(repos, c.value.empresaId, fotos);
  if (!rutas.ok) return rutas;
  const { backlogId, clave, confirmarCruce, ...datos } = entrada;
  return repos.intervenciones.cerrarOt(
    backlogId,
    datos,
    rutas.value,
    confirmarCruce,
    clave,
  );
}
