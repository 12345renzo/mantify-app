import { diasEntre, sumarDias, type FechaISO } from "@/shared/kernel/fechas";

// Duración de los planes de pago. Cada plan guarda la suya (planes.dias); la Demo dura 7.
export const DIAS_MEMBRESIA = 30;

// Prueba gratis: solo se elige al crear la empresa; al renovar salen solo los planes de pago.
export const CODIGO_DEMO = "DEMO";
export const esDemo = (codigo: string | null | undefined) => codigo === CODIGO_DEMO;
export const planesParaRenovar = <P extends { codigo: string }>(planes: P[]): P[] =>
  planes.filter((p) => !esDemo(p.codigo));

// Antes del vencimiento: día siguiente al fin. En gracia: al terminar la gracia (esos días son gratis).
// Pasada la gracia, si nunca pagó o si fue dada de baja: el día del pago.
// Desde la Demo: el día del pago (no espera a que acabe la prueba; la base cierra la Demo antes).
export function calcularInicioNuevaMembresia(
  finActual: FechaISO | null,
  hoy: FechaISO,
  diasGracia: number,
  deBaja = false,
  desdeDemo = false,
): FechaISO {
  if (finActual === null || desdeDemo) return hoy;
  const diasVencida = diasEntre(finActual, hoy);
  // Baja el mismo día: ese día ya está en el periodo anterior.
  if (diasVencida <= 0) return sumarDias(finActual, 1);
  if (!deBaja && diasVencida <= diasGracia) {
    return sumarDias(finActual, diasGracia + 1);
  }
  return hoy;
}

// `dias` contando el de inicio: con 30, del 1 al 30 de noviembre.
export function calcularFinMembresia(
  inicio: FechaISO,
  dias: number = DIAS_MEMBRESIA,
): FechaISO {
  return sumarDias(inicio, dias - 1);
}
