// Misma regla que cerrar_intervencion en la base: corrige quien la creó o su responsable;
// el planificador, cualquiera. El supervisor asignado no la corrige: la valida u observa.
export function puedeCorregir(
  yo: { id: string; rol: string | null; personaId: string | null },
  i: { creadoPor: string | null; responsableId: string | null },
): boolean {
  if (yo.rol === "PLANIFICADOR") return true;
  if (yo.rol !== "TECNICO" && yo.rol !== "SUPERVISOR") return false;
  return (
    (i.creadoPor !== null && i.creadoPor === yo.id) ||
    (i.responsableId !== null && i.responsableId === yo.personaId)
  );
}

// Importar el historial es solo del planificador (como importar_intervenciones en la base).
export const puedeImportar = (rol: string | null) => rol === "PLANIFICADOR";

// Misma regla que dar_vb_intervencion: el supervisor asignado o el planificador, solo si está pendiente
// y nunca sobre lo propio (quien la registró o su responsable).
export function puedeValidar(
  yo: { id: string; rol: string | null; personaId: string | null },
  i: {
    creadoPor: string | null;
    responsableId: string | null;
    supervisorId: string | null;
    vbEstado: string | null;
  },
): boolean {
  if (i.vbEstado !== "PENDIENTE") return false;
  if (i.creadoPor === yo.id) return false;
  if (i.responsableId !== null && i.responsableId === yo.personaId) return false;
  if (yo.rol === "PLANIFICADOR") return true;
  return yo.rol === "SUPERVISOR" && i.supervisorId === yo.id;
}

// El tiempo real no puede superar el tiempo entre parada y salida (redondeado a centésimas).
export const horasRealesValidas = (horas: number, total: number) =>
  horas > 0 && horas <= Math.round(total * 100) / 100;
