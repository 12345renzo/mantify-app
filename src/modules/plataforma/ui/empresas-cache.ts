import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { leerJson } from "@/shared/query/leer-json";
import type { ListaEmpresas } from "../application/consultas";
import {
  consultaEmpresasAParams,
  type ConsultaEmpresas,
} from "../application/esquemas";

// Llaves de Empresas (superadmin): el servidor (al hidratar) y el navegador usan las mismas.
export const empresasCache = {
  todo: ["empresas"] as const,
  lista: (k: ConsultaEmpresas) =>
    queryOptions({
      queryKey: ["empresas", "lista", k] as const,
      queryFn: () =>
        leerJson<ListaEmpresas>(`/api/empresas?${new URLSearchParams(consultaEmpresasAParams(k))}`),
      placeholderData: keepPreviousData,
    }),
};

// Escribir en una empresa cambia su fila y el cupo de cuentas que ve su ficha.
export const INVALIDA_EMPRESAS = [empresasCache.todo, ["personal"]] as const;
