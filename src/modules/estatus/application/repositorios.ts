import type { FechaISO } from "@/shared/kernel/fechas";
import type { Result } from "@/shared/kernel/result";
import type { FotoEquipo } from "../domain/cierre";
import type { Estado } from "../domain/estados";
import type {
  CapturaEntrada,
  CierreEntrada,
  ObservacionesEntrada,
  ReaperturaEntrada,
} from "./esquemas";

export type Situacion = "BORRADOR" | "CERRADO";

// Un día en la lista «Últimos reportes» (totales calculados por la vista v_estatus_resumen).
export type ReporteDia = {
  id: string;
  fecha: FechaISO;
  situacion: Situacion;
  total: number;
  disponibles: number;
};

export type Cabecera = {
  id: string;
  fecha: FechaISO;
  situacion: Situacion;
  observaciones: string | null;
  baseFecha: FechaISO | null;
  cerradoEn: string | null;
  cerradoPor: string | null;
  vbPersonaId: string | null;
  vbNombre: string | null;
  // Quién insertó la firma de otra persona (null si firmó quien cerró o no hubo V°B°).
  vbInsertadoPor: string | null;
  // Ya se reabrió alguna vez (tiene auditoría): no se puede eliminar.
  reabierto: boolean;
};

// Supervisor activo que puede figurar en el V°B° (sin firma, no se elige).
export type Supervisor = { personaId: string; nombre: string; cargo: string | null; tieneFirma: boolean };

export type EventoAuditoria = {
  accion: "REAPERTURA" | "RECIERRE";
  creadoEn: string;
  persona: string;
  motivo: string | null;
  antes: FotoEquipo[];
  despues: FotoEquipo[];
  codigos: Record<string, string>;
};

// Un equipo del día, con lo que sale del maestro por join (código, categoría, ubicación).
export type FilaEstatus = {
  equipoId: string;
  codigo: string;
  descripcion: string;
  categoriaId: string;
  categoria: string;
  categoriaOrden: number | null;
  estado: Estado;
  horas: number | null;
  motivo: string;
  ubicacionId: string | null;
  ubicacion: string | null;
  ubicacionMaestro: string | null;
  nuevo: boolean;
};

export type Ubicacion = { id: string; nombre: string };

export interface LectorEstatus {
  // Más reciente primero.
  reportes(limite: number): Promise<ReporteDia[]>;
  cabecera(fecha: FechaISO): Promise<Cabecera | null>;
  detalle(reporteId: string): Promise<FilaEstatus[]>;
  // Activas de la empresa, por nombre.
  ubicaciones(): Promise<Ubicacion[]>;
  // Zona horaria de la empresa de la sesión (RLS).
  zona(): Promise<string>;
  supervisores(): Promise<Supervisor[]>;
  // Más antiguo primero.
  auditoria(reporteId: string): Promise<EventoAuditoria[]>;
}

// Toda escritura va por funciones de la base, que repiten empresa, rol y reglas.
export interface EstatusRepositorio {
  crear(fecha: FechaISO): Promise<Result<string>>;
  guardarEquipo(d: CapturaEntrada): Promise<Result<void>>;
  guardarObservaciones(d: ObservacionesEntrada): Promise<Result<void>>;
  agregarNuevos(reporteId: string): Promise<Result<number>>;
  eliminar(reporteId: string): Promise<Result<void>>;
  cerrar(d: CierreEntrada): Promise<Result<void>>;
  reabrir(d: ReaperturaEntrada): Promise<Result<void>>;
}

export type ReposEstatus = { lector: LectorEstatus; estatus: EstatusRepositorio };
