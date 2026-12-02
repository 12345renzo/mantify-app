import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { reposCatalogos } from "@/modules/catalogos/infrastructure";
import { plantillaImportacion } from "@/modules/equipos/application/importar-equipos";
import { descargar } from "../../intervenciones/descargar";

// Plantilla .xlsx para importar equipos, con las categorías y ubicaciones de la empresa de la sesión.
export async function GET() {
  const actor = await obtenerActor();
  if (!actor) return new Response(null, { status: 401 });
  return descargar(await plantillaImportacion(actor, await reposCatalogos()));
}
