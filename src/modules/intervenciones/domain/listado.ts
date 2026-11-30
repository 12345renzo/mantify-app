// Reglas de la pantalla de lista (búsqueda, chips, tira de días y resumen), sin acceso a datos.
import { sumarDias, type FechaISO } from "@/shared/kernel/fechas";
import { fechaDe } from "./duracion";

type Fila = {
  codigo: string;
  equipo: string;
  motivoCodigo: string;
  motivo: string;
  esPlanificado: boolean;
  inicio: string;
  estado: "ABIERTA" | "CERRADA";
  duracionHoras: number | null;
  responsable: string;
  descripcion: string | null;
  observaciones: string | null;
  sistema: string | null;
  frente: string | null;
};

// Sin mayúsculas ni tildes: "Hidráulico" y "hidraulico" coinciden.
export const normalizar = (t: string) =>
  t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function filtrar<T extends Fila>(
  filas: T[],
  f: { motivo?: string | null; q?: string | null },
): T[] {
  const q = f.q ? normalizar(f.q.trim()) : "";
  return filas.filter(
    (p) =>
      (!f.motivo || p.motivoCodigo === f.motivo) &&
      (!q ||
        normalizar(
          [
            p.codigo,
            p.equipo,
            p.motivoCodigo,
            p.motivo,
            p.descripcion,
            p.observaciones,
            p.responsable,
            p.sistema,
            p.frente,
          ]
            .filter(Boolean)
            .join(" "),
        ).includes(q)),
  );
}

// Resumen de las cerradas: cantidad, horas, % planificadas y horas por motivo (de más a menos).
export function resumen(filas: Fila[]) {
  const cerradas = filas.filter((p) => p.estado === "CERRADA");
  const horas = cerradas.reduce((s, p) => s + (p.duracionHoras ?? 0), 0);
  const porMotivo = new Map<string, number>();
  for (const p of cerradas) {
    porMotivo.set(p.motivoCodigo, (porMotivo.get(p.motivoCodigo) ?? 0) + (p.duracionHoras ?? 0));
  }
  return {
    cantidad: cerradas.length,
    horas: Math.round(horas * 100) / 100,
    planificadas: cerradas.length
      ? Math.round((cerradas.filter((p) => p.esPlanificado).length / cerradas.length) * 100)
      : 0,
    porMotivo: [...porMotivo]
      .map(([motivo, h]) => ({ motivo, horas: Math.round(h * 100) / 100 }))
      .sort((a, b) => b.horas - a.horas || a.motivo.localeCompare(b.motivo)),
  };
}

// Los últimos 7 días (hoy al final) con cuántas intervenciones empezaron cada día.
export function tiraSemana(filas: Fila[], hoy: FechaISO) {
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6));
  return dias.map((dia) => ({ dia, n: filas.filter((p) => fechaDe(p.inicio) === dia).length }));
}

// Si hoy no hay registros, la pantalla salta al último día que tenga (o se queda en hoy).
export function diaPorDefecto(filas: Fila[], hoy: FechaISO): FechaISO {
  const dias = filas.map((p) => fechaDe(p.inicio)).filter((d) => d <= hoy);
  if (dias.includes(hoy) || dias.length === 0) return hoy;
  return dias.reduce((a, b) => (a > b ? a : b));
}
