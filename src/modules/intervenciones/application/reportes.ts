import type { FechaISO } from "@/shared/kernel/fechas";
import type { ColumnaPdf, TablaPdf } from "@/shared/exportar/pdf";
import type { Hoja } from "@/shared/exportar/xlsx";
import { rankingFallas } from "../domain/ranking-fallas";
import type { Intervencion } from "./repositorios";

const nf = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 });
const hora = (t: string | null) => (t ? t.replace("T", " ") : "");

// Una sola definición de las filas: la tabla en pantalla, el PDF y el Excel muestran exactamente lo mismo.
export const COLUMNAS_DIARIO: ColumnaPdf[] = [
  { titulo: "Código", ancho: 58 },
  { titulo: "Equipo", ancho: 58 },
  { titulo: "Motivo", ancho: 40 },
  { titulo: "Plan.", ancho: 28 },
  { titulo: "Parada", ancho: 66 },
  { titulo: "Salida", ancho: 66 },
  { titulo: "Horas", ancho: 34 },
  { titulo: "Horóm. ini/fin", ancho: 70 },
  { titulo: "Responsable", ancho: 90 },
  { titulo: "Tarea", ancho: 150 },
  { titulo: "Área parada", ancho: 70 },
  { titulo: "Estado", ancho: 48 },
];

export function filaDiario(p: Intervencion): string[] {
  return [
    p.codigo,
    p.equipo,
    p.motivoCodigo,
    p.esPlanificado ? "Sí" : "No",
    hora(p.inicio),
    hora(p.fin),
    p.duracionHoras === null ? "" : nf.format(p.duracionHoras),
    `${nf.format(p.horometroInicio)} / ${p.horometroFin === null ? "—" : nf.format(p.horometroFin)}`,
    p.responsable,
    p.descripcion ?? "",
    p.areaParada ?? "",
    p.estado === "ABIERTA" ? "Abierta" : "Cerrada",
  ];
}

export function pdfDiario(
  empresa: string,
  fecha: FechaISO,
  intervenciones: Intervencion[],
): TablaPdf {
  return {
    titulo: `Reporte diario de intervenciones · ${fecha.split("-").reverse().join("/")}`,
    subtitulo: `${empresa} · ${intervenciones.length} ${intervenciones.length === 1 ? "intervención" : "intervenciones"}`,
    columnas: COLUMNAS_DIARIO,
    filas: intervenciones.map(filaDiario),
  };
}

// Mensual: resumen por equipo (ranking incluido) y el detalle de cada parada.
export function hojasMensual(mes: string, intervenciones: Intervencion[]): Hoja[] {
  const [anio, m] = mes.split("-");
  const ultimo = new Date(Date.UTC(Number(anio), Number(m), 0)).getUTCDate();
  const periodo = { desde: `${mes}-01`, hasta: `${mes}-${ultimo}` };
  const ranking = new Map(
    rankingFallas(intervenciones, periodo).map((r, i) => [
      r.equipoId,
      { ...r, puesto: i + 1 },
    ]),
  );
  const porEquipo = new Map<
    string,
    { equipo: string; intervenciones: number; horas: number }
  >();
  for (const p of intervenciones) {
    const e = porEquipo.get(p.equipoId) ?? {
      equipo: p.equipo,
      intervenciones: 0,
      horas: 0,
    };
    e.intervenciones++;
    e.horas = Math.round((e.horas + (p.duracionHoras ?? 0)) * 100) / 100;
    porEquipo.set(p.equipoId, e);
  }
  const resumen = [...porEquipo.entries()]
    .map(([id, e]) => ({ ...e, falla: ranking.get(id) }))
    .sort(
      (a, b) =>
        (a.falla?.puesto ?? Infinity) - (b.falla?.puesto ?? Infinity) ||
        a.equipo.localeCompare(b.equipo),
    );
  return [
    {
      nombre: "Resumen",
      filas: [
        [
          "Equipo",
          "Intervenciones",
          "Horas paradas",
          "No planificadas",
          "Horas no planificadas",
          "Puesto en fallas",
        ],
        ...resumen.map((e) => [
          e.equipo,
          e.intervenciones,
          e.horas,
          e.falla?.fallas ?? 0,
          e.falla?.horas ?? 0,
          e.falla ? e.falla.puesto : null,
        ]),
      ],
    },
    {
      nombre: "Intervenciones",
      filas: [
        [
          "Código",
          "Equipo",
          "Motivo",
          "Nombre del motivo",
          "Planificada",
          "Parada",
          "Salida",
          "Horas",
          "Horómetro parada",
          "Horómetro salida",
          "Responsable",
          "Tarea",
          "Hallazgo",
          "Área demora",
          "Área parada",
          "Estado",
          "Backlog",
        ],
        ...intervenciones.map((p) => [
          p.codigo,
          p.equipo,
          p.motivoCodigo,
          p.motivo,
          p.esPlanificado ? "Sí" : "No",
          hora(p.inicio),
          hora(p.fin),
          p.duracionHoras,
          p.horometroInicio,
          p.horometroFin,
          p.responsable,
          p.descripcion,
          p.hallazgo,
          p.areaDemora,
          p.areaParada,
          p.estado === "ABIERTA" ? "Abierta" : "Cerrada",
          p.backlog?.codigo ?? null,
        ]),
      ],
    },
    hojaFormulario(intervenciones),
  ];
}

const TIPO: Record<string, string> = {
  PLANIFICADA: "PLANIFICADA",
  NO_PLANIFICADA: "NO PLANIFICADA",
  OTROS: "OTROS",
};

// Mismas columnas que la hoja de Google Forms original; las paradas abiertas no entran hasta cerrarse.
function hojaFormulario(intervenciones: Intervencion[]): Hoja {
  return {
    nombre: "Respuestas de formulario 1",
    filas: [
      [
        "Marca temporal",
        "Flota",
        "Código",
        "Tipo de parada",
        "Motivo de parada",
        "Sistema",
        "Descripción",
        "Responsable",
        "Frente",
        "Horómetro de parada",
        "Horómetro de salida",
        "Fecha y hora de parada",
        "Fecha y hora de salida",
        "Tiempo real",
        "Responsable de la demora",
        "Responsable de la parada",
        "Lugar",
        "Observaciones",
        "Foto",
      ],
      ...intervenciones
        .filter((p) => p.estado === "CERRADA")
        .map((p) => [
          hora(p.creadoEn),
          p.flota,
          p.equipo,
          TIPO[p.tipoParada],
          p.motivoCodigo,
          p.sistema,
          p.descripcion,
          p.responsable,
          p.frente,
          p.horometroInicio,
          p.horometroFin,
          hora(p.inicio),
          hora(p.fin),
          p.horasReales ?? p.duracionHoras,
          p.areaDemora,
          p.areaParada,
          p.lugar,
          p.observaciones,
          p.nFotos ? `(${p.nFotos} foto(s) en la app)` : null,
        ]),
    ],
  };
}
