import {
  nombreResponsable,
  RESPONSABLES_DEMORA,
  RESPONSABLES_PARADA,
} from "../domain/responsables";
import type { ColumnaPdf } from "@/shared/exportar/pdf";
import type { Hoja } from "@/shared/exportar/xlsx";
import { rankingFallas } from "../domain/ranking-fallas";
import type { Intervencion } from "./repositorios";

const nf = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 });
const hora = (t: string | null) => (t ? t.replace("T", " ") : "");

// Columnas de la tabla del día en pantalla (el PDF del día tiene su propio formato: pdf-diario.ts).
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

const parada = (p: Intervencion) =>
  nombreResponsable(RESPONSABLES_PARADA, p.areaParada, p.areaParadaOtro);
const demora = (p: Intervencion) =>
  nombreResponsable(RESPONSABLES_DEMORA, p.areaDemora, p.areaDemoraOtro);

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
    parada(p) ?? "",
    p.estado === "ABIERTA" ? "Abierta" : "Cerrada",
  ];
}

// Mensual: la hoja con el formato del formulario de Google (se abre primero), el resumen por equipo
// (ranking incluido) y el detalle de cada parada.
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
    hojaFormulario(intervenciones),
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
          "Responsable de la demora",
          "Responsable de la parada",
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
          demora(p),
          parada(p),
          p.estado === "ABIERTA" ? "Abierta" : "Cerrada",
          p.backlog?.codigo ?? null,
        ]),
      ],
    },
  ];
}

const TIPO: Record<string, string> = {
  PLANIFICADA: "PLANIFICADA",
  NO_PLANIFICADA: "NO PLANIFICADA",
  OTROS: "OTROS",
};

// Fecha y hora de Lima ("2026-11-19T08:00") como fecha de Excel.
const fechaExcel = (t: string | null) => (t ? new Date(`${t}Z`) : null);

// Como el Excel del formulario de Google (cortes/pdf/reporteExcel.pdf): mismos encabezados, fechas reales,
// filas grises alternadas. Las paradas abiertas no entran hasta cerrarse. El importador lo vuelve a leer.
function hojaFormulario(intervenciones: Intervencion[]): Hoja {
  return {
    nombre: "Respuestas de formulario 1",
    anchos: [19, 18, 11, 16, 12, 22, 45, 26, 22, 12, 12, 19, 19, 12, 18, 18, 30, 30, 20],
    filas: [
      [
        "Marca temporal",
        "FLOTA",
        "CÓDIGO",
        "TIPO DE PARADA",
        "MOTIVO DE PARADA",
        "SISTEMA / COMPONENTE",
        "DESCRIPCIÓN DE LA TAREA",
        "RESPONSABLE",
        "FRENTE DE TRABAJO",
        "HORÓMETRO DE PARADA",
        "HORÓMETRO DE SALIDA",
        "FECHA Y HORA DE PARADA (día/mes/año Hora: min)",
        "FECHA Y HORA DE SALIDA (día/mes/año Hora: min)",
        "TIEMPO REAL DE LA INTERVENCIÓN (H)",
        "RESPONSABLE DE LA DEMORA",
        "RESPONSABLE DE LA PARADA",
        "LUGAR DE INTERVENCIÓN",
        "OBSERVACIONES",
        "EVIDENCIA FOTOGRÁFICA",
      ],
      ...intervenciones
        .filter((p) => p.estado === "CERRADA")
        .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn))
        .map((p) => [
          fechaExcel(p.creadoEn),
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
          fechaExcel(p.inicio),
          fechaExcel(p.fin),
          p.horasReales ?? p.duracionHoras,
          demora(p),
          parada(p),
          p.lugar,
          p.observaciones,
          p.nFotos ? `(${p.nFotos} foto(s) en la app)` : null,
        ]),
    ],
  };
}
