import { duracionHoras, type FechaHora } from "./duracion";

export type TramoIntervencion = {
  id?: string;
  equipoId: string;
  motivo: string;
  inicio: FechaHora;
  // null = sigue abierta.
  fin: FechaHora | null;
};

export type Advertencia = {
  codigo: "SALIDA_ANTES" | "HOROMETRO_BAJA" | "DUPLICADO" | "CRUCE";
  // Las que bloquean no se pueden guardar; el cruce se avisa y se confirma.
  bloquea: boolean;
};

export const MAX_FOTOS_INTERVENCION = 6;

const FIN_ABIERTO = "9999-12-31T23:59";

function seCruzan(a: TramoIntervencion, b: TramoIntervencion): boolean {
  return a.inicio < (b.fin ?? FIN_ABIERTO) && b.inicio < (a.fin ?? FIN_ABIERTO);
}

// Revisión al iniciar o cerrar. Las mismas reglas las repite la base (CHECK, índice único y cruce).
export function revisarIntervencion(
  intervencion: TramoIntervencion & {
    horometroInicio: number;
    horometroFin: number | null;
  },
  otras: TramoIntervencion[],
): Advertencia[] {
  const avisos: Advertencia[] = [];
  if (intervencion.fin !== null && duracionHoras(intervencion.inicio, intervencion.fin) <= 0) {
    avisos.push({ codigo: "SALIDA_ANTES", bloquea: true });
  }
  if (
    intervencion.horometroFin !== null &&
    intervencion.horometroFin < intervencion.horometroInicio
  ) {
    avisos.push({ codigo: "HOROMETRO_BAJA", bloquea: true });
  }
  const mismas = otras.filter(
    (o) => o.equipoId === intervencion.equipoId && o.id !== intervencion.id,
  );
  if (
    mismas.some((o) => o.motivo === intervencion.motivo && o.inicio === intervencion.inicio)
  ) {
    avisos.push({ codigo: "DUPLICADO", bloquea: true });
  }
  if (mismas.some((o) => seCruzan(intervencion, o))) {
    avisos.push({ codigo: "CRUCE", bloquea: false });
  }
  return avisos;
}
