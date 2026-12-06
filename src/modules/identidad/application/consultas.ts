import type { Actor } from "@/shared/kernel/actor";
import { DomainError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import type { Cupo } from "../domain/reglas-persona-cuenta";
import type { OpcionCargo } from "../ui/campos-persona";
import { empresaDeTrabajo, exigirPermiso, type ActorEntrada } from "./acceso";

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

export type Personal = {
  empresa: { id: string; nombre: string };
  cupo: Cupo;
  // Cargos de la empresa (activos y no) para los formularios de persona.
  cargos: OpcionCargo[];
  personas: PersonaFila[];
  cuentas: CuentaFila[];
};

export type MiPerfil = {
  nombre: string | null;
  cargo: string | null;
  empresa: string | null;
};

// «Ver perfil» y «Ver empresa» del menú de usuario: solo lectura.
export type MiFicha = {
  persona: Omit<PersonaFila, "id" | "documento" | "cuentaId" | "cargoId"> | null;
  empresa: {
    nombre: string;
    razonSocial: string | null;
    ruc: string;
    correoContacto: string | null;
    zonaHoraria: string;
    activa: boolean;
    plan: string | null;
  } | null;
};

export interface LectorIdentidad {
  // null: la del usuario (RLS).
  personal(empresaId: string | null): Promise<Personal | null>;
  miPerfil(actor: Actor): Promise<MiPerfil>;
  miFicha(personaId: string | null, empresaId: string | null): Promise<MiFicha>;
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

// Gerente: solo lectura. Las cuentas solo las ven planificador, gerente y superadmin.
export async function verPersonal(
  actor: ActorEntrada,
  empresaIdPedida: string | null,
  lector: LectorIdentidad,
): Promise<Result<Personal | null>> {
  // Sale a la vez que el acceso (RLS la limita); solo se devuelve si el permiso pasa.
  const lectura = lector.personal(empresaIdPedida);
  lectura.catch(() => {});
  const permiso = exigirPermiso(await actor, "leer", "cuentas");
  if (!permiso.ok) return permiso;
  const empresa = empresaDeTrabajo(permiso.value, empresaIdPedida);
  if (!empresa.ok) return empresa;
  // Quien no es superadmin solo ve la suya: lo pedido se ignora y se lee la de su cuenta.
  const propia = empresaIdPedida === null || empresaIdPedida === empresa.value;
  return ok(await (propia ? lectura : lector.personal(empresa.value)));
}
