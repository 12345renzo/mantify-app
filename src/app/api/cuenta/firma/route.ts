import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { reposTrabajos } from "@/modules/trabajos/infrastructure";

// URL firmada (5 min) de la firma del usuario, o null. GET y no server action: las actions van en
// fila, y esta precarga haría esperar al Guardar del formulario. Mismas reglas que tenía la action.
export async function GET() {
  const actor = await obtenerActor();
  if (!actor) return new Response(null, { status: 401 });
  const url =
    actor.habilitado && actor.empresaId
      ? await (await reposTrabajos()).lector.miFirma()
      : null;
  return Response.json(
    { url },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
