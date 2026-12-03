import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { rutaLogo } from "@/shared/kernel/logo-empresa";
import { createSupabaseServerClient } from "@/shared/supabase/server";

// Logo de la empresa del usuario (para la vista previa del PDF en el navegador). Lo lee con la sesión:
// la política del bucket solo deja leer la carpeta de la propia empresa. 404 si no tiene logo.
export async function GET() {
  const actor = await obtenerActor();
  if (!actor) return new Response(null, { status: 401 });
  if (!actor.habilitado || !actor.empresaId) {
    return new Response(null, { status: 404 });
  }
  const db = await createSupabaseServerClient();
  const { data } = await db.storage
    .from("archivos")
    .download(rutaLogo(actor.empresaId));
  if (!data) return new Response(null, { status: 404 });
  return new Response(data, {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, max-age=300",
    },
  });
}
