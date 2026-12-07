import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { listarCatalogoPagina } from "@/modules/catalogos/application/casos-uso";
import { leerConsultaCatalogo } from "@/modules/catalogos/application/esquemas";
import { reposCatalogos } from "@/modules/catalogos/infrastructure";
import { responderJson } from "../responder";

// Una página de un catálogo para React Query (catalogosCache.lista). Mismo Zod, caso de uso y permiso
// que la página (`?c=cargos` solo para planificador y gerente).
export async function GET(req: Request) {
  const consulta = leerConsultaCatalogo(new URL(req.url).searchParams);
  return responderJson(
    await listarCatalogoPagina(obtenerActor(), consulta, await reposCatalogos()),
  );
}
