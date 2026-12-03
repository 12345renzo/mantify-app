import type { z } from "zod";
import { problemaHorometro, type Medidor } from "../domain/revision-intervencion";
import { parsearHorometro } from "@/modules/equipos/domain/horometro";
import {
  cerrarOtSchema,
  cerrarSchema,
  editarSchema,
  registrarSchema,
} from "./esquemas";

// Lectura del formulario F-40 (FormData → objeto para los esquemas). La usan las acciones al guardar
// y el navegador en «Previsualizar PDF», así los dos leen exactamente lo mismo.

export const valoresDe = (fd: FormData, campos: string[]) =>
  Object.fromEntries(campos.map((c) => [c, String(fd.get(c) ?? "")]));

// Campos sueltos del F-40 (las filas van aparte, en JSON, para volver a llenar el formulario si hay error).
const CAMPOS_F40 = [
  "fin",
  "horometroFin",
  "horasReales",
  "tipoParada",
  "motivoId",
  "motivoOtro",
  "turno",
  "lugar",
  "frente",
  "areaParada",
  "areaParadaOtro",
  "areaDemora",
  "areaDemoraOtro",
  "supervisorId",
  "sistemaOtro",
  "observaciones",
  "confirmarCruce",
  "clave",
];

export const textos = (fd: FormData, campo: string) =>
  fd.getAll(campo).map((v) => String(v));

// Filas del formulario: se descartan las que vienen totalmente vacías.
function filas<T extends Record<string, string>>(
  fd: FormData,
  campos: Record<keyof T, string>,
): T[] {
  const columnas = Object.entries(campos).map(
    ([k, c]) => [k, textos(fd, c as string)] as const,
  );
  const n = Math.max(0, ...columnas.map(([, v]) => v.length));
  return Array.from(
    { length: n },
    (_, i) =>
      Object.fromEntries(columnas.map(([k, v]) => [k, v[i] ?? ""])) as T,
  ).filter((f) => Object.values(f).some((v) => v.trim() !== ""));
}

export function leerF40(fd: FormData, extra: string[]) {
  const valores = valoresDe(fd, [...extra, ...CAMPOS_F40]);
  const tareas = filas<{ descripcion: string }>(fd, {
    descripcion: "tareaDescripcion",
  });
  const materiales = filas<{
    material: string;
    cantidad: string;
    unidad: string;
    observacion: string;
  }>(fd, {
    material: "material",
    cantidad: "materialCantidad",
    unidad: "materialUnidad",
    observacion: "materialObs",
  });
  const sistemas = textos(fd, "sistemas").filter(Boolean);
  // Una etapa y una descripción por foto enviada (el navegador quita las vacías).
  const etapas = textos(fd, "fotoEtapa");
  const descripciones = textos(fd, "fotoDescripcion");
  const fotosMeta = etapas.map((etapa, i) => ({
    etapa,
    descripcion: descripciones[i] ?? "",
  }));
  const quitarFotos = textos(fd, "quitarFotos");
  // El bloque de engrase solo se envía con motivo ENGRASE.
  const engrase = fd.has("engraseGrasaId")
    ? {
        tipoGrasaId: String(fd.get("engraseGrasaId") ?? ""),
        completo: fd.get("engraseCompleto") === "on",
        observacion: String(fd.get("engraseObs") ?? ""),
      }
    : null;
  const objeto = {
    ...valores,
    tareas,
    materiales,
    sistemas,
    fotosMeta,
    quitarFotos,
    engrase,
  };
  return {
    objeto,
    valores: {
      ...valores,
      tareas: JSON.stringify(tareas),
      materiales: JSON.stringify(materiales),
      sistemas: JSON.stringify(sistemas),
    },
  };
}

export type ModoF40 = "registrar" | "cerrar" | "editar" | "ot";

// Campos de cada modo además del F-40 (los de inicio solo existen si no hay una intervención abierta).
const EXTRA: Record<ModoF40, string[]> = {
  registrar: [
    "equipoId",
    "inicio",
    "horometroInicio",
    "responsableId",
    "responsableExterno",
  ],
  cerrar: ["intervencionId"],
  editar: ["intervencionId", "version"],
  ot: [
    "backlogId",
    "inicio",
    "horometroInicio",
    "responsableId",
    "responsableExterno",
    "sintoma",
    "componente",
    "modoFalla",
    "causaOtra",
    "accion",
    "estadoFinal",
    "proxHorometro",
    "proxTipo",
    "generarBacklogs",
  ],
};

export const ESQUEMAS_F40 = {
  registrar: registrarSchema,
  cerrar: cerrarSchema,
  editar: editarSchema,
  ot: cerrarOtSchema,
} satisfies Record<ModoF40, z.ZodType>;

// Lo que valida el esquema de cada modo (la acción en el servidor y el formulario en el navegador).
export function leerF40Modo(fd: FormData, modo: ModoF40) {
  const { objeto, valores } = leerF40(fd, EXTRA[modo]);
  return {
    valores,
    objeto:
      modo === "ot"
        ? {
            ...objeto,
            causas: textos(fd, "causas"),
            pendientes: textos(fd, "pendiente")
              .map((t) => t.trim())
              .filter(Boolean),
          }
        : objeto,
  };
}

export const MENSAJES_HOROMETRO = {
  HOROMETRO_BAJA: (inicio: number) =>
    `Debe ser al menos 1 más que el horómetro de parada (${inicio}).`,
  HOROMETRO_DIFERENCIA_MAXIMA: (inicio: number) =>
    `En equipos por horas la salida no puede pasar de ${inicio + 24} (parada + 24).`,
};

// 6 contra 4: mínimo 1 más y, si el equipo mide en horas, máximo 24 más. Null si no aplica o está bien.
export function errorHorometroFin(
  inicioTexto: string | number | undefined,
  finTexto: string,
  medidor: Medidor | undefined,
): string | null {
  const inicio =
    typeof inicioTexto === "number"
      ? inicioTexto
      : parsearHorometro(inicioTexto ?? "");
  const fin = parsearHorometro(finTexto);
  if (inicio === null || fin === null) return null;
  const p = problemaHorometro(inicio, fin, medidor);
  return p ? MENSAJES_HOROMETRO[p](inicio) : null;
}
