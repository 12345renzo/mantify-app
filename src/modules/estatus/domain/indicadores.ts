import { esDisponible, type Estado } from "./estados";

// Indicadores del día. Pantalla, PDF y Excel usan esta misma función.
export type Resumen = {
  total: number;
  operativos: number;
  standBy: number;
  inoperativos: number;
  conParo: number;
  // (operativos + stand by) ÷ total × 100, con 1 decimal. 0 si no hay equipos.
  disponibilidad: number;
  // Suma de horas de INOPERATIVO y CON PARO (las vacías cuentan 0).
  horas: number;
};

export const redondear1 = (n: number) => Math.round(n * 10) / 10;

export const porcentaje = (parte: number, total: number) =>
  total === 0 ? 0 : redondear1((parte / total) * 100);

export function resumir(
  filas: readonly { estado: Estado; horas: number | null }[],
): Resumen {
  const r = { total: filas.length, operativos: 0, standBy: 0, inoperativos: 0, conParo: 0, horas: 0 };
  for (const f of filas) {
    if (f.estado === "OPERATIVO") r.operativos++;
    else if (f.estado === "STAND_BY") r.standBy++;
    else if (f.estado === "INOPERATIVO") r.inoperativos++;
    else r.conParo++;
    if (!esDisponible(f.estado)) r.horas += f.horas ?? 0;
  }
  return {
    ...r,
    horas: Math.round(r.horas * 100) / 100,
    disponibilidad: porcentaje(r.operativos + r.standBy, r.total),
  };
}
