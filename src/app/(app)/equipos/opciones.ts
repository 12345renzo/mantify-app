import "server-only";
import { listarCatalogo } from "@/modules/catalogos/application/casos-uso";
import { reposCatalogos } from "@/modules/catalogos/infrastructure";
import type {
  Opcion,
  OpcionesEquipo,
} from "@/modules/equipos/application/repositorios";
import type { ActorEntrada } from "@/modules/identidad/application/acceso";
import { ok, type Result } from "@/shared/kernel/result";

// Categorías y ubicaciones de la empresa para el formulario (activas e inactivas: el formulario filtra).
// Las dos lecturas salen a la vez que el acceso (RLS); un fallo se informa, no se disfraza de lista vacía.
export async function opcionesEquipo(
  actor: ActorEntrada,
): Promise<Result<OpcionesEquipo>> {
  const repos = await reposCatalogos();
  const [cats, ubis] = await Promise.all([
    listarCatalogo(actor, "categorias_equipo", repos),
    listarCatalogo(actor, "ubicaciones", repos),
  ]);
  if (!cats.ok) return cats;
  if (!ubis.ok) return ubis;
  const aOpcion = (filas: typeof cats.value): Opcion[] =>
    filas.map((e) => ({
      id: e.id,
      nombre: String(e.valores.nombre),
      activo: e.activo,
    }));
  return ok({ categorias: aOpcion(cats.value), ubicaciones: aOpcion(ubis.value) });
}
