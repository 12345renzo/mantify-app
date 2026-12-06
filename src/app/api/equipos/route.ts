import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { listarEquiposPagina } from "@/modules/equipos/application/casos-uso";
import { leerConsultaEquipos } from "@/modules/equipos/application/esquemas";
import { reposEquipos } from "@/modules/equipos/infrastructure";
import { responderJson } from "../responder";

// Una página de la flota para React Query (equiposCache.lista). Mismo Zod, caso de uso y permiso que la
// página: parámetros raros caen en su valor por defecto.
export async function GET(req: Request) {
  const consulta = leerConsultaEquipos(new URL(req.url).searchParams);
  return responderJson(
    await listarEquiposPagina(obtenerActor(), consulta, await reposEquipos()),
  );
}
