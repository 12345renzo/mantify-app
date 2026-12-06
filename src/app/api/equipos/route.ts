import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { listarEquipos } from "@/modules/equipos/application/casos-uso";
import { reposEquipos } from "@/modules/equipos/infrastructure";
import { responderJson } from "../responder";

// Flota de la empresa para React Query (equiposCache.lista). Mismo caso de uso y permiso que la página.
export async function GET() {
  return responderJson(await listarEquipos(obtenerActor(), await reposEquipos()));
}
