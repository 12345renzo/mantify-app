import type { Actor } from "@/shared/kernel/actor";
import { DomainError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { Cupo } from "../domain/reglas-persona-cuenta";
import {
  pendientesDe,
  type CodigosOperaciones,
  type Pendiente,
} from "../domain/codigos-operaciones";
import type { OpcionCargo } from "../ui/campos-persona";
import type { Pagina } from "@/shared/kernel/pagina";
import { empresaDeTrabajo, exigirPermiso, type ActorEntrada } from "./acceso";
import type { ConsultaCuentas, ConsultaPersonas } from "./esquemas";

export type PersonaFila = {
  id: string;
  nombres: string;
  apellidos: string;
  documento: string | null;
  tipoDocumento: string | null;
  numeroDocumento: string | null;
  cargo: string | null;
  cargoId: string | null;
  telefono: string | null;
  tipoVinculo: string | null;
  activa: boolean;
  cuentaId: string | null;
  rolCuenta: string | null;
};

export type CuentaFila = {
  id: string;
  correo: string;
  rol: string;
  persona: { id: string; nombre: string } | null;
  activa: boolean;
  debeCambiarClave: boolean;
  ultimoAcceso: string | null;
};

// Lo que necesitan los botones y el panel de Personal, sin las tablas (van paginadas aparte).
export type ResumenPersonal = {
  empresa: { id: string; nombre: string };
  cupo: Cupo;
  // Cargos de la empresa (activos y no) para los formularios de persona.
  cargos: OpcionCargo[];
  // Personas activas sin cuenta: para asignarles una.
  personasLibres: { id: string; nombre: string }[];
  // Cuentas activas sin persona (no pueden entrar).
  cuentasLibres: number;
  tienePlanificador: boolean;
};

export type MiPerfil = {
  nombre: string | null;
  cargo: string | null;
  empresa: string | null;
};

// «Ver perfil» y «Ver empresa» del menú de usuario: solo lectura.
export type MiFicha = {
  persona: Omit<PersonaFila, "id" | "documento" | "cuentaId" | "cargoId" | "rolCuenta"> | null;
  empresa: {
    nombre: string;
    razonSocial: string | null;
    ruc: string;
    correoContacto: string | null;
    zonaHoraria: string;
    activa: boolean;
    plan: string | null;
    codigos: CodigosOperaciones;
  } | null;
};

export interface LectorIdentidad {
  // null: la del usuario (RLS). Cada una es un viaje (sus consultas van en paralelo).
  resumen(empresaId: string | null): Promise<ResumenPersonal | null>;
  cuentasPagina(empresaId: string | null, k: ConsultaCuentas): Promise<Pagina<CuentaFila>>;
  personasPagina(empresaId: string | null, k: ConsultaPersonas): Promise<Pagina<PersonaFila>>;
  miPerfil(actor: Actor): Promise<MiPerfil>;
  miFicha(personaId: string | null, empresaId: string | null): Promise<MiFicha>;
  // Hechos del usuario para los avisos (sin firma, empresa sin códigos); qué se exige lo decide pendientesDe.
  // diasDemo: días que le quedan a la prueba gratis (0 = termina hoy), o null si no está en Demo.
  misPendientes(): Promise<{ sinFirma: boolean; sinCodigos: boolean; diasDemo: number | null }>;
}

// Cada uno ve su propia persona; la empresa solo el planificador (RLS ya limita a la suya).
export async function verMiFicha(
  actor: Actor | null,
  lector: Pick<LectorIdentidad, "miFicha">,
): Promise<Result<MiFicha>> {
  if (!actor) return err(new DomainError("UNAUTHENTICATED", "sin sesión"));
  if (!actor.habilitado) return err(new DomainError("FORBIDDEN", "cuenta sin acceso"));
  return ok(
    await lector.miFicha(
      actor.personaId,
      actor.rol === "PLANIFICADOR" ? actor.empresaId : null,
    ),
  );
}

// Avisos del usuario (clave, firma, códigos). Los hechos salen a la vez que el acceso: la función de la
// base solo ve al propio usuario, así que no espera a conocerlo.
// La cuenta regresiva de la Demo la ve el planificador (es quien pide pasar a un plan de pago).
export async function verMisPendientes(
  actor: ActorEntrada,
  lector: Promise<Pick<LectorIdentidad, "misPendientes">>,
): Promise<{ pendientes: Pendiente[]; diasDemo: number | null }> {
  const hechos = lector.then((l) => l.misPendientes());
  hechos.catch(() => {});
  const a = await actor;
  if (!a?.habilitado) return { pendientes: [], diasDemo: null };
  const h = await hechos;
  return {
    pendientes: pendientesDe(a.rol, { debeCambiarClave: a.debeCambiarClave, ...h }),
    diasDemo: a.rol === "PLANIFICADOR" ? h.diasDemo : null,
  };
}

// Gerente: solo lectura. Las cuentas solo las ven planificador, gerente y superadmin.
// La lectura de la propia empresa sale a la vez que el acceso (RLS la limita) y solo se devuelve si el
// permiso pasa. Quien no es superadmin solo ve la suya: la empresa pedida se ignora.
async function leerPersonal<T>(
  actor: ActorEntrada,
  empresaIdPedida: string | null,
  leer: (empresaId: string | null) => Promise<T>,
): Promise<Result<T>> {
  const lectura = leer(empresaIdPedida);
  lectura.catch(() => {});
  const permiso = exigirPermiso(await actor, "leer", "cuentas");
  if (!permiso.ok) return permiso;
  const empresa = empresaDeTrabajo(permiso.value, empresaIdPedida);
  if (!empresa.ok) return empresa;
  const propia = empresaIdPedida === null || empresaIdPedida === empresa.value;
  return ok(await (propia ? lectura : leer(empresa.value)));
}

export async function verResumenPersonal(
  actor: ActorEntrada,
  empresaId: string | null,
  lector: Pick<LectorIdentidad, "resumen">,
): Promise<Result<ResumenPersonal>> {
  const r = await leerPersonal(actor, empresaId, (e) => lector.resumen(e));
  if (!r.ok) return r;
  return r.value ? ok(r.value) : err(new DomainError("NOT_FOUND", "empresa"));
}

export const listarCuentas = (
  actor: ActorEntrada,
  empresaId: string | null,
  k: ConsultaCuentas,
  lector: Pick<LectorIdentidad, "cuentasPagina">,
) => leerPersonal(actor, empresaId, (e) => lector.cuentasPagina(e, k));

export const listarPersonas = (
  actor: ActorEntrada,
  empresaId: string | null,
  k: ConsultaPersonas,
  lector: Pick<LectorIdentidad, "personasPagina">,
) => leerPersonal(actor, empresaId, (e) => lector.personasPagina(e, k));
