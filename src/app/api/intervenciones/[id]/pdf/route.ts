import type { NextRequest } from "next/server";
import { z } from "zod";
import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { exportarF40 } from "@/modules/intervenciones/application/casos-uso";
import { reposIntervenciones } from "@/modules/intervenciones/infrastructure";
import { descargar } from "../../descargar";

// PDF F-40 (con el código de la empresa) de una intervención cerrada. RLS decide si este usuario la ve.
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/intervenciones/[id]/pdf">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return new Response(null, { status: 400 });
  const actor = await obtenerActor();
  if (!actor) return new Response(null, { status: 401 });
  return descargar(await exportarF40(actor, id, await reposIntervenciones()));
}
