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
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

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
    porMotivo.set(
      p.motivoCodigo,
      (porMotivo.get(p.motivoCodigo) ?? 0) + (p.duracionHoras ?? 0),
    );
  }
  return {
    cantidad: cerradas.length,
    horas: Math.round(horas * 100) / 100,
    planificadas: cerradas.length
      ? Math.round(
          (cerradas.filter((p) => p.esPlanificado).length / cerradas.length) *
            100,
        )
      : 0,
    porMotivo: [...porMotivo]
      .map(([motivo, h]) => ({ motivo, horas: Math.round(h * 100) / 100 }))
      .sort((a, b) => b.horas - a.horas || a.motivo.localeCompare(b.motivo)),
  };
}

// Los últimos 7 días (hoy al final) con cuántas intervenciones empezaron cada día.
export function tiraSemana(filas: Fila[], hoy: FechaISO) {
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6));
  return dias.map((dia) => ({
    dia,
    n: filas.filter((p) => fechaDe(p.inicio) === dia).length,
  }));
}

// La lista abre siempre en el día de hoy (aunque hoy aún no haya registros).
export function diaPorDefecto(_filas: Fila[], hoy: FechaISO): FechaISO {
  return hoy;
}

// Pestañas de la lista. El supervisor valida u observa: no tiene «Observados» (esos vuelven al técnico).
export const VISTAS_LISTA = {
  registro: "Registro",
  validar: "Por validar",
  observados: "Observados",
} as const;
export type VistaLista = keyof typeof VISTAS_LISTA;
export const vistasDe = (rol: string | null): VistaLista[] =>
  rol === "SUPERVISOR"
    ? ["registro", "validar"]
    : ["registro", "validar", "observados"];

// Período del Registro y chips de motivo.
export const MODOS_LISTA = { dia: "Día", mes: "Mes", todas: "Todas" } as const;
export const MOTIVOS_LISTA = [
  "PM1",
  "PM2",
  "PM3",
  "PM4",
  "MCI",
  "MCP",
  "MEJORATIVO",
  "PREDICTIVO",
  "ENGRASE",
  "INSPECCION",
  "BACKLOG",
  "CAMPANA",
  "OTROS",
] as const;

// Último día del mes "AAAA-MM".
export function finDeMes(mes: string): FechaISO {
  const [a, m] = mes.split("-").map(Number);
  return `${mes}-${String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2, "0")}` as FechaISO;
}
