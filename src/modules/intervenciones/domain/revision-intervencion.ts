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
  codigo:
    | "SALIDA_ANTES"
    | "HOROMETRO_BAJA"
    | "HOROMETRO_DIFERENCIA_MAXIMA"
    | "DUPLICADO"
    | "CRUCE";
  // Las que bloquean no se pueden guardar; el cruce se avisa y se confirma.
  bloquea: boolean;
};

export const MAX_FOTOS_INTERVENCION = 6;

export type Medidor = "HORAS" | "KILOMETROS";
// Salida al menos 1 más que la parada; en equipos por horas, a lo mucho 24 más (lo repite un trigger en la base).
export const DIFERENCIA_MINIMA_HOROMETRO = 1;
export const DIFERENCIA_MAXIMA_HORAS = 24;

export function problemaHorometro(
  inicio: number,
  fin: number,
  medidor?: Medidor,
): "HOROMETRO_BAJA" | "HOROMETRO_DIFERENCIA_MAXIMA" | null {
  if (fin < inicio + DIFERENCIA_MINIMA_HOROMETRO) return "HOROMETRO_BAJA";
  if (medidor === "HORAS" && fin > inicio + DIFERENCIA_MAXIMA_HORAS) {
    return "HOROMETRO_DIFERENCIA_MAXIMA";
  }
  return null;
}

const FIN_ABIERTO = "9999-12-31T23:59";

function seCruzan(a: TramoIntervencion, b: TramoIntervencion): boolean {
  return a.inicio < (b.fin ?? FIN_ABIERTO) && b.inicio < (a.fin ?? FIN_ABIERTO);
}

// Revisión al iniciar o cerrar. Las mismas reglas las repite la base (CHECK, índice único y cruce).
export function revisarIntervencion(
  intervencion: TramoIntervencion & {
    horometroInicio: number;
    horometroFin: number | null;
    // Sin medidor (no se cargó el equipo) solo se revisa el mínimo; el máximo lo revisa la base.
    medidor?: Medidor;
  },
  otras: TramoIntervencion[],
): Advertencia[] {
  const avisos: Advertencia[] = [];
  if (intervencion.fin !== null && duracionHoras(intervencion.inicio, intervencion.fin) <= 0) {
    avisos.push({ codigo: "SALIDA_ANTES", bloquea: true });
  }
  const horometro =
    intervencion.horometroFin === null
      ? null
      : problemaHorometro(
          intervencion.horometroInicio,
          intervencion.horometroFin,
          intervencion.medidor,
        );
  if (horometro) avisos.push({ codigo: horometro, bloquea: true });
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
