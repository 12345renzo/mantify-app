import {
  exigirPermiso,
  leerConPermiso,
  type ActorEntrada,
} from "@/modules/identidad/application/acceso";
import type { Actor } from "@/shared/kernel/actor";
import { DomainError } from "@/shared/kernel/errors";
import { hoyEn, type FechaISO } from "@/shared/kernel/fechas";
import { err, ok, type Result } from "@/shared/kernel/result";
import { puede } from "@/modules/identidad/domain/permisos";
import type {
  CapturaEntrada,
  CierreEntrada,
  ReaperturaEntrada,
  NuevoReporteEntrada,
  ObservacionesEntrada,
} from "./esquemas";
import type {
  Cabecera,
  EventoAuditoria,
  FilaEstatus,
  ReporteDia,
  ReposEstatus,
  Supervisor,
  Ubicacion,
} from "./repositorios";

export const ULTIMOS = 10;

export type InicioEstatus = { reportes: ReporteDia[]; hoy: FechaISO };

// Inicio: los últimos reportes y el «hoy» de la empresa (máximo de la fecha). Un viaje con el permiso.
export async function inicioEstatus(
  actor: ActorEntrada,
  repos: ReposEstatus,
  ahora: Date = new Date(),
): Promise<Result<InicioEstatus>> {
  const r = await leerConPermiso(
    actor,
    "leer",
    "estatus",
    Promise.all([repos.lector.reportes(ULTIMOS), repos.lector.zona()]),
  );
  if (!r.ok) return r;
  const [reportes, zona] = r.value.datos;
  return ok({ reportes, hoy: hoyEn(zona, ahora) });
}

export type ReporteEstatus = Cabecera & {
  filas: FilaEstatus[];
  ubicaciones: Ubicacion[];
  // Solo para quien cierra y reabre (vacío para los demás): el modal de cierre abre con ellos listos.
  supervisores: Supervisor[];
  auditoria: EventoAuditoria[];
};

// Un día abierto: cabecera, ubicaciones y (si cierra) supervisores con el permiso; luego el detalle y la
// auditoría, a la vez. Dos viajes en serie.
export async function verReporte(
  actor: ActorEntrada,
  fecha: FechaISO,
  repos: ReposEstatus,
): Promise<Result<ReporteEstatus>> {
  // Supervisores y auditoría salen vacíos de la base para quien no cierra (la función lo revisa); igual
  // se descartan aquí: sin esperar al actor, todo va a la vez.
  const r = await leerConPermiso(
    actor,
    "leer",
    "estatus",
    Promise.all([
      repos.lector.cabecera(fecha),
      repos.lector.ubicaciones(),
      repos.lector.supervisores(),
    ]),
  );
  if (!r.ok) return r;
  const cierra = puede(r.value.actor.rol, "editar", "estatus_cierre");
  const [cabecera, ubicaciones, supervisores] = r.value.datos;
  if (!cabecera) return err(new DomainError("NOT_FOUND", "reporte no existe"));
  const [filas, auditoria] = await Promise.all([
    repos.lector.detalle(cabecera.id),
    cierra && cabecera.reabierto ? repos.lector.auditoria(cabecera.id) : [],
  ]);
  return ok({
    ...cabecera,
    filas,
    ubicaciones,
    supervisores: cierra ? supervisores : [],
    auditoria,
  });
}

export async function crearReporte(
  actor: Actor | null,
  entrada: NuevoReporteEntrada,
  repos: ReposEstatus,
): Promise<Result<string>> {
  const p = exigirPermiso(actor, "crear", "estatus");
  if (!p.ok) return p;
  return repos.estatus.crear(entrada.fecha);
}

export async function guardarEquipo(
  actor: Actor | null,
  entrada: CapturaEntrada,
  repos: ReposEstatus,
): Promise<Result<void>> {
  const p = exigirPermiso(actor, "editar", "estatus");
  if (!p.ok) return p;
  // Crear en el catálogo de ubicaciones es del planificador (la base lo repite).
  if (entrada.ubicacionNueva && !exigirPermiso(actor, "crear", "catalogos").ok) {
    return err(new DomainError("FORBIDDEN", "solo el planificador crea ubicaciones"));
  }
  return repos.estatus.guardarEquipo(entrada);
}

export async function guardarObservaciones(
  actor: Actor | null,
  entrada: ObservacionesEntrada,
  repos: ReposEstatus,
): Promise<Result<void>> {
  const p = exigirPermiso(actor, "editar", "estatus");
  if (!p.ok) return p;
  return repos.estatus.guardarObservaciones(entrada);
}

export async function agregarEquiposNuevos(
  actor: Actor | null,
  reporteId: string,
  repos: ReposEstatus,
): Promise<Result<number>> {
  const p = exigirPermiso(actor, "editar", "estatus");
  if (!p.ok) return p;
  return repos.estatus.agregarNuevos(reporteId);
}

export async function eliminarBorrador(
  actor: Actor | null,
  reporteId: string,
  repos: ReposEstatus,
): Promise<Result<void>> {
  const p = exigirPermiso(actor, "dar_baja", "estatus");
  if (!p.ok) return p;
  return repos.estatus.eliminar(reporteId);
}

// Cerrar: supervisor y planificador. La base repite todo (datos completos, V°B° válido, autorización).
export async function cerrarReporte(
  actor: Actor | null,
  entrada: CierreEntrada,
  repos: ReposEstatus,
): Promise<Result<void>> {
  const p = exigirPermiso(actor, "editar", "estatus_cierre");
  if (!p.ok) return p;
  return repos.estatus.cerrar(entrada);
}

export async function reabrirReporte(
  actor: Actor | null,
  entrada: ReaperturaEntrada,
  repos: ReposEstatus,
): Promise<Result<void>> {
  const p = exigirPermiso(actor, "editar", "estatus_cierre");
  if (!p.ok) return p;
  return repos.estatus.reabrir(entrada);
}
