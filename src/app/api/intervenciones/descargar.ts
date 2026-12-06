import "server-only";
import type { Archivo } from "@/modules/intervenciones/application/casos-uso";
import type { Result } from "@/shared/kernel/result";
import { ESTADO_HTTP } from "../responder";

// Respuesta de descarga: sin caché (datos de la empresa) y sin que el navegador adivine el tipo.
export function descargar(r: Result<Archivo>): Response {
  if (!r.ok) {
    return new Response(null, { status: ESTADO_HTTP[r.error.code] ?? 500 });
  }
  return new Response(new Blob([r.value.bytes as BlobPart]), {
    headers: {
      "Content-Type": r.value.tipo,
      "Content-Disposition": `attachment; filename="${r.value.nombre}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
