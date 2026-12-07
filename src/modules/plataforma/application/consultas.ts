import { exigirSuperadmin, type Actor } from "@/shared/kernel/actor";
import type { FechaISO } from "@/shared/kernel/fechas";
import type { Pagina } from "@/shared/kernel/pagina";
import { ok, type Result } from "@/shared/kernel/result";
import type { ConsultaEmpresas } from "./esquemas";
import type { EstadoMembresia } from "../domain/estado-membresia";

export type Plan = {
  id: string;
  codigo: string;
  nombre: string;
  maxAccesos: number | null;
  precioMensual: number;
  moneda: string;
  // Duración de cada membresía (Demo 7, los de pago 30).
  dias: number;
};

export type EmpresaResumen = {
  id: string;
  nombre: string;
  ruc: string;
  razonSocial: string | null;
  correoContacto: string | null;
  // Ya subió logo (sale en el PDF F-40). La imagen se pide aparte, solo donde se muestra.
  tieneLogo: boolean;
  planId: string;
  estado: EstadoMembresia;
  fechaInicio: FechaISO | null;
  fechaFin: FechaISO | null;
  diasGracia: number;
  motivoInactivacion: string | null;
  cuentas: number;
};

export type PagoRegistrado = {
  id: string;
  monto: number;
  moneda: string;
  referencia: string | null;
  registradoEn: string;
  periodo: { inicio: FechaISO; fin: FechaISO } | null;
};

export type DetalleEmpresa = EmpresaResumen & {
  // Estado guardado por el superadmin (ACTIVA/INACTIVA), distinto del estado calculado de la membresía.
  activa: boolean;
  razonSocial: string | null;
  correoContacto: string | null;
  zonaHoraria: string;
  // Plan ya pagado que aún no empieza.
  proximoPlan: { planId: string; desde: FechaISO } | null;
  pagos: PagoRegistrado[];
};

// Una página de empresas + los planes (nombre en la tabla y acciones), en el mismo viaje.
export type ListaEmpresas = Pagina<EmpresaResumen> & { planes: Plan[] };

export interface LectorPlataforma {
  listarPlanes(): Promise<Plan[]>;
  listarEmpresas(): Promise<EmpresaResumen[]>;
  // Solo la página pedida, filtrada y ordenada en la base.
  empresasPagina(k: ConsultaEmpresas): Promise<Pagina<EmpresaResumen>>;
  obtenerEmpresa(id: string): Promise<DetalleEmpresa | null>;
}

// La lectura sale a la vez que el acceso (RLS ya la limita al superadmin) y solo se devuelve si es
// superadmin; si no, se descarta.
async function leerComoSuperadmin<T>(
  actor: Actor | null | Promise<Actor | null>,
  lectura: Promise<T>,
): Promise<Result<T>> {
  lectura.catch(() => {});
  const permiso = exigirSuperadmin(await actor);
  if (!permiso.ok) return permiso;
  return ok(await lectura);
}

export const listarEmpresas = (
  actor: Actor | null | Promise<Actor | null>,
  lector: LectorPlataforma,
): Promise<Result<EmpresaResumen[]>> => leerComoSuperadmin(actor, lector.listarEmpresas());

export const obtenerEmpresa = (
  actor: Actor | null | Promise<Actor | null>,
  id: string,
  lector: LectorPlataforma,
): Promise<Result<DetalleEmpresa | null>> =>
  leerComoSuperadmin(actor, lector.obtenerEmpresa(id));

export const listarEmpresasPagina = (
  actor: Actor | null | Promise<Actor | null>,
  k: ConsultaEmpresas,
  lector: LectorPlataforma,
): Promise<Result<ListaEmpresas>> =>
  leerComoSuperadmin(
    actor,
    Promise.all([lector.empresasPagina(k), lector.listarPlanes()]).then(
      ([pagina, planes]) => ({ ...pagina, planes }),
    ),
  );
