import { HOROMETRO_MAX } from "@/modules/equipos/domain/horometro";
import { duracionHoras, esFechaHora, type FechaHora } from "./duracion";

// Encabezados de la plantilla (los reconoce ALIAS) y qué va en cada uno.
export const COLUMNAS_PLANTILLA: [string, string][] = [
  [
    "ID_IMPORTACION",
    "Opcional. Sin él se arma del contenido: importar el mismo archivo no duplica.",
  ],
  ["EQUIPO", "Obligatoria. Copia un código de la hoja «Equipos»."],
  ["MOTIVO", "Obligatoria. Copia un código o nombre de la hoja «Motivos»."],
  ["INICIO", "Obligatoria. Fecha y hora de parada: 2026-11-19 08:30 o 19/11/2026 08:30."],
  ["FIN", "Obligatoria. Fecha y hora de salida, posterior al inicio y no futura."],
  ["HOROMETRO_INICIO", "Obligatoria. Número con punto decimal (ej. 1500.5)."],
  ["HOROMETRO_FIN", "Obligatoria. No menor que el de inicio."],
  ["DESCRIPCION", "Obligatoria. Tarea realizada."],
  [
    "RESPONSABLE",
    "Obligatoria. Nombre de la hoja «Personal» o el de un externo.",
  ],
  ["AREA_DEMORA", "Opcional. Copia un nombre de la hoja «Áreas», columna AREA_DEMORA."],
  ["AREA_PARADA", "Opcional. Copia un nombre de la hoja «Áreas», columna AREA_PARADA."],
];

export type FilaIntervencion = {
  fila: number;
  idImportacion: string;
  equipo: string;
  motivo: string;
  inicio: FechaHora;
  fin: FechaHora;
  horometroInicio: number;
  horometroFin: number;
  descripcion: string;
  responsable: string;
  areaDemora: string | null;
  areaParada: string | null;
};
export type ErrorFila = { fila: number; motivo: string };

type Campo =
  | "id"
  | "equipo"
  | "motivo"
  | "inicio"
  | "fin"
  | "horoInicio"
  | "horoFin"
  | "descripcion"
  | "responsable"
  | "areaDemora"
  | "areaParada";

// Encabezado sin tildes, mayúsculas ni símbolos → campo.
const ALIAS: Record<string, Campo> = {
  idimportacion: "id",
  id: "id",
  codigoimportacion: "id",
  equipo: "equipo",
  codigo: "equipo",
  codigoequipo: "equipo",
  motivo: "motivo",
  inicio: "inicio",
  fechainicio: "inicio",
  horaparada: "inicio",
  parada: "inicio",
  fin: "fin",
  fechafin: "fin",
  salida: "fin",
  horasalida: "fin",
  horometroinicio: "horoInicio",
  horometroparada: "horoInicio",
  horometrofin: "horoFin",
  horometrosalida: "horoFin",
  descripcion: "descripcion",
  tarea: "descripcion",
  trabajo: "descripcion",
  responsable: "responsable",
  areademora: "areaDemora",
  areaparada: "areaParada",
  // Encabezados del Excel de Google Forms ("Respuestas de formulario").
  motivodeparada: "motivo",
  fechayhoradeparada: "inicio",
  fechayhoradesalida: "fin",
  horometrodeparada: "horoInicio",
  horometrodesalida: "horoFin",
  responsabledelademora: "areaDemora",
  responsabledelaparada: "areaParada",
  // Encabezados completos del formulario (y del Excel que exporta Mantify).
  descripciondelatarea: "descripcion",
  fechayhoradeparadadiamesanohoramin: "inicio",
  fechayhoradesalidadiamesanohoramin: "fin",
};

// Motivos como los escribe el formulario → códigos del catálogo.
const MOTIVO_FORMULARIO: Record<string, string> = {
  mp1: "PM1",
  mp2: "PM2",
  mp3: "PM3",
  mp4: "PM4",
  lubricacion: "ENGRASE",
  manttopredictivo: "PREDICTIVO",
  manttomejorativo: "MEJORATIVO",
  otro: "OTROS",
};

// ID estable a partir del contenido (FNV-1a): reimportar el mismo archivo no duplica.
function idDeContenido(...partes: string[]): string {
  let h = 0x811c9dc5;
  for (const ch of partes.join("|")) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `GF-${h.toString(16).padStart(8, "0")}`;
}

// El ID es opcional: el Excel de Google Forms no lo trae y se arma del contenido.
const OBLIGATORIAS: Campo[] = [
  "equipo",
  "motivo",
  "inicio",
  "fin",
  "horoInicio",
  "horoFin",
  "descripcion",
  "responsable",
];

const clave = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const FORMULA = /^[=+\-@]/;

// Texto de celda sin caracteres de control. Una celda que empieza como fórmula se rechaza
// (no se "arregla"): se informa la fila para que corrijan el archivo.
function texto(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v as string)
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Excel da las celdas con formato de fecha como Date con la hora "de pared" en UTC.
// En texto acepta 2026-11-19 08:30, 2026-11-19T08:30 o 19/11/2026 08:30.
function fechaHora(v: unknown): FechaHora | null {
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return null;
    // Al minuto más cercano: la fecha de Excel es un decimal y 08:00 puede llegar como 07:59:59.999.
    return new Date(Math.round(v.getTime() / 60_000) * 60_000)
      .toISOString()
      .slice(0, 16);
  }
  const t = texto(v);
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})[ T](\d{1,2}):(\d{2})$/.exec(t);
  const iso = dmy
    ? `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}T${dmy[4].padStart(2, "0")}:${dmy[5]}`
    : t.replace(" ", "T").slice(0, 16);
  return esFechaHora(iso) ? iso : null;
}

// Número de Excel tal cual o texto estricto con punto decimal; "1,500" o "1e5" no pasan.
function horometro(v: unknown): number | null {
  if (typeof v === "number") {
    return Number.isFinite(v) && v >= 0 && v <= HOROMETRO_MAX
      ? Math.round(v * 100) / 100
      : null;
  }
  const t = texto(v);
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n <= HOROMETRO_MAX ? n : null;
}

export type Preparacion =
  | { ok: true; validas: FilaIntervencion[]; errores: ErrorFila[] }
  | { ok: false; error: string };

// Valida cada fila del Excel (la fila 1 es el encabezado). Las malas se informan sin cortar el resto.
export function prepararImportacion(
  filas: unknown[][],
  limiteFilas: number,
): Preparacion {
  if (filas.length < 2) return { ok: false, error: "VACIO" };
  if (filas.length - 1 > limiteFilas) {
    return { ok: false, error: "DEMASIADAS_FILAS" };
  }
  const indice = new Map<Campo, number>();
  filas[0].forEach((h, i) => {
    const c = ALIAS[clave(texto(h))];
    if (c && !indice.has(c)) indice.set(c, i);
  });
  const faltan = OBLIGATORIAS.filter((c) => !indice.has(c));
  if (faltan.length) return { ok: false, error: "COLUMNAS" };

  const validas: FilaIntervencion[] = [];
  const errores: ErrorFila[] = [];
  const vistos = new Set<string>();
  filas.slice(1).forEach((celdas, i) => {
    const n = i + 2;
    const crudo = (c: Campo) => {
      const j = indice.get(c);
      return j === undefined ? null : celdas[j];
    };
    const v = (c: Campo) => texto(crudo(c));
    if (celdas.every((c) => texto(c) === "")) return;
    const error = (motivo: string) => errores.push({ fila: n, motivo });

    const textos = [...indice.keys()]
      .filter((c) => typeof crudo(c) === "string")
      .map(v);
    if (textos.some((t) => FORMULA.test(t))) {
      return error("Tiene una fórmula o un texto que empieza con = + - @.");
    }
    if (textos.some((t) => t.length > 1000))
      return error("Algún texto es muy largo.");
    const id = v("id") || idDeContenido(v("equipo"), v("inicio"), v("motivo"), v("horoInicio"));
    if (id.length > 60) return error("El ID de importación es muy largo (máx. 60).");
    if (vistos.has(id))
      return error("El ID de importación se repite en el archivo.");
    vistos.add(id);
    const inicio = fechaHora(crudo("inicio"));
    const fin = fechaHora(crudo("fin"));
    if (!inicio || !fin) {
      return error(
        "Fecha y hora no válidas (usa 2026-11-19 08:30 o 19/11/2026 08:30).",
      );
    }
    if (duracionHoras(inicio, fin) <= 0) {
      return error("La salida debe ser posterior a la parada.");
    }
    const hi = horometro(crudo("horoInicio"));
    const hf = horometro(crudo("horoFin"));
    if (hi === null || hf === null) {
      return error("Horómetro no válido: número con punto decimal, sin comas.");
    }
    if (hf < hi)
      return error("El horómetro de salida es menor que el de parada.");
    if (!v("equipo")) return error("Falta el equipo.");
    if (!v("motivo")) return error("Falta el motivo.");
    if (!v("descripcion")) return error("Falta la descripción de la tarea.");
    if (v("responsable").length < 2) return error("Falta el responsable.");
    validas.push({
      fila: n,
      idImportacion: id,
      equipo: v("equipo"),
      motivo: MOTIVO_FORMULARIO[clave(v("motivo"))] ?? v("motivo"),
      inicio,
      fin,
      horometroInicio: hi,
      horometroFin: hf,
      descripcion: v("descripcion"),
      responsable: v("responsable").slice(0, 120),
      areaDemora: v("areaDemora") || null,
      areaParada: v("areaParada") || null,
    });
  });
  return { ok: true, validas, errores };
}
