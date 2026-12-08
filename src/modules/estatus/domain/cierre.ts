import { ETIQUETA_ESTADO, esEstado, faltantes, type Estado } from "./estados";

// Lo que impide cerrar el día, equipo por equipo (mismos mensajes del formato de origen).
export type Problema = { codigo: string; problemas: string[] };

export function validarCierre(
  filas: readonly { codigo: string; estado: string; horas: number | null; motivo: string }[],
): Problema[] {
  if (filas.length === 0) return [{ codigo: "—", problemas: ["El reporte no tiene equipos."] }];
  const vistos = new Set<string>();
  const salida: Problema[] = [];
  for (const f of filas) {
    const p: string[] = [];
    if (vistos.has(f.codigo)) p.push("Código repetido en el reporte");
    vistos.add(f.codigo);
    if (!esEstado(f.estado)) p.push("Estado no válido");
    else p.push(...faltantes({ estado: f.estado, horas: f.horas, motivo: f.motivo }));
    if (p.length > 0) salida.push({ codigo: f.codigo, problemas: p });
  }
  return salida;
}

// Foto de un día guardada en la auditoría (solo ids y datos del día).
export type FotoEquipo = {
  equipo_id: string;
  estado: Estado;
  horas: number | null;
  motivo: string | null;
  ubicacion_id: string | null;
};

export type Cambio = { codigo: string; tipo: "nuevo" | "retirado" | "cambio"; detalle: string[] };

const h = (v: number | null) => (v === null ? "—" : `${Number(v)} h`);

// Qué cambió entre la foto al reabrir y la del recierre, equipo por equipo.
export function diferencias(
  antes: readonly FotoEquipo[],
  despues: readonly FotoEquipo[],
  codigos: Record<string, string>,
): Cambio[] {
  const cod = (id: string) => codigos[id] ?? "—";
  const previo = new Map(antes.map((e) => [e.equipo_id, e]));
  const ahora = new Map(despues.map((e) => [e.equipo_id, e]));
  const salida: Cambio[] = [];
  for (const d of despues) {
    const a = previo.get(d.equipo_id);
    if (!a) {
      salida.push({ codigo: cod(d.equipo_id), tipo: "nuevo", detalle: [ETIQUETA_ESTADO[d.estado]] });
      continue;
    }
    const det: string[] = [];
    if (a.estado !== d.estado) det.push(`${ETIQUETA_ESTADO[a.estado]} → ${ETIQUETA_ESTADO[d.estado]}`);
    if (Number(a.horas ?? -1) !== Number(d.horas ?? -1)) det.push(`horas ${h(a.horas)} → ${h(d.horas)}`);
    if ((a.motivo ?? "") !== (d.motivo ?? "")) det.push(`motivo «${a.motivo ?? ""}» → «${d.motivo ?? ""}»`);
    if (a.ubicacion_id !== d.ubicacion_id) det.push("cambió la ubicación");
    if (det.length > 0) salida.push({ codigo: cod(d.equipo_id), tipo: "cambio", detalle: det });
  }
  for (const a of antes) {
    if (!ahora.has(a.equipo_id)) salida.push({ codigo: cod(a.equipo_id), tipo: "retirado", detalle: [] });
  }
  return salida.sort((x, y) => x.codigo.localeCompare(y.codigo));
}
