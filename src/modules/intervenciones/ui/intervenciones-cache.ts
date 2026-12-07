import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { leerJson } from "@/shared/query/leer-json";
import type { ListaIntervenciones } from "../application/casos-uso";
import {
  consultaIntervencionesAParams,
  type ConsultaIntervenciones,
} from "../application/esquemas";

// Llaves de React Query de Intervenciones: el servidor (al hidratar) y el navegador usan las mismas.
// Tras registrar, cerrar, dar V°B°, corregir o importar se invalida `intervencionesCache.todo`.
export const intervencionesCache = {
  todo: ["intervenciones"] as const,
  // Una llave por consulta: volver a una ya vista sale de la caché; mientras llega otra se sigue viendo
  // la anterior (keepPreviousData).
  lista: (consulta: ConsultaIntervenciones) =>
    queryOptions({
      queryKey: ["intervenciones", "lista", consulta] as const,
      queryFn: () =>
        leerJson<ListaIntervenciones>(
          `/api/intervenciones?${new URLSearchParams(consultaIntervencionesAParams(consulta))}`,
        ),
      placeholderData: keepPreviousData,
    }),
};
