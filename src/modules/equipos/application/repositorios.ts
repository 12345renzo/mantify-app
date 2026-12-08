import type { FechaISO } from "@/shared/kernel/fechas";
import type { Pagina } from "@/shared/kernel/pagina";
import type { Result } from "@/shared/kernel/result";
import type {
  EstadoMovilizacion,
  EstadoOperativo,
  OrigenLectura,
} from "../domain/equipo";
import type { HojaLeida, Importacion } from "../domain/importacion";
import type { ConsultaEquipos, DatosEquipo } from "./esquemas";

export type EquipoFila = {
  id: string;
  codigo: string;
  marca: string | null;
  modelo: string | null;
  categoria: string;
  tipoMedidor: "HORAS" | "KILOMETROS";
  ubicacion: string | null;
  estadoOperativo: EstadoOperativo;
  estadoMovilizacion: EstadoMovilizacion;
  horometroActual: number;
  horometroActualEn: string | null;
};

// Una página de la lista + las categorías de la empresa (para el filtro; llegan en el mismo viaje).
export type ListaEquipos = Pagina<EquipoFila> & {
  categorias: { id: string; nombre: string }[];
};

export type EquipoDetalle = EquipoFila & {
  categoriaId: string;
  ubicacionId: string | null;
  numeroSerie: string | null;
  idExterno: string | null;
  incluirEnEstatus: boolean;
  version: number;
  creadoEn: string;
};

export type Opcion = { id: string; nombre: string; activo: boolean };

// Categorías y ubicaciones para el formulario del equipo (activas e inactivas: el formulario filtra).
export type OpcionesEquipo = { categorias: Opcion[]; ubicaciones: Opcion[] };

export type Lectura = {
  id: string;
  valor: number;
  fecha: FechaISO;
  origen: OrigenLectura;
  esCorreccion: boolean;
  motivo: string | null;
  creadoEn: string;
  // Quién la registró. Nulo si fue el sistema (sin sesión) o si la cuenta ya no existe.
  autor: string | null;
};

export type FichaEquipo = { equipo: EquipoDetalle; lecturas: Lectura[] };

export type EquipoParaLectura = {
  id: string;
  empresaId: string;
  horometroActual: number;
  estadoMovilizacion: EstadoMovilizacion;
  zonaHoraria: string;
};

export interface LectorEquipos {
  // Todos los no eliminados de la empresa del usuario (RLS), activos e inactivos.
  listar(): Promise<EquipoFila[]>;
  // Solo la página pedida, filtrada y ordenada en la base (RLS: su empresa).
  pagina(consulta: ConsultaEquipos): Promise<ListaEquipos>;
  obtener(id: string): Promise<EquipoDetalle | null>;
  lecturas(equipoId: string): Promise<Lectura[]>;
}

export type ResultadoFilaImportada =
  | { fila: number; accion: "CREADO" | "ACTUALIZADO" }
  | {
      fila: number;
      error: "HOROMETRO_MENOR" | "DUPLICADO" | "CATALOGO" | "DATOS";
    };

// Lee un .xlsx como filas de celdas. Rechaza zips sospechosos.
export interface LectorExcel {
  // Solo la primera hoja.
  leer(bytes: Uint8Array): Promise<Result<unknown[][]>>;
  // Todas las hojas, con su nombre y en su orden.
  leerHojas(bytes: Uint8Array): Promise<Result<HojaLeida[]>>;
}

// Lo que devuelve la base al importar: cada fila de equipo y los nombres que creó.
export type ResultadoImportacion = {
  filas: ResultadoFilaImportada[];
  categoriasCreadas: string[];
  ubicacionesCreadas: string[];
};

export interface EquiposRepositorio {
  crear(
    empresaId: string,
    datos: DatosEquipo & { horometroInicial: number },
  ): Promise<Result<{ id: string }>>;
  // Con version: si otro lo cambió antes, cero filas → CONFLICT.
  actualizar(
    id: string,
    version: number,
    datos: DatosEquipo,
  ): Promise<Result<void>>;
  cambiarMovilizacion(
    id: string,
    estado: "MOVILIZADO" | "DESMOVILIZADO",
  ): Promise<Result<void>>;
  paraLectura(id: string): Promise<Result<EquipoParaLectura>>;
  // La base bloquea el equipo y vuelve a aplicar "solo sube".
  insertarLectura(datos: {
    empresaId: string;
    equipoId: string;
    valor: number;
    fecha: FechaISO;
    esCorreccion: boolean;
    motivo: string | null;
  }): Promise<Result<void>>;
  // Una sola llamada a la base: primero las categorías y ubicaciones nuevas, luego cada equipo (cada fila
  // se guarda o falla por separado).
  importar(
    datos: Pick<Importacion, "categorias" | "ubicaciones" | "validas">,
  ): Promise<Result<ResultadoImportacion>>;
}
