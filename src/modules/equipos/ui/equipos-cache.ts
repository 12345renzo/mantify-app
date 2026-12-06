import { queryOptions } from "@tanstack/react-query";
import { leerJson } from "@/shared/query/leer-json";
import type {
  EquipoFila,
  FichaEquipo,
  OpcionesEquipo,
} from "../application/repositorios";

// Llaves de React Query de Equipos: el servidor (al hidratar) y el navegador usan las mismas.
// Todas cuelgan de ["equipos"]: tras cualquier escritura de equipos se invalida `equiposCache.todo`.
export const equiposCache = {
  todo: ["equipos"] as const,
  lista: () =>
    queryOptions({
      queryKey: ["equipos", "lista"] as const,
      queryFn: () => leerJson<EquipoFila[]>("/api/equipos"),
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
