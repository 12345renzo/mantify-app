import type { LectorExcel } from "@/modules/equipos/application/repositorios";
import type {
  LectorTrabajos,
  TrabajosRepositorio,
} from "@/modules/trabajos/application/repositorios";
import type { FechaISO } from "@/shared/kernel/fechas";
import type { Result } from "@/shared/kernel/result";
import type { FechaHora } from "../domain/duracion";
import type { FilaIntervencion } from "../domain/importacion";
import type {
  ResponsableDemora,
  ResponsableParada,
} from "../domain/responsables";
import type { Medidor } from "../domain/revision-intervencion";
import type { IntervencionRanking } from "../domain/ranking-fallas";
import type {
  CerrarOtEntrada,
  DatosF40,
  DatosInicio,
  RegistrarEntrada,
  TipoParada,
} from "./esquemas";
import type { CatalogosF40 } from "./pdf-f40";

export type EstadoIntervencion = "ABIERTA" | "CERRADA";

// Lo que devuelve la función intervenciones_reporte (horas ya en la zona de la empresa).
export type Intervencion = {
  id: string;
  codigo: string;
  equipoId: string;
  equipo: string;
  motivoCodigo: string;
  motivo: string;
  esPlanificado: boolean;
  inicio: FechaHora;
  fin: FechaHora | null;
  duracionHoras: number | null;
  horometroInicio: number;
  horometroFin: number | null;
  responsableId: string | null;
  responsable: string;
  descripcion: string | null;
  // 12 y 13 del F-40: código de la lista fija; con «OTROS», el texto va en *Otro.
  areaParada: ResponsableParada | null;
  areaParadaOtro: string | null;
  areaDemora: ResponsableDemora | null;
  areaDemoraOtro: string | null;
  estado: EstadoIntervencion;
  cruceConfirmado: boolean;
  backlog: { id: string; codigo: string } | null;
  creadoPor: string | null;
  supervisorId: string | null;
  // Para editar sin pisar cambios de otro (bloqueo optimista).
  version: number;
  // Formato F-40 (nulos en las intervenciones de antes del F-40).
  tipoParada: TipoParada;
  turno: "DIA" | "NOCHE";
  lugar: string | null;
  frente: string | null;
  horasReales: number | null;
  observaciones: string | null;
  sintoma: string | null;
  motivoOtro: string | null;
  supervisor: string | null;
  // Nulo = no aplica (registros de antes del V°B°).
  vbEstado: EstadoVb | null;
  vbNota: string | null;
  sistema: string | null;
  flota: string;
  creadoEn: string;
  nFotos: number;
};

export type EstadoVb = "PENDIENTE" | "APROBADO" | "OBSERVADO";

export type FirmaIntervencion = {
  tipo: "RESPONSABLE" | "SUPERVISOR";
  ruta: string;
  nombre: string;
  cargo: string | null;
  url: string | null;
  fecha: string;
};

export type IntervencionDetalle = Intervencion & {
  fotos: {
    id: string;
    ruta: string;
    url: string | null;
    etapa: "ANTES" | "DURANTE" | "DESPUES";
    descripcion: string | null;
  }[];
  motivoId: string;
  lugarId: string | null;
  frenteId: string | null;
  sistemas: { sistemaId: string | null; nombre: string }[];
  tareas: { descripcion: string; tecnico: string | null; hh: number | null }[];
  materiales: {
    material: string;
    cantidad: number | null;
    unidad: string | null;
    observacion: string | null;
  }[];
  firmas: FirmaIntervencion[];
  historial: {
    evento: "ENVIAR" | "EDITAR" | "APROBAR" | "OBSERVAR";
    nota: string | null;
    usuario: string;
    fecha: string;
  }[];
  vbPor: string | null;
  vbEn: string | null;
  // Reporte completo de cierre de OT (nulo si no cierra un backlog).
  cierraBacklog: { id: string; codigo: string } | null;
  analisis: AnalisisFalla | null;
  pendientes: { descripcion: string; backlogId: string | null; backlogCodigo: string | null }[];
  registroEngraseId: string | null;
};

export const ESTADOS_FINALES = {
  OPERATIVO: "Operativo",
  OPERATIVO_CON_RESTRICCIONES: "Operativo con restricciones",
  INOPERATIVO: "Inoperativo",
} as const;
export type EstadoFinal = keyof typeof ESTADOS_FINALES;

export type AnalisisFalla = {
  componente: string | null;
  modoFalla: string | null;
  causas: string[];
  accion: string | null;
  estadoFinal: EstadoFinal;
  proxHorometro: number | null;
  proxTipo: string | null;
};

export type OpcionesIntervencion = {
  // Nombre de la empresa y código del F-40 (encabezado del PDF de la vista previa).
  empresa: string;
  codigoRegistroIntervencion: string;
  equipos: {
    id: string;
    codigo: string;
    categoria: string;
    movilizado: boolean;
    horometro: number;
    // La regla de 24 h entre parada y salida solo vale para equipos por horas.
    tipoMedidor: Medidor;
    // Frente y lugar de su última intervención (para autocompletar).
    frenteId: string | null;
    lugarId: string | null;
  }[];
  motivos: {
    id: string;
    codigo: string;
    nombre: string;
    esPlanificado: boolean;
  }[];
  personas: { id: string; nombre: string }[];
  lugares: { id: string; nombre: string }[];
  frentes: { id: string; nombre: string }[];
  sistemas: { id: string; nombre: string }[];
  supervisores: { id: string; nombre: string; cargo: string | null; tieneFirma: boolean }[];
  tiposGrasa: { id: string; nombre: string }[];
};

export type FiltroReporte = {
  desde: FechaISO;
  hasta: FechaISO;
  abiertas?: boolean;
  equipoId?: string;
};

export type ResultadoImportacion =
  | { fila: number; accion: "CREADO"; cruce: boolean }
  | { fila: number; accion: "OMITIDO" }
  | {
      fila: number;
      error: "EQUIPO" | "MOTIVO" | "DUPLICADO" | "DATOS";
    };

export interface LectorIntervenciones {
  // La empresa sale de la sesión dentro de la base; el rango lo limita la base (366 días).
  reporte(filtro: FiltroReporte): Promise<Intervencion[]>;
  // Toda la empresa, sin detalle: solo lo que necesita el ranking de fallas.
  ranking(periodo: { desde: FechaISO; hasta: FechaISO }): Promise<IntervencionRanking[]>;
  // urls=false: sin enlaces firmados de fotos y firmas (las acciones no los muestran; ahorra un viaje).
  obtener(id: string, urls?: boolean): Promise<IntervencionDetalle | null>;
  // Solo la empresa del usuario: la filtra RLS.
  opciones(): Promise<OpcionesIntervencion>;
  // Un motivo activo de la empresa (validar al guardar sin cargar todas las opciones).
  motivo(id: string): Promise<OpcionesIntervencion["motivos"][number] | null>;
  // Encabezado del PDF: nombre y código del F-40.
  empresaPdf(empresaId: string): Promise<{ nombre: string; codigo: string }>;
  // Casillas de 8 y 9 del PDF: motivos y sistemas activos de la empresa.
  catalogosPdf(empresaId: string): Promise<CatalogosF40>;
  // Ruta de la firma precargada del usuario (para la vista previa del PDF), o null.
  miFirma(): Promise<string | null>;
  // URL firmadas (ruta → URL) para mostrar fotos y firmas después de pintar la página.
  urls(rutas: string[]): Promise<Record<string, string>>;
  // Bytes de fotos y firmas para el PDF (lo que no se pueda bajar, no viene).
  archivos(rutas: string[]): Promise<Map<string, Uint8Array>>;
}

export interface IntervencionesRepositorio {
  iniciar(
    datos: DatosInicio,
    fotos: string[],
    confirmarCruce: boolean,
    clave: string,
  ): Promise<Result<{ id: string }>>;
  cerrar(
    id: string,
    datos: DatosF40,
    fotos: string[],
    confirmarCruce: boolean,
    clave: string,
  ): Promise<Result<void>>;
  registrar(
    datos: Omit<RegistrarEntrada, "clave" | "confirmarCruce">,
    fotos: string[],
    confirmarCruce: boolean,
    clave: string,
  ): Promise<Result<{ id: string; codigo: string }>>;
  editar(
    id: string,
    datos: DatosF40,
    fotos: string[],
    quitar: string[],
    version: number,
    confirmarCruce: boolean,
    clave: string,
  ): Promise<Result<void>>;
  darVb(id: string, aprobar: boolean, nota: string | null, clave: string): Promise<Result<void>>;
  eliminar(id: string): Promise<Result<void>>;
  // Cierre de un backlog/OT con el reporte completo: devuelve la intervención creada.
  cerrarOt(
    backlogId: string,
    datos: Omit<CerrarOtEntrada, "backlogId" | "clave" | "confirmarCruce">,
    fotos: string[],
    confirmarCruce: boolean,
    clave: string,
  ): Promise<Result<{ id: string }>>;
  importar(filas: FilaIntervencion[]): Promise<Result<ResultadoImportacion[]>>;
}

export type ReposIntervenciones = {
  lector: LectorIntervenciones;
  intervenciones: IntervencionesRepositorio;
  // Empresa, subida de fotos y creación de backlogs del módulo de trabajos.
  trabajos: { lector: LectorTrabajos; trabajos: TrabajosRepositorio };
  excel: LectorExcel;
};
