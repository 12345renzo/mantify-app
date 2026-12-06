import "server-only";
import type { Result } from "@/shared/kernel/result";

export const ESTADO_HTTP: Record<string, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  VALIDATION: 400,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
};

// Datos de la empresa: solo para este usuario y nunca en caché del navegador ni de intermediarios.
const PRIVADO = { "Cache-Control": "private, no-store" };

// GET que lee React Query: si el permiso falla, solo el código HTTP (ningún dato).
export function responderJson<T>(r: Result<T>): Response {
  if (!r.ok) {
    return new Response(null, {
      status: ESTADO_HTTP[r.error.code] ?? 500,
      headers: PRIVADO,
    });
  }
  return Response.json(r.value, { headers: PRIVADO });
}
