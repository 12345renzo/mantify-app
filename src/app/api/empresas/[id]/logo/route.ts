import type { NextRequest } from "next/server";
import { z } from "zod";
import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { exigirSuperadmin } from "@/shared/kernel/actor";
import { rutaLogo } from "@/shared/kernel/logo-empresa";
import { createSupabaseServerClient } from "@/shared/supabase/server";

// Logo actual de una empresa, para el modal «Editar» del superadmin. La política del bucket
// (archivos_logo_superadmin_leer) vuelve a exigir superadmin. 404 si no tiene logo.
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/empresas/[id]/logo">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return new Response(null, { status: 400 });
  const permiso = exigirSuperadmin(await obtenerActor());
  if (!permiso.ok) return new Response(null, { status: permiso.error.code === "FORBIDDEN" ? 403 : 401 });
  const db = await createSupabaseServerClient();
  const { data } = await db.storage.from("archivos").download(rutaLogo(id));
  if (!data) return new Response(null, { status: 404 });
  // Sin caché: tras reemplazarlo, el modal debe mostrar el nuevo.
  return new Response(data, {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" },
  });
}
