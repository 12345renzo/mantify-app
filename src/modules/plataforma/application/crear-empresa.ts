import { DomainError } from "@/shared/kernel/errors";
import { err, type Result } from "@/shared/kernel/result";
import { validarRuc } from "../domain/ruc";
import { crearSlugEmpresa } from "../domain/slug";
import { exigirSuperadmin, type Actor } from "@/shared/kernel/actor";
import type { CrearEmpresaEntrada } from "./esquemas";
import type { EmpresasRepositorio, PlanesRepositorio } from "./repositorios";

export async function crearEmpresa(
  actor: Actor | null,
  entrada: CrearEmpresaEntrada,
  repos: { empresas: EmpresasRepositorio; planes: PlanesRepositorio },
): Promise<Result<{ id: string }>> {
  const permiso = exigirSuperadmin(actor);
  if (!permiso.ok) return permiso;

  const ruc = validarRuc(entrada.ruc);
  if (!ruc.ok) return ruc;

  // El plan elegido (Demo incluida) corre desde hoy: la base crea la membresía (y el pago si no es Demo)
  // junto con la empresa. «Renovar» queda para cuando el plan está por vencer o venció.
  if (!(await repos.planes.obtenerActivo(entrada.planId))) {
    return err(new DomainError("VALIDATION", "plan no existe o inactivo"));
  }

  return repos.empresas.crear({
    nombre: entrada.nombre,
    razonSocial: entrada.razonSocial,
    ruc: ruc.value,
    slug: crearSlugEmpresa(entrada.nombre, ruc.value),
    correoContacto: entrada.correoContacto,
    planId: entrada.planId,
    diasGracia: entrada.diasGracia,
  });
}
