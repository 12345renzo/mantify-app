import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { leerJson } from "@/shared/query/leer-json";
import type {
  CuentaFila,
  PersonaFila,
  ResumenPersonal,
} from "../application/consultas";
import {
  cuentasAParams,
  personasAParams,
  type ConsultaCuentas,
  type ConsultaPersonas,
} from "../application/esquemas";
import type { Pagina } from "@/shared/kernel/pagina";

// Llaves de Personal: la empresa va en la llave (null = la propia; el superadmin pasa la de /empresas/[id]).
// Toda escritura invalida ["personal"]: cupo, cuentas y personas cambian juntos.
const url = (tabla: string, empresaId: string | null, params: Record<string, string>) =>
  `/api/personal/${tabla}?${new URLSearchParams({ ...params, ...(empresaId ? { empresa: empresaId } : {}) })}`;

export const personalCache = {
  todo: ["personal"] as const,
  resumen: (empresaId: string | null) =>
    queryOptions({
      queryKey: ["personal", empresaId ?? "propia", "resumen"] as const,
      queryFn: () => leerJson<ResumenPersonal>(url("resumen", empresaId, {})),
    }),
  cuentas: (empresaId: string | null, k: ConsultaCuentas) =>
    queryOptions({
      queryKey: ["personal", empresaId ?? "propia", "cuentas", k] as const,
      queryFn: () => leerJson<Pagina<CuentaFila>>(url("cuentas", empresaId, cuentasAParams(k))),
      placeholderData: keepPreviousData,
    }),
  personas: (empresaId: string | null, k: ConsultaPersonas) =>
    queryOptions({
      queryKey: ["personal", empresaId ?? "propia", "personas", k] as const,
      queryFn: () => leerJson<Pagina<PersonaFila>>(url("personas", empresaId, personasAParams(k))),
      placeholderData: keepPreviousData,
    }),
};

// Con la persona se puede crear un cargo nuevo («Otro…»): también deja vieja la lista de Cargos.
export const INVALIDA_PERSONAL = [personalCache.todo, ["catalogos"]] as const;
