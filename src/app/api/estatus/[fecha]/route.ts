import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { verReporte } from "@/modules/estatus/application/casos-uso";
import { reposEstatus } from "@/modules/estatus/infrastructure";
import { DomainError } from "@/shared/kernel/errors";
import { esFechaISO } from "@/shared/kernel/fechas";
import { err } from "@/shared/kernel/result";
import { responderJson } from "../../responder";

// Un día con su detalle (estatusCache.reporte). RLS: el de otra empresa no existe (404).
export async function GET(_: Request, ctx: RouteContext<"/api/estatus/[fecha]">) {
  const { fecha } = await ctx.params;
  if (!esFechaISO(fecha)) return responderJson(err(new DomainError("NOT_FOUND", "fecha no válida")));
  return responderJson(await verReporte(obtenerActor(), fecha, await reposEstatus()));
}
