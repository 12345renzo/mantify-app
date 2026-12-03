import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { plantillaImportacion } from "@/modules/intervenciones/application/casos-uso";
import { reposIntervenciones } from "@/modules/intervenciones/infrastructure";
import { descargar } from "../descargar";

// Plantilla .xlsx para importar intervenciones, con los equipos, motivos y personal de la empresa de la sesión.
export async function GET() {
  const actor = await obtenerActor();
  if (!actor) return new Response(null, { status: 401 });
  return descargar(await plantillaImportacion(actor, await reposIntervenciones()));
}
