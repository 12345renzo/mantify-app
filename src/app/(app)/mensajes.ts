import type { DomainError, DomainErrorCode } from "@/shared/kernel/errors";

// Texto para la persona según el código. Nunca el mensaje interno ni el de la base.
const BASE: Record<DomainErrorCode, string> = {
  UNAUTHENTICATED: "Tu sesión terminó. Vuelve a ingresar.",
  FORBIDDEN: "No tienes permiso para esta acción.",
  NOT_FOUND: "No encontramos el registro. Recarga la página.",
  VALIDATION: "Revisa los datos del formulario.",
  CONFLICT: "El registro cambió mientras trabajabas. Recarga la página.",
  RATE_LIMITED: "Demasiados intentos. Espera un momento.",
  LIMIT: "Llegaste al límite de cuentas de tu plan.",
  EN_USO: "Está en uso por registros activos.",
  SIN_PLANIFICADOR: "La empresa no puede quedarse sin un planificador activo.",
  SIN_CODIGO:
    "Tu empresa no tiene el código de esta operación. Pídele al Planificador que lo ingrese en Códigos de operaciones.",
};

export function mensajeError(
  error: DomainError,
  propios: Partial<Record<DomainErrorCode, string>> = {},
): string {
  return propios[error.code] ?? BASE[error.code];
}
