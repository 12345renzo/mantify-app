import type { Result } from "@/shared/kernel/result";
import type { Cupo } from "../domain/reglas-persona-cuenta";
import type { RolEmpresa } from "../domain/permisos";
import type { CodigosOperaciones } from "../domain/codigos-operaciones";

export type DatosPersona = {
  nombres: string;
  apellidos: string;
  tipoDocumento: "DNI" | "CE" | "PASAPORTE" | null;
  numeroDocumento: string | null;
  // Uno de los dos: el cargo elegido, o el nombre de uno nuevo que la base crea en la empresa.
  cargoId: string | null;
  cargoNuevo: string | null;
  telefono: string | null;
  tipoVinculo: "PROPIO" | "CONTRATISTA" | null;
};

export type PersonaInfo = {
  id: string;
  empresaId: string;
  activa: boolean;
  // Cuenta asignada a la persona, si tiene.
  cuenta: { id: string; rol: string } | null;
};

export type CuentaInfo = {
  id: string;
  empresaId: string | null;
  rol: string;
  personaId: string | null;
  correo: string;
  activa: boolean;
};

export interface PersonasRepositorio {
  crear(
    empresaId: string,
    datos: DatosPersona,
    creadoPor: string,
  ): Promise<Result<{ id: string }>>;
  obtener(id: string): Promise<Result<PersonaInfo>>;
  // empresaId: para crear en ella el cargo de «Otro…».
  actualizar(
    id: string,
    empresaId: string,
    datos: DatosPersona,
  ): Promise<Result<void>>;
  // Deja la persona en BAJA, vence las sesiones de su cuenta y la libera (una transacción en la base).
  darDeBaja(id: string): Promise<Result<void>>;
  // Vuelve a ACTIVA. No devuelve la cuenta: sigue libre hasta que se la asignen.
  reactivar(id: string): Promise<Result<void>>;
}

export interface CuentasRepositorio {
  cupo(empresaId: string): Promise<Cupo>;
  insertar(datos: {
    id: string;
    empresaId: string;
    personaId: string;
    rol: RolEmpresa;
    correo: string;
    creadoPor: string;
  }): Promise<Result<void>>;
  obtener(id: string): Promise<Result<CuentaInfo>>;
  // Asigna la persona y el correo nuevo, y vence las sesiones de quien la usaba antes.
  asignarPersona(
    id: string,
    personaId: string,
    correo: string,
  ): Promise<Result<void>>;
  cambiarRol(id: string, rol: RolEmpresa): Promise<Result<void>>;
  // Deja la cuenta INACTIVA, suelta a su persona y vence sus sesiones (una transacción en la base).
  desactivar(id: string): Promise<Result<void>>;
  marcarClaveCambiada(): Promise<Result<void>>;
  // Revisa el permiso en la base, deja el aviso de cambiar clave, vence sus sesiones y lo audita.
  prepararRestablecer(id: string): Promise<Result<void>>;
  // Códigos de la empresa del usuario (solo el planificador; lo revisa la base).
  guardarCodigos(codigos: CodigosOperaciones): Promise<Result<void>>;
}

// Supabase Auth. La contraseña vive solo ahí, cifrada; nunca en nuestras tablas.
export interface ServicioAuth {
  crearCuenta(correo: string): Promise<Result<{ id: string; clave: string }>>;
  eliminarCuenta(id: string): Promise<void>;
  cambiarCorreoYClave(
    id: string,
    correo: string,
  ): Promise<Result<{ clave: string }>>;
  // Reautenticación antes de una acción sensible (respaldo del superadmin).
  verificarClave(correo: string, clave: string): Promise<boolean>;
  cambiarMiClave(nueva: string): Promise<Result<void>>;
  // Pone una clave generada a otra cuenta y la devuelve (se muestra una sola vez).
  restablecerClave(id: string): Promise<Result<{ clave: string }>>;
}
