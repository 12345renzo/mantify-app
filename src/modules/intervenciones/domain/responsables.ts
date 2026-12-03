// 12 y 13 del F-40: listas fijas (las mismas que acepta la base); «Otros» lleva su texto aparte.
export const RESPONSABLES_PARADA = {
  PROVEEDOR: "Proveedor",
  MANTENIMIENTO: "Mantenimiento",
  OPERADOR: "Operador",
  PRODUCCION: "Producción",
  OTROS: "Otros",
} as const;

export const RESPONSABLES_DEMORA = {
  CAMABAJA: "Camabaja",
  LOGISTICA: "Logística",
  MANTENIMIENTO: "Mantenimiento",
  PROVEEDOR: "Proveedor",
  PRODUCCION: "Producción",
  CONTABILIDAD: "Contabilidad",
  FACTOR_CLIMATICO: "Factor climático",
  OTROS: "Otros",
} as const;

export type ResponsableParada = keyof typeof RESPONSABLES_PARADA;
export type ResponsableDemora = keyof typeof RESPONSABLES_DEMORA;

// Texto para mostrar: el de la lista, o lo escrito en «Otros».
export function nombreResponsable(
  lista: Record<string, string>,
  codigo: string | null,
  otro: string | null,
): string | null {
  if (!codigo) return null;
  return codigo === "OTROS" ? (otro ?? "Otros") : (lista[codigo] ?? codigo);
}
