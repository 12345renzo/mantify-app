import { queryOptions } from "@tanstack/react-query";
import { leerJson } from "@/shared/query/leer-json";
import type { InicioEstatus, ReporteEstatus } from "../application/casos-uso";

// Llaves de React Query de Estatus de equipos: el servidor (al hidratar) y el navegador usan las mismas.
export const estatusCache = {
  todo: ["estatus"] as const,
  inicio: queryOptions({
    queryKey: ["estatus", "inicio"] as const,
    queryFn: () => leerJson<InicioEstatus>("/api/estatus"),
  }),
  // La captura guarda equipo por equipo y su estado local manda: no se vuelve a pedir sola
  // (al volver a la pestaña pisaría lo que se está escribiendo). Se pide de nuevo al invalidar.
  reporte: (fecha: string) =>
    queryOptions({
      queryKey: ["estatus", "reporte", fecha] as const,
      queryFn: () => leerJson<ReporteEstatus>(`/api/estatus/${fecha}`),
      staleTime: Infinity,
      refetchOnWindowFocus: false,
    }),
};
