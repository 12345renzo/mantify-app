import type { Actor } from "@/shared/kernel/actor";
import { DomainError } from "@/shared/kernel/errors";
import { err, type Result } from "@/shared/kernel/result";
import type { CodigosOperaciones } from "../domain/codigos-operaciones";
import type { CuentasRepositorio } from "./repositorios";

// Solo el planificador carga los códigos de su empresa (la base lo vuelve a revisar).
export async function guardarCodigos(
  actor: Actor | null,
  codigos: CodigosOperaciones,
  repos: { cuentas: CuentasRepositorio },
): Promise<Result<void>> {
  if (!actor || !actor.habilitado) {
    return err(new DomainError("UNAUTHENTICATED", "sin acceso habilitado"));
  }
  if (actor.rol !== "PLANIFICADOR" || !actor.empresaId) {
    return err(new DomainError("FORBIDDEN", "solo el planificador"));
  }
  return repos.cuentas.guardarCodigos(codigos);
}
