import { z } from "zod";
import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { verEquipo } from "@/modules/equipos/application/casos-uso";
import { reposEquipos } from "@/modules/equipos/infrastructure";
import { DomainError } from "@/shared/kernel/errors";
import { err } from "@/shared/kernel/result";
import { responderJson } from "../../responder";

// Ficha del equipo y sus lecturas (equiposCache.ficha). RLS: el de otra empresa no existe (404).
export async function GET(_: Request, ctx: RouteContext<"/api/equipos/[id]">) {
  const { id } = await ctx.params;
  const noExiste = err(new DomainError("NOT_FOUND", "equipo no existe"));
  if (!z.uuid().safeParse(id).success) return responderJson(noExiste);
  const r = await verEquipo(obtenerActor(), id, await reposEquipos());
  return responderJson(r.ok && !r.value ? noExiste : r);
}
