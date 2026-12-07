import { DomainError } from "@/shared/kernel/errors";
import { exigirSuperadmin, type Actor } from "@/shared/kernel/actor";
import { hoyEn, type FechaISO } from "@/shared/kernel/fechas";
import { err, ok, type Result } from "@/shared/kernel/result";
import {
  calcularEstadoMembresia,
  puedeRenovar,
} from "../domain/estado-membresia";
import {
  calcularFinMembresia,
  calcularInicioNuevaMembresia,
  esDemo,
} from "../domain/regla-nueva-membresia";
import type { RenovarEmpresaEntrada } from "./esquemas";
import type { EmpresasRepositorio, PlanesRepositorio } from "./repositorios";

// Cobra la duración del plan elegido (30 días) a su precio vigente. Desde la Demo empieza hoy. La base rechaza (LIMIT) un plan que no cubra las cuentas.
export async function renovarEmpresa(
  actor: Actor | null,
  entrada: RenovarEmpresaEntrada,
  repos: { empresas: EmpresasRepositorio; planes: PlanesRepositorio },
  ahora: Date = new Date(),
): Promise<Result<{ inicio: FechaISO; fin: FechaISO }>> {
  const permiso = exigirSuperadmin(actor);
  if (!permiso.ok) return permiso;

  const empresa = await repos.empresas.obtenerParaMembresia(entrada.empresaId);
  if (!empresa.ok) return empresa;
  const e = empresa.value;

  const hoy = hoyEn(e.zonaHoraria, ahora);
  const deBaja = e.estado === "INACTIVA";
  const estado = calcularEstadoMembresia(
    { fin: e.finVigente, empresaInactiva: deBaja },
    e.diasGracia,
    hoy,
  );
  if (!puedeRenovar(estado)) {
    return err(
      new DomainError("CONFLICT", "el plan todavía no está por vencer"),
    );
  }
  const plan = await repos.planes.obtenerActivo(entrada.planId);
  if (!plan) {
    return err(new DomainError("VALIDATION", "plan no existe o inactivo"));
  }
  // Renovar = ya tuvo la Demo o ya eligió un plan: solo planes de pago (la base lo vuelve a revisar).
  if (esDemo(plan.codigo)) {
    return err(new DomainError("VALIDATION", "demo_solo_alta"));
  }

  const inicio = calcularInicioNuevaMembresia(
    e.finVigente,
    hoy,
    e.diasGracia,
    deBaja,
    esDemo(e.planCodigo),
  );
  const fin = calcularFinMembresia(inicio, plan.dias);
  const r = await repos.empresas.renovar({
    empresaId: entrada.empresaId,
    planId: entrada.planId,
    inicio,
    fin,
    referencia: entrada.referencia,
  });
  if (!r.ok) return r;
  return ok({ inicio, fin });
}
