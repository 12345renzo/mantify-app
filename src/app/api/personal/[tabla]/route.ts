import { z } from "zod";
import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import {
  listarCuentas,
  listarPersonas,
  verResumenPersonal,
} from "@/modules/identidad/application/consultas";
import {
  leerConsultaCuentas,
  leerConsultaPersonas,
} from "@/modules/identidad/application/esquemas";
import { reposIdentidad } from "@/modules/identidad/infrastructure";
import { DomainError } from "@/shared/kernel/errors";
import { err } from "@/shared/kernel/result";
import { responderJson } from "../../responder";

// Personal para React Query (personalCache): resumen, cuentas o personas. Mismo Zod, caso de uso y permiso
// que la página. `?empresa=` solo cuenta para el superadmin (empresaDeTrabajo); otro rol ve la suya.
export async function GET(req: Request, ctx: RouteContext<"/api/personal/[tabla]">) {
  const { tabla } = await ctx.params;
  const params = new URL(req.url).searchParams;
  const empresa = z.uuid().safeParse(params.get("empresa"));
  const empresaId = empresa.success ? empresa.data : null;
  const actor = obtenerActor();
  const { lector } = await reposIdentidad();
  if (tabla === "resumen") {
    return responderJson(await verResumenPersonal(actor, empresaId, lector));
  }
  if (tabla === "cuentas") {
    return responderJson(
      await listarCuentas(actor, empresaId, leerConsultaCuentas(params), lector),
    );
  }
  if (tabla === "personas") {
    return responderJson(
      await listarPersonas(actor, empresaId, leerConsultaPersonas(params), lector),
    );
  }
  return responderJson(err(new DomainError("NOT_FOUND", "tabla")));
}
