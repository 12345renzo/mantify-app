import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { inicioEstatus } from "@/modules/estatus/application/casos-uso";
import { reposEstatus } from "@/modules/estatus/infrastructure";
import { responderJson } from "../responder";

// Últimos reportes del día (estatusCache.inicio). Mismo caso de uso y permiso que la página.
export async function GET() {
  return responderJson(await inicioEstatus(obtenerActor(), await reposEstatus()));
}
