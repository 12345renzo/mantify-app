import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { leerJson } from "@/shared/query/leer-json";
import { consultaAParams, type ConsultaEquipos } from "../application/esquemas";
import type {
  FichaEquipo,
  ListaEquipos,
  OpcionesEquipo,
} from "../application/repositorios";

// Llaves de React Query de Equipos: el servidor (al hidratar) y el navegador usan las mismas.
// Todas cuelgan de ["equipos"]: tras cualquier escritura de equipos se invalida `equiposCache.todo`.
export const equiposCache = {
  todo: ["equipos"] as const,
  // Una llave por consulta (filtros, búsqueda, orden y página): volver a una ya vista sale de la caché.
  // Mientras llega otra, se sigue viendo la anterior (keepPreviousData).
  lista: (consulta: ConsultaEquipos) =>
    queryOptions({
      queryKey: ["equipos", "lista", consulta] as const,
      queryFn: () =>
        leerJson<ListaEquipos>(
          `/api/equipos?${new URLSearchParams(consultaAParams(consulta))}`,
        ),
      placeholderData: keepPreviousData,
    }),
  ficha: (id: string) =>
    queryOptions({
      queryKey: ["equipos", "ficha", id] as const,
      queryFn: () => leerJson<FichaEquipo>(`/api/equipos/${id}`),
    }),
  // Catálogos del formulario: «Otra…» crea categorías o ubicaciones, por eso van con los equipos.
  opciones: () =>
    queryOptions({
      queryKey: ["equipos", "opciones"] as const,
      queryFn: () => leerJson<OpcionesEquipo>("/api/equipos/opciones"),
    }),
};
