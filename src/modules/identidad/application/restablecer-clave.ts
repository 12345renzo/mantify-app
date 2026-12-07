import type { Actor } from "@/shared/kernel/actor";
import { DomainError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import { rolesQuePuedeRestablecer } from "../domain/permisos";
import { empresaDeTrabajo, exigirPermiso } from "./acceso";
import type { CuentasRepositorio, ServicioAuth } from "./repositorios";

// Clave nueva para otra cuenta: el planificador, a su equipo; el superadmin, a los planificadores.
// La base vuelve a revisar todo (restablecer_clave) antes de que Auth cambie la clave.
export async function restablecerClave(
  actor: Actor | null,
  entrada: { cuentaId: string },
  repos: { cuentas: CuentasRepositorio; auth: ServicioAuth },
): Promise<Result<{ correo: string; clave: string }>> {
  const permiso = exigirPermiso(actor, "editar", "cuentas");
  if (!permiso.ok) return permiso;
  const quien = permiso.value;

  const cuenta = await repos.cuentas.obtener(entrada.cuentaId);
  if (!cuenta.ok) return cuenta;
  const c = cuenta.value;

  const empresa = empresaDeTrabajo(quien, c.empresaId);
  if (!empresa.ok) return empresa;
  if (c.empresaId !== empresa.value) {
    return err(new DomainError("NOT_FOUND", "cuenta de otra empresa"));
  }
  if (c.id === quien.id) {
    return err(new DomainError("FORBIDDEN", "su propia clave se cambia en su perfil"));
  }
  if (!rolesQuePuedeRestablecer(quien.rol).some((r) => r === c.rol)) {
    return err(new DomainError("FORBIDDEN", `no puede restablecer una cuenta ${c.rol}`));
  }
  if (!c.activa || !c.personaId) {
    return err(new DomainError("CONFLICT", "cuenta sin acceso"));
  }

  // Primero la base (permiso, aviso y sesiones): si Auth falla después, la clave vieja sigue sirviendo.
  const preparada = await repos.cuentas.prepararRestablecer(c.id);
  if (!preparada.ok) return preparada;
  const nueva = await repos.auth.restablecerClave(c.id);
  if (!nueva.ok) return nueva;
  return ok({ correo: c.correo, clave: nueva.value.clave });
}
