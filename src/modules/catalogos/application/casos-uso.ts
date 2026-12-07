import {
  empresaDeTrabajo,
  exigirPermiso,
  leerConPermiso,
  type ActorEntrada,
} from "@/modules/identidad/application/acceso";
import type { Actor } from "@/shared/kernel/actor";
import { DomainError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import { CATALOGOS, puedeVerCatalogo, type CodigoCatalogo } from "../domain/catalogos";
import type {
  CambiarActivoEntrada,
  ConsultaCatalogo,
  ElementoEntrada,
} from "./esquemas";
import type {
  CatalogosRepositorio,
  Elemento,
  ListaCatalogo,
} from "./repositorios";

// Todos los roles de la empresa leen (los usan en sus formularios); solo el planificador escribe.
export async function listarCatalogo(
  actor: ActorEntrada,
  catalogo: CodigoCatalogo,
  repos: { catalogos: CatalogosRepositorio },
): Promise<Result<Elemento[]>> {
  const r = await leerConPermiso(actor, "leer", "catalogos", repos.catalogos.listar(catalogo, null));
  return r.ok ? ok(r.value.datos) : r;
}

// Una página de un catálogo (tabla compartida). Las categorías de equipo van en el mismo viaje cuando el
// catálogo tiene esa columna. Los cargos, solo planificador y gerente (puedeVerCatalogo).
export async function listarCatalogoPagina(
  actor: ActorEntrada,
  consulta: ConsultaCatalogo,
  repos: { catalogos: CatalogosRepositorio },
): Promise<Result<ListaCatalogo>> {
  const usaCategoria = CATALOGOS[consulta.c].campos.some((c) => c.tipo === "categoria");
  const r = await leerConPermiso(
    actor,
    "leer",
    "catalogos",
    Promise.all([
      repos.catalogos.pagina(consulta),
      usaCategoria
        ? repos.catalogos.listar("categorias_equipo", null)
        : Promise.resolve([]),
    ]),
  );
  if (!r.ok) return r;
  if (!puedeVerCatalogo(consulta.c, r.value.actor.rol)) {
    return err(new DomainError("FORBIDDEN", "módulo de cargos"));
  }
  const [pagina, categorias] = r.value.datos;
  return ok({
    ...pagina,
    catalogo: consulta.c,
    categorias: categorias.map((c) => ({
      id: c.id,
      nombre: String(c.valores.nombre),
      activo: c.activo,
    })),
  });
}

// Crea si no trae id; si lo trae, edita. La empresa sale del actor, nunca del formulario.
export async function guardarElemento(
  actor: Actor | null,
  entrada: ElementoEntrada,
  repos: { catalogos: CatalogosRepositorio },
): Promise<Result<void>> {
  const permiso = exigirPermiso(
    actor,
    entrada.id ? "editar" : "crear",
    "catalogos",
  );
  if (!permiso.ok) return permiso;
  const empresa = empresaDeTrabajo(permiso.value, null);
  if (!empresa.ok) return empresa;

  return entrada.id
    ? repos.catalogos.actualizar(entrada.catalogo, entrada.id, entrada.valores)
    : repos.catalogos.crear(entrada.catalogo, empresa.value, entrada.valores);
}

// No se borra: se desactiva y lo que ya lo usa conserva su historial.
export async function cambiarActivoElemento(
  actor: Actor | null,
  entrada: CambiarActivoEntrada,
  repos: { catalogos: CatalogosRepositorio },
): Promise<Result<void>> {
  const permiso = exigirPermiso(actor, "dar_baja", "catalogos");
  if (!permiso.ok) return permiso;
  const empresa = empresaDeTrabajo(permiso.value, null);
  if (!empresa.ok) return empresa;
  return repos.catalogos.cambiarActivo(
    entrada.catalogo,
    entrada.id,
    entrada.activo,
  );
}
