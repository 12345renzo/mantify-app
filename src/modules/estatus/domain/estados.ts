// Los cuatro estados de un equipo en el reporte diario y qué pasa al cambiar de uno a otro.

export const ESTADOS = ["OPERATIVO", "STAND_BY", "INOPERATIVO", "CON_PARO"] as const;
export type Estado = (typeof ESTADOS)[number];

export const ETIQUETA_ESTADO: Record<Estado, string> = {
  OPERATIVO: "Operativo",
  STAND_BY: "Stand by",
  INOPERATIVO: "Inoperativo",
  CON_PARO: "Con paro",
};

export const COLOR_ESTADO: Record<Estado, string> = {
  OPERATIVO: "#2E9E52",
  STAND_BY: "#E8731A",
  INOPERATIVO: "#D7333A",
  CON_PARO: "#8B3A12",
};

export const MOTIVO_MAX = 300;
export const UBICACION_MAX = 80;
export const OBSERVACIONES_MAX = 1000;

export const esEstado = (v: unknown): v is Estado =>
  ESTADOS.some((e) => e === v);

// Operativo y stand by cuentan como disponibles: 0 h y sin motivo obligatorio.
export const esDisponible = (e: Estado) => e === "OPERATIVO" || e === "STAND_BY";

// Lo que se captura de un equipo. horas null = parado y todavía sin horas.
export type Captura = {
  estado: Estado;
  horas: number | null;
  motivo: string;
};

// Tabla de cambios del md (1.4):
// disponible → parado: horas vacías, motivo se conserva; entre parados: se conserva todo;
// parado → disponible: 0 h y motivo borrado; entre disponibles: 0 h, motivo se conserva.
export function cambiarEstado(actual: Captura, nuevo: Estado): Captura {
  if (actual.estado === nuevo) return actual;
  const antesParado = !esDisponible(actual.estado);
  if (esDisponible(nuevo)) {
    return { estado: nuevo, horas: 0, motivo: antesParado ? "" : actual.motivo };
  }
  return {
    estado: nuevo,
    horas: antesParado ? actual.horas : null,
    motivo: actual.motivo,
  };
}

// Horas como las escribe la persona: acepta coma decimal; vacío = null; redondea a 2 decimales.
// Devuelve undefined si no es un número válido ≥ 0.
export function leerHoras(texto: string): number | null | undefined {
  const t = texto.trim().replace(",", ".");
  if (t === "") return null;
  if (!/^\d+(\.\d+)?$/.test(t)) return undefined;
  return Math.round(Number(t) * 100) / 100;
}

// Qué le falta a un equipo para poder cerrar el día (vacío = completo).
export function faltantes(c: Captura): string[] {
  if (esDisponible(c.estado)) {
    return c.horas !== null && c.horas !== 0
      ? [`Un equipo ${ETIQUETA_ESTADO[c.estado].toUpperCase()} debe tener 0 horas inoperativas`]
      : [];
  }
  const f: string[] = [];
  if (!c.motivo.trim()) f.push("Falta el motivo");
  if (c.horas === null) f.push("Faltan las horas inoperativas");
  else if (c.horas < 0) f.push("Las horas inoperativas no pueden ser negativas");
  return f;
}

// Equipo que no estaba en el día base: si su ubicación del maestro es "Stand by" o empieza con
// "Taller", se sugiere un estado (no se aplica solo).
export function sugerencia(ubicacionMaestro: string | null): Estado | null {
  const u = (ubicacionMaestro ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();
  if (/^stand\s*-?\s*by$/.test(u)) return "STAND_BY";
  if (u.startsWith("taller")) return "INOPERATIVO";
  return null;
}
