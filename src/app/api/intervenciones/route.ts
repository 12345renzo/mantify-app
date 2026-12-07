import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { listarIntervenciones } from "@/modules/intervenciones/application/casos-uso";
import { leerConsultaIntervenciones } from "@/modules/intervenciones/application/esquemas";
import { reposIntervenciones } from "@/modules/intervenciones/infrastructure";
import { responderJson } from "../responder";

// La lista de intervenciones para React Query (intervencionesCache.lista). Mismo Zod, caso de uso y
// permiso que la página: parámetros raros caen en su valor por defecto.
export async function GET(req: Request) {
  const consulta = leerConsultaIntervenciones(new URL(req.url).searchParams);
  return responderJson(
    await listarIntervenciones(obtenerActor(), consulta, await reposIntervenciones()),
  );
}
