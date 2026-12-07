import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { leerJson } from "@/shared/query/leer-json";
import {
  consultaCatalogoAParams,
  type ConsultaCatalogo,
} from "../application/esquemas";
import type { ListaCatalogo } from "../application/repositorios";

// Llaves de React Query de Catálogos y Cargos: el servidor (al hidratar) y el navegador usan las mismas.
export const catalogosCache = {
  todo: ["catalogos"] as const,
  lista: (consulta: ConsultaCatalogo) =>
    queryOptions({
      queryKey: ["catalogos", consulta.c, consulta] as const,
      queryFn: () =>
        leerJson<ListaCatalogo>(
          `/api/catalogos?${new URLSearchParams(consultaCatalogoAParams(consulta))}`,
        ),
      placeholderData: keepPreviousData,
    }),
};

// Lo que deja viejo escribir en un catálogo: sus listas y las pantallas que muestran sus nombres
// (equipos: categorías y ubicaciones; personal: cargos). Solo se vuelven a pedir las que están a la vista.
export const INVALIDA_CATALOGO = [["catalogos"], ["equipos"], ["personal"]] as const;
