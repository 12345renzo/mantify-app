import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { listarEmpresasPagina } from "@/modules/plataforma/application/consultas";
import { leerConsultaEmpresas } from "@/modules/plataforma/application/esquemas";
import { reposPlataforma } from "@/modules/plataforma/infrastructure";
import { responderJson } from "../responder";

// Una página de empresas para React Query (empresasCache.lista). Solo superadmin; mismo Zod y caso de uso
// que la página.
export async function GET(req: Request) {
  const consulta = leerConsultaEmpresas(new URL(req.url).searchParams);
  const { lector } = await reposPlataforma();
  return responderJson(await listarEmpresasPagina(obtenerActor(), consulta, lector));
}
