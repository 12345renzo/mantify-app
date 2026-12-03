import type { NextRequest } from "next/server";
import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { exportarDiario } from "@/modules/intervenciones/application/casos-uso";
import { fechaUrl } from "@/modules/intervenciones/application/esquemas";
import { reposIdentidad } from "@/modules/identidad/infrastructure";
import { reposIntervenciones } from "@/modules/intervenciones/infrastructure";
import { descargar } from "../descargar";

// PDF del reporte diario. La empresa sale de la sesión (y de la base), nunca de la URL.
export async function GET(request: NextRequest) {
  const fecha = fechaUrl.safeParse(request.nextUrl.searchParams.get("fecha"));
  if (!fecha.success) return new Response(null, { status: 400 });
  const actor = await obtenerActor();
  // Empresa y nombre de quien lo emite: en paralelo con el reporte (sin sesión, el caso de uso lo rechaza).
  const perfil = actor
    ? reposIdentidad().then((r) => r.lector.miPerfil(actor))
    : Promise.resolve({ empresa: null, nombre: null });
  perfil.catch(() => {});
  return descargar(
    await exportarDiario(actor, fecha.data, await reposIntervenciones(), perfil),
  );
}
